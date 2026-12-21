use serde::Serialize;
use std::collections::{BTreeMap, BTreeSet};

#[derive(Serialize, Debug)]
pub struct Chapter {
    pub kind: String,
    pub title: String,
    pub description: String,
    pub start: usize,
    pub end: usize,
    pub target: usize,
}

#[derive(Serialize, Debug)]
pub struct Entry {
    pub id: String,
    pub plain: String,
    pub he: String,
    pub ru: String,
    pub tr: String,
    pub note: String,
    pub chapter: usize,
    pub clips: Vec<String>,
}

#[derive(Serialize, Debug, Default)]
pub struct Catalog {
    pub chapters: Vec<Chapter>,
    pub items: Vec<Entry>,
    #[serde(skip)]
    pub ambiguous: BTreeSet<String>,
    #[serde(skip)]
    pub pairs: Vec<Vec<crate::pairs::Pair>>,
}

impl Catalog {
    pub fn load() -> Self {
        let mut book = Self::default();
        let mut spellings: BTreeMap<_, _> = include_str!("../content/spelling.txt")
            .lines()
            .map(|line| line.split_once('|').unwrap())
            .collect();
        for row in include_str!("../content/he.txt").lines() {
            if row == "@cafe" {
                book.cafe();
            } else if let Some(header) = row.strip_prefix('#') {
                let mut fields = header.split('|');
                book.add_chapter(
                    fields.next().unwrap(),
                    fields.next().unwrap(),
                    fields.next().unwrap(),
                );
            } else {
                let f: Vec<_> = row.split('|').collect();
                assert_eq!(f.len(), 6);
                book.add(Entry {
                    id: f[0].into(),
                    plain: spellings.remove(f[0]).map(String::from).unwrap_or_else(|| {
                        f[1].chars()
                            .filter(|c| ('א'..='ת').contains(c) || *c == ' ')
                            .collect()
                    }),
                    he: f[1].into(),
                    ru: f[2].into(),
                    tr: f[3].into(),
                    note: f[5].into(),
                    chapter: book.chapters.len() - 1,
                    clips: vec![f[0].into()],
                });
            }
        }
        assert!(
            spellings.is_empty(),
            "Unused spelling override: {spellings:?}"
        );
        let mut distinct = BTreeSet::new();
        for entry in &book.items {
            if !distinct.insert(&entry.plain) {
                book.ambiguous.insert(entry.plain.clone());
            }
        }
        book.pairs = crate::pairs::index(&book);
        book
    }
    fn cafe(&mut self) {
        self.add_chapter("Диалоги","Заказ в студии","Гости уже в пути. Кто ест, а кто пьёт? Глагол в настоящем времени согласуется с человеком по роду. Собери фразы для ведущей.");
        // Only combine attested forms. Drinking and eating have disjoint object sets.
        for (person, gender) in [
            ("boy", "m"),
            ("girl", "f"),
            ("man", "m"),
            ("woman", "f"),
            ("hu", "m"),
            ("hi", "f"),
        ] {
            for verb in ["eat", "drink", "want"] {
                let form = format!("{verb}{gender}");
                let food = ["bread", "apple", "salad", "cheese"];
                let drink = ["tea", "water", "juice", "coffee"];
                for noun in food.into_iter().chain(drink) {
                    if (verb == "eat" && drink.contains(&noun))
                        || (verb == "drink" && food.contains(&noun))
                    {
                        continue;
                    }
                    let words = [person, form.as_str(), noun]
                        .map(|id| self.items.iter().find(|e| e.id == id).unwrap());
                    let ru = format!(
                        "{} {} {}",
                        words[0].ru,
                        words[1].ru.split(" (").next().unwrap(),
                        match (verb, noun) {
                            ("eat" | "want", "apple") => "яблоко",
                            (_, "water") => "воду",
                            _ => &words[2].ru,
                        }
                    );
                    let clips = words.map(|e| e.id.clone()).to_vec();
                    self.add(Entry {
                        id: clips.join("-"),
                        plain: words.map(|e| e.plain.as_str()).join(" "),
                        he: words.map(|e| e.he.as_str()).join(" "),
                        ru,
                        tr: words.map(|e| e.tr.as_str()).join(" "),
                        note: format!(
                            "{} — {}. Форма «{}» согласуется с подлежащим.",
                            words[0].he,
                            if gender == "m" {
                                "мужской род"
                            } else {
                                "женский род"
                            },
                            words[1].he
                        ),
                        chapter: self.chapters.len() - 1,
                        clips,
                    });
                }
            }
        }
    }
    fn add_chapter(&mut self, kind: &str, title: &str, description: &str) {
        self.chapters.push(Chapter {
            kind: kind.into(),
            title: title.into(),
            description: description.into(),
            start: self.items.len(),
            end: self.items.len(),
            target: 0,
        });
    }
    fn add(&mut self, e: Entry) {
        self.items.push(e);
        let ch = self.chapters.last_mut().unwrap();
        ch.end = self.items.len();
        let size = ch.end - ch.start;
        ch.target = if ch.kind == "Диалоги" {
            size.min(8)
        } else {
            size
        };
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::collections::BTreeSet;
    #[test]
    fn validate_source() {
        let b = Catalog::load();
        let mut ids = BTreeSet::new();
        for item in &b.items {
            assert!(ids.insert(item.id.clone()));
            assert!(!item.he.is_empty() && !item.ru.is_empty() && !item.tr.is_empty());
            for id in &item.clips {
                assert!(ids.contains(id));
            }
            assert!(!item.ru.contains("пьёт хлеб") && !item.ru.contains("ест кофе"));
        }
        let old: serde_json::Value =
            serde_json::from_str(include_str!("../content/legacy.json")).unwrap();
        for legacy_id in old["items"].as_array().unwrap() {
            assert!(
                ids.contains(legacy_id.as_str().unwrap()),
                "legacy record lost: {legacy_id}"
            );
        }
        assert_eq!(
            b.items
                .iter()
                .filter(|e| e.id.starts_with("boy-eat"))
                .count(),
            4
        );
        assert!(b.chapters.iter().all(|c| c.end - c.start >= 2));
    }
}
