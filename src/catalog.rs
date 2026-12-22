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
    pub alphabet: crate::blend::Alphabet,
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
            if let Some(spec) = row.strip_prefix('@') {
                let mut fields = spec.split('|');
                let group = fields.next().unwrap();
                book.add_chapter("Диалоги", fields.next().unwrap(), fields.next().unwrap());
                book.sentences(group);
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
        book.alphabet = crate::blend::Alphabet::from_book(&book);
        book.pairs = crate::pairs::index(&book);
        book
    }
    fn sentences(&mut self, group: &str) {
        for rule in crate::pairs::rules().filter(|r| r.group == group) {
            for (gender, form) in rule.forms.iter().enumerate() {
                for &person in &rule.subjects[gender] {
                    for &(noun, accusative) in &rule.objects {
                        let words = [person, *form, noun].map(|id| {
                            self.items
                                .iter()
                                .find(|e| e.id == id)
                                .unwrap_or_else(|| panic!("Missing prerequisite: {id}"))
                        });
                        let ru = format!(
                            "{} {} {}",
                            words[0].ru,
                            words[1].ru.split(" (").next().unwrap(),
                            accusative.unwrap_or(&words[2].ru)
                        );
                        let clips = words.map(|e| e.id.clone()).to_vec();
                        self.add(Entry {
                            id: clips.join("-"),
                            plain: words.map(|e| e.plain.as_str()).join(" "),
                            he: words.map(|e| e.he.as_str()).join(" "),
                            ru,
                            tr: words.map(|e| e.tr.as_str()).join(" "),
                            note: format!(
                                "{} → {}. {}",
                                words[0].he,
                                words[1].he,
                                rule.clue(gender)
                            ),
                            chapter: self.chapters.len() - 1,
                            clips,
                        });
                    }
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
        assert!(
            b.items
                .iter()
                .any(|e| e.id == "hi-readf-book" && e.ru == "она читает книгу")
        );
        assert!(
            !b.items
                .iter()
                .any(|e| e.id == "hi-readm-book" || e.id == "hu-eatm-water")
        );
        for (key, translation) in [
            ("friendsf-drinkfp-water", "подруги пьют воду"),
            ("children-eatmp-dates", "дети едят финики"),
            ("hi-wrotef-article", "она написала статью"),
            ("hu-willreadm-book", "он прочитает книгу"),
        ] {
            assert!(
                b.items.iter().any(|e| e.id == key && e.ru == translation),
                "{key}"
            );
        }
        let sizes: Vec<_> = b
            .chapters
            .iter()
            .filter(|c| c.kind == "Диалоги")
            .map(|c| c.end - c.start)
            .collect();
        assert_eq!(sizes, [96, 84, 96, 66, 66]);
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
