use fsrs::{FSRS, MemoryState};
use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, BTreeSet};

#[derive(Default, Debug, Serialize, Deserialize, Clone)]
pub struct Memory {
    pub due: u32,
    pub last: u32,
    pub step: u32,
    pub correct: u32,
    pub errors: u32,
    pub retry: bool,
    pub confused: Option<usize>,
    pub weights: Option<[f32; 3]>,
}
#[derive(Default, Debug, Serialize, Deserialize, Clone)]
#[serde(default)]
pub struct Progress {
    pub seen: BTreeSet<usize>,
    pub skills: BTreeMap<String, Memory>,
    pub step: u32,
    pub last: Option<usize>,
}

pub const MODES: [&str; 9] = [
    "read", "reverse", "listen", "write", "dictate", "plain", "contrast", "agree", "blend",
];

impl Progress {
    pub fn get(&self, n: usize, m: &str) -> Memory {
        self.skills
            .get(&format!("{n}:{m}"))
            .cloned()
            .unwrap_or_default()
    }
    pub fn level(&self, n: usize) -> usize {
        MODES.iter().filter(|m| self.get(n, m).correct > 0).count()
    }
    pub fn record(
        &mut self,
        n: usize,
        mode: &str,
        day: u32,
        pass: bool,
        hint: bool,
        wrong: Option<usize>,
    ) {
        self.last = Some(n);
        self.step += 1;
        if mode == "show" {
            self.seen.insert(n);
            return;
        }
        let m = self.skills.entry(format!("{n}:{mode}")).or_default();
        m.step = self.step;
        m.retry = !pass || hint;
        if !pass {
            m.errors += 1;
            m.confused = wrong;
        }
        if pass && !hint {
            m.correct += 1;
            m.confused = None;
        }
        // Count only the first attempt per skill per day towards long-term memory.
        if m.weights.is_none() || day > m.last {
            let old = m.weights.map(|w| MemoryState {
                stability: w[0],
                difficulty: w[1],
                stability_fast: w[2],
            });
            let states = FSRS::default()
                .next_states(old, 0.9, day.saturating_sub(m.last))
                .unwrap();
            let rating = if !pass {
                states.again
            } else if hint {
                states.hard
            } else {
                states.good
            };
            let s = rating.memory;
            m.weights = Some([s.stability, s.difficulty, s.stability_fast]);
            m.last = day;
            m.due = day.saturating_add(rating.interval.round().max(1.) as u32);
        } else if m.retry {
            m.due = m.due.min(day + 1);
        }
    }
}
