//! Constrained comparisons. Each answer is an ordinary learned entry so its
//! review can be scheduled independently from reading or hearing the form.
use crate::{catalog::Catalog, memory::Progress};
use serde::Serialize;

#[derive(Debug)]
pub struct Pair {
    pub other: usize,
    pub explanation: String,
    pub subjects: Vec<usize>,
    pub objects: Vec<usize>,
}

#[derive(Debug, Serialize)]
pub struct Context {
    pub subject: Option<usize>,
    pub object: Option<usize>,
    pub clue: String,
}

impl Pair {
    pub fn available(&self, p: &Progress) -> bool {
        p.seen.contains(&self.other)
            && [&self.subjects, &self.objects]
                .iter()
                .all(|list| list.is_empty() || list.iter().any(|i| p.seen.contains(i)))
    }
    pub fn context(&self, p: &Progress, seed: u32) -> Context {
        let pick = |all: &[usize], r: u32| {
            let known: Vec<_> = all.iter().copied().filter(|n| p.seen.contains(n)).collect();
            known.get(r as usize % known.len().max(1)).copied()
        };
        Context {
            subject: pick(&self.subjects, seed),
            object: pick(&self.objects, seed.rotate_left(11)),
            clue: self.explanation.clone(),
        }
    }
}
pub fn index(b: &Catalog) -> Vec<Vec<Pair>> {
    let mut result: Vec<Vec<_>> = b.items.iter().map(|_| Vec::new()).collect();
    let id = |name: &str| {
        b.items
            .iter()
            .position(|e| e.id == name)
            .unwrap_or_else(|| panic!("Missing reference: {name}"))
    };
    for line in include_str!("../content/contrasts.txt").lines() {
        let f: Vec<_> = line.split('|').collect();
        assert_eq!(f.len(), 3);
        let (a, b) = (id(f[0]), id(f[1]));
        for (n, other) in [(a, b), (b, a)] {
            result[n].push(Pair {
                other,
                subjects: vec![],
                objects: vec![],
                explanation: f[2].into(),
            });
        }
    }
    for line in include_str!("../content/agreement.txt").lines() {
        let f: Vec<_> = line.split('|').collect();
        assert_eq!(f.len(), 5);
        for k in 0..2 {
            result[id(f[k])].push(Pair {
                other: id(f[1 - k]),
                subjects: f[2 + k].split(',').map(id).collect(),
                objects: f[4].split(',').map(id).collect(),
                explanation: if k == 0 {
                    "Подлежащее мужского рода."
                } else {
                    "Подлежащее женского рода."
                }
                .into(),
            });
        }
    }
    result
}
