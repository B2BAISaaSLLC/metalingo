//! Build new open syllables from known letters and vowel signs.
use crate::catalog::Catalog;
use serde::Serialize;
use std::collections::BTreeMap;

#[derive(Debug, Default)]
pub struct Alphabet {
    consonants: BTreeMap<usize, (&'static str, String)>,
    vowels: BTreeMap<usize, (&'static str, &'static str, &'static str)>,
}

#[derive(Debug, Serialize)]
pub struct Blend {
    he: String,
    clue: String,
    audio: String,
    pub labels: BTreeMap<usize, String>,
}

impl Alphabet {
    pub fn from_book(book: &Catalog) -> Self {
        let id = |name: &str| book.items.iter().position(|x| x.id == name).unwrap();
        let consonants = include_str!("../content/blends.txt")
            .lines()
            .map(|line| {
                let f: Vec<_> = line.split('|').collect();
                let hex = f[2]
                    .as_bytes()
                    .iter()
                    .map(|byte| format!("{byte:02x}"))
                    .collect();
                (id(f[0]), (f[1], hex))
            })
            .collect();
        let vowels = include_str!("../content/vowels.txt")
            .lines()
            .map(|line| {
                let f: Vec<_> = line.split('|').collect();
                (id(f[0]), (f[1], f[2], f[4]))
            })
            .collect();
        Self { consonants, vowels }
    }
    pub fn ready(&self, id: usize, levels: &[usize]) -> bool {
        self.consonants.contains_key(&id)
            && levels[id] > 0
            && self
                .vowels
                .keys()
                .filter(|&&i| levels[i] >= 2)
                .take(2)
                .count()
                == 2
    }
    pub fn question(
        &self,
        book: &Catalog,
        id: usize,
        levels: &[usize],
        rand: u32,
        previous: Option<usize>,
    ) -> Blend {
        let (c, code) = &self.consonants[&id];
        let known: Vec<_> = self
            .vowels
            .keys()
            .copied()
            .filter(|&i| levels[i] >= 2)
            .collect();
        let pos = rand as usize % known.len();
        let key = known[pos];
        let (mark, vowel, name) = self.vowels[&key];
        let mut labels = BTreeMap::from([(id, format!("{c}{vowel}"))]);
        let mut others: Vec<_> = self
            .consonants
            .iter()
            .filter(|(i, (other, _))| levels[**i] > 0 && other != c)
            .collect();
        others.sort_by_key(|&(&i, _)| {
            (
                Some(i) != previous,
                (rand.rotate_left(13) ^ i as u32).wrapping_mul(2654435761),
            )
        });
        for (&i, (other, _)) in others {
            let option = format!("{other}{vowel}");
            if !labels.values().any(|x| x == &option) {
                labels.insert(i, option);
            }
            if labels.len() == 3 {
                break;
            }
        }
        let wrong = previous
            .filter(|i| *i != key && known.contains(i))
            .unwrap_or(known[(pos + 1) % known.len()]);
        labels.insert(wrong, format!("{c}{}", self.vowels[&wrong].1));
        Blend {
            he: format!("{}{mark}", book.items[id].he),
            clue: format!("{} «{c}» + {name} «{vowel}»", book.items[id].ru),
            audio: format!("mix{code}{}", book.items[key].id),
            labels,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::collections::BTreeSet;
    #[test]
    fn only_known_parts_and_unique_answers() {
        let b = Catalog::load();
        let id = |name: &str| b.items.iter().position(|x| x.id == name).unwrap();
        let alphabet = &b.alphabet;
        let mut levels = vec![0; b.items.len()];
        levels[id("mem")] = 1;
        levels[id("ma")] = 2;
        assert!(!alphabet.ready(id("mem"), &levels));
        levels[id("me")] = 2;
        assert!(alphabet.ready(id("mem"), &levels));
        let q = alphabet.question(&b, id("mem"), &levels, 1, None);
        assert_eq!((q.he.as_str(), q.labels[&id("mem")].as_str()), ("מֵ", "мэ"));
        assert_eq!(q.labels.len(), 2);
        levels.fill(2);
        let mut generated = BTreeSet::new();
        for &i in alphabet.consonants.keys() {
            for seed in 0..5 {
                let q = alphabet.question(&b, i, &levels, seed, None);
                assert_eq!(q.labels.values().collect::<BTreeSet<_>>().len(), 4);
                assert!(generated.insert(q.he));
            }
        }
        assert_eq!(generated.len(), 105);
    }
}
