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
    for rule in rules() {
        for k in 0..2 {
            result[id(rule.forms[k])].push(Pair {
                other: id(rule.forms[1 - k]),
                subjects: rule.subjects[k].iter().copied().map(id).collect(),
                objects: rule.objects.iter().map(|(key, _)| id(key)).collect(),
                explanation: rule.clue(k).into(),
            });
        }
    }
    result
}

pub struct Rule {
    pub group: &'static str,
    pub forms: [&'static str; 2],
    pub subjects: [Vec<&'static str>; 2],
    pub objects: Vec<(&'static str, Option<&'static str>)>,
}
impl Rule {
    pub fn clue(&self, k: usize) -> &'static str {
        let hints = match self.group {
            "plural" => [
                "Группа мужчин или смешанная группа. Окончание «им».",
                "Группа женщин. Окончание «от».",
            ],
            "past" => [
                "Он сделал это в прошлом.",
                "Она сделала это в прошлом. В этих глаголах на конце «а».",
            ],
            "future" => [
                "Он сделает это. В начале Йод.",
                "Она сделает это. В начале Тав.",
            ],
            _ => ["Подлежащее мужского рода.", "Подлежащее женского рода."],
        };
        hints[k]
    }
}
pub fn rules() -> impl Iterator<Item = Rule> {
    include_str!("../content/agreement.txt")
        .lines()
        .map(|line| {
            let f: Vec<_> = line.split('|').collect();
            assert_eq!(f.len(), 6);
            Rule {
                group: f[0],
                forms: [f[1], f[2]],
                subjects: [f[3], f[4]].map(|s| s.split(',').collect()),
                objects: f[5]
                    .split(',')
                    .map(|s| match s.split_once(':') {
                        Some((key, form)) => (key, Some(form)),
                        None => (s, None),
                    })
                    .collect(),
            }
        })
}
