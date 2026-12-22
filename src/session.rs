use crate::{
    catalog::Catalog,
    memory::{MODES, Progress},
};
use serde::{Deserialize, Serialize};

#[derive(Deserialize, Debug)]
pub struct Request {
    pub progress: Progress,
    pub day: u32,
    pub seed: u32,
    pub mode: String,
    pub focus: Option<usize>,
    pub sound: bool,
    pub answer: Option<Answer>,
}
#[derive(Deserialize, Debug)]
pub struct Answer {
    pub id: usize,
    pub mode: String,
    pub choice: Option<usize>,
    pub text: Option<String>,
    pub hint: bool,
}
#[derive(Serialize, Debug)]
pub struct Task {
    pub id: usize,
    pub mode: String,
    pub reason: &'static str,
    pub offers: Vec<usize>,
    pub blend: Option<crate::blend::Blend>,
    pub context: Option<crate::pairs::Context>,
}
#[derive(Serialize, Debug)]
pub struct ResultState {
    pub progress: Progress,
    pub levels: Vec<usize>,
    pub unlocked: usize,
    pub available: std::collections::BTreeSet<&'static str>,
    pub due: usize,
    pub mistakes: usize,
    pub task: Option<Task>,
    pub passed: Option<bool>,
}
fn mix(mut x: u32) -> u32 {
    x = (x ^ (x >> 16)).wrapping_mul(0x7feb352d);
    x = (x ^ (x >> 15)).wrapping_mul(0x846ca68b);
    x ^ (x >> 16)
}

pub fn evaluate(b: &Catalog, mut r: Request) -> Option<ResultState> {
    let p = &mut r.progress;
    if p.step > 10_000_000
        || p.seen.iter().any(|&i| i >= b.items.len())
        || r.focus.is_some_and(|i| i >= b.chapters.len())
        || r.day > 1_000_000
        || p.skills.len() > b.items.len() * MODES.len()
    {
        return None;
    }
    for (key, m) in &p.skills {
        let (n, mode) = key.split_once(':')?;
        if !MODES.contains(&mode)
            || !p.seen.contains(&n.parse::<usize>().ok()?)
            || m.errors > p.step
            || m.correct > p.step
            || m.step > p.step
            || m.last > 1_000_000
            || m.weights
                .is_some_and(|w| w.iter().any(|v| !v.is_finite() || *v < 0.0 || *v > 1e8))
        {
            return None;
        }
    }
    let mut passed = None;
    if let Some(a) = r.answer {
        let item = b.items.get(a.id)?;
        let pass = match a.mode.as_str() {
            "show" => true,
            "write" => a.text.as_deref() == Some(item.he.as_str()),
            "dictate" => a
                .text
                .as_deref()
                .is_some_and(|word| word.trim() == item.plain),
            "blend" | "contrast" | "agree" | "plain" | "read" | "reverse" | "listen" => {
                a.choice == Some(a.id)
            }
            _ => return None,
        };
        if a.mode != "show" && !p.seen.contains(&a.id) {
            return None;
        }
        p.record(a.id, &a.mode, r.day, pass, a.hint, a.choice);
        passed = Some(pass)
    }
    let mut levels = vec![0; b.items.len()];
    let mut shown_per_chapter = vec![0; b.chapters.len()];
    for &id in &p.seen {
        levels[id] = p.level(id);
        shown_per_chapter[b.items[id].chapter] += 1;
    }
    let unlocked = b
        .chapters
        .iter()
        .position(|c| levels[c.start..c.end].iter().filter(|v| **v >= 2).count() < c.target)
        .unwrap_or(b.chapters.len() - 1);
    let chapter = r.focus.unwrap_or(unlocked).min(unlocked);
    let ch = &b.chapters[chapter];
    let mut due = 0;
    let mut mistakes = 0;
    let mut available = std::collections::BTreeSet::new();
    let mut best = None;
    let mut offer = |id: usize, mode: &str, priority: i32, reason: &'static str| {
        let random = mix(r.seed ^ ((id as u32 + 1) * 117 + mode.len() as u32 * 7));
        let score =
            priority * 1000 + (random % 1000) as i32 - if p.last == Some(id) { 2500 } else { 0 };
        if best
            .as_ref()
            .is_none_or(|(current, _, _, _)| score >= *current)
        {
            best = Some((score, id, mode.to_string(), reason));
        }
    };
    let learning = r.mode == "auto";
    let shown = shown_per_chapter[chapter];
    let unseen = (ch.start..ch.end)
        .filter(|n| !p.seen.contains(n))
        .min_by_key(|n| {
            if ch.kind == "Диалоги" {
                mix(*n as u32 ^ r.seed)
            } else {
                *n as u32
            }
        });
    let pending = (ch.start..ch.end)
        .filter(|&n| p.seen.contains(&n) && levels[n] < 2)
        .count();
    if learning
        && let Some(n) = unseen
        && (shown < 2 || pending < 2)
    {
        offer(n, "show", if shown < 2 { 100 } else { 51 }, "Знакомство");
    }
    for &n in &p.seen {
        let item = &b.items[n];
        let group = &b.chapters[item.chapter];
        if item.chapter > unlocked {
            continue;
        }
        let local = item.chapter == chapter;
        for mode in MODES {
            if mode == "blend" && !b.alphabet.ready(n, &levels) {
                continue;
            }
            let paired = matches!(mode, "contrast" | "agree");
            if paired
                && !b.pairs[n].iter().any(|pair| {
                    pair.subjects.is_empty() == (mode == "contrast") && pair.available(p)
                })
            {
                continue;
            }
            let m = p.get(n, mode);
            if matches!(mode, "dictate" | "plain") {
                if group.kind != "Слова" || levels[n] < 2 {
                    continue;
                }
                // Don't ask for an isolated reading of an ambiguous consonantal skeleton.
                if mode == "plain" && b.ambiguous.contains(&item.plain) {
                    continue;
                }
            }
            if matches!(mode, "dictate" | "listen") && !r.sound {
                continue;
            }
            if mode == "write"
                && !item.he.contains(' ')
                && item.he.chars().filter(|c| ('א'..='ת').contains(c)).count() < 2
            {
                continue;
            }
            if !paired
                && !matches!(mode, "write" | "dictate")
                && shown_per_chapter[item.chapter] < 2
            {
                continue;
            }
            let overdue = m.step != 0 && m.due <= r.day;
            available.insert(mode);
            due += usize::from(overdue);
            mistakes += usize::from(m.retry);
            if (r.focus.is_some() && chapter != item.chapter)
                || (!learning && MODES.contains(&r.mode.as_str()) && mode != r.mode)
            {
                continue;
            }
            let (priority, reason) = if learning {
                if m.retry && p.step.saturating_sub(m.step) >= 1 {
                    (71, "Закрепляем")
                } else if overdue {
                    (62, "Пора повторить")
                } else if !local {
                    continue;
                } else if levels[n] < 2 && m.correct == 0 {
                    let order = match mode {
                        "write" if group.kind == "Диалоги" || (levels[n] == 1 && n % 3 == 0) => {
                            49
                        }
                        "blend" | "contrast" | "agree" if levels[n] == 1 => 49,
                        "read" => 48,
                        "reverse" => 46,
                        "listen" => {
                            if group.kind == "Буквы" {
                                45
                            } else {
                                47
                            }
                        }
                        _ => 44,
                    };
                    (if m.retry { 43 } else { order }, "Практика")
                } else if levels[n] >= 2 && pending == 0 && unseen.is_none() {
                    (20 - (m.correct as i32).min(10), "Повторение")
                } else {
                    continue;
                }
            } else {
                if (r.mode == "errors" && !m.retry) || (r.mode == "due" && !overdue) {
                    continue;
                }
                (
                    if m.retry {
                        65
                    } else if overdue {
                        55
                    } else {
                        40 - (m.correct as i32).min(10)
                    },
                    "Тренировка",
                )
            };
            offer(n, mode, priority, reason);
        }
    }
    let task = best.map(|(_, id, mode, reason)| {
        let mut t = Task {
            id,
            mode,
            reason,
            offers: Vec::new(),
            context: None,
            blend: None,
        };
        if t.mode == "blend" {
            let m = p.get(id, "blend");
            let q = b.alphabet.question(b, id, &levels, mix(r.seed), m.confused);
            t.offers = q.labels.keys().copied().collect();
            t.offers
                .sort_by_key(|i| mix(*i as u32 ^ r.seed ^ 0x98765432));
            t.blend = Some(q);
        } else if matches!(t.mode.as_str(), "contrast" | "agree") {
            let m = p.get(id, &t.mode);
            let pair = b.pairs[id]
                .iter()
                .filter(|q| q.subjects.is_empty() == (t.mode == "contrast") && q.available(p))
                .min_by_key(|q| (Some(q.other) != m.confused, mix(q.other as u32 ^ r.seed)))
                .expect("vetted pair");
            t.context = Some(pair.context(p, mix(r.seed)));
            t.offers = vec![id, pair.other];
            if mix(r.seed.rotate_left(6)) % 2 == 1 {
                t.offers.reverse()
            }
        } else if !matches!(t.mode.as_str(), "show" | "write" | "dictate") {
            let x = &b.items[t.id];
            let g = &b.chapters[x.chapter];
            let wrong = p.get(t.id, &t.mode).confused;
            let mut pool: Vec<_> = (g.start..g.end)
                .filter(|i| {
                    let y = &b.items[*i];
                    p.seen.contains(i)
                        && y.he != x.he
                        && y.ru != x.ru
                        && (t.mode != "listen" || x.tr != y.tr)
                })
                .collect();
            pool.sort_by_key(|i| (Some(*i) != wrong, mix(*i as u32 ^ r.seed)));
            pool.truncate(3);
            pool.push(t.id);
            pool.sort_by_key(|i| mix(*i as u32 ^ r.seed ^ 0x98765432));
            t.offers = pool;
        }
        t
    });
    Some(ResultState {
        progress: r.progress,
        levels,
        unlocked,
        available,
        due,
        mistakes,
        task,
        passed,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    fn request() -> Request {
        Request {
            progress: Progress::default(),
            day: 21000,
            seed: 1,
            mode: "auto".into(),
            focus: None,
            sound: true,
            answer: None,
        }
    }
    #[test]
    fn pairs_require_both_forms_and_known_context() {
        let b = Catalog::load();
        let id = |k: &str| b.items.iter().position(|e| e.id == k).unwrap();
        let pair = &b.pairs[id("eatf")][0];
        let mut p = Progress::default();
        for key in ["eatf", "eatm", "hi"] {
            p.seen.insert(id(key));
            assert!(!pair.available(&p));
        }
        p.seen.insert(id("bread"));
        assert!(pair.available(&p));
        let ctx = pair.context(&p, 17);
        assert_eq!(ctx.subject, Some(id("hi")));
        assert_eq!(ctx.object, Some(id("bread")));
        let mut r = request();
        r.mode = "contrast".into();
        r.progress.seen.insert(id("mem"));
        assert!(evaluate(&b, r).unwrap().task.is_none());
    }
    #[test]
    fn practice_menu_respects_learned_material_and_mute() {
        let b = Catalog::load();
        let mut r = request();
        let first = evaluate(&b, request()).unwrap();
        assert!(first.available.is_empty());
        r.progress.seen.extend([0, 1]);
        r.sound = false;
        r.progress
            .record(0, "listen", r.day - 1, false, false, Some(1));
        let silent = evaluate(&b, r).unwrap();
        assert_eq!(
            silent.available.into_iter().collect::<Vec<_>>(),
            ["read", "reverse"]
        );
        assert_eq!((silent.due, silent.mistakes), (0, 0));
        let sound = evaluate(
            &b,
            Request {
                progress: silent.progress,
                ..request()
            },
        )
        .unwrap();
        assert!(sound.available.contains("listen"));
        assert_eq!((sound.due, sound.mistakes), (1, 1));
    }
    #[test]
    fn simulated_learners() {
        let b = Catalog::load();
        for profile in 0..4 {
            let mut req = request();
            req.sound = profile != 1;
            let mut retries = 0;
            for step in 1..=(b.chapters.iter().map(|c| c.target as u32).sum::<u32>() * 5 + 100) {
                req.seed = mix(step + profile * 1000);
                let outcome = evaluate(&b, req).unwrap();
                let t = outcome.task.unwrap();
                let p = outcome.progress;
                if !t.offers.is_empty() {
                    assert!((2..=4).contains(&t.offers.len()), "{t:?}");
                    assert!(t.offers.iter().all(|n| p.seen.contains(n)));
                    assert!(t.offers.contains(&t.id));
                }
                if let Some(ctx) = &t.context {
                    assert_eq!(t.offers.len(), 2);
                    assert_eq!(ctx.subject.is_some(), t.mode == "agree");
                    assert_eq!(ctx.object.is_some(), t.mode == "agree");
                    for id in [ctx.subject, ctx.object].into_iter().flatten() {
                        assert!(p.seen.contains(&id));
                    }
                }
                if t.mode != "show" {
                    assert!(p.seen.contains(&t.id));
                }
                if profile == 1 {
                    assert_ne!(t.mode, "listen");
                }
                let missed = profile == 2 && step % 6 == 0 && !t.offers.is_empty();
                if t.reason == "Закрепляем" {
                    retries += 1;
                }
                let click = if missed {
                    t.offers.iter().copied().find(|i| *i != t.id)
                } else {
                    Some(t.id)
                };
                let a = Answer {
                    id: t.id,
                    mode: t.mode.clone(),
                    choice: click,
                    text: Some(if t.mode == "dictate" {
                        b.items[t.id].plain.clone()
                    } else {
                        b.items[t.id].he.clone()
                    }),
                    hint: profile == 3 && step % 9 == 0,
                };
                req = Request {
                    progress: p,
                    answer: Some(a),
                    sound: profile != 1,
                    ..request()
                };
            }
            for c in &b.chapters {
                assert!(
                    (c.start..c.end)
                        .filter(|n| req.progress.level(*n) >= 2)
                        .count()
                        >= c.target,
                    "{} not completed",
                    c.title
                );
            }
            if profile == 2 {
                assert!(retries > 0)
            }
        }
    }
    #[test]
    fn new_day_and_mistakes() {
        let mut p = Progress::default();
        p.record(0, "show", 110, true, false, None);
        p.record(1, "show", 110, true, false, None);
        p.record(0, "read", 110, false, false, Some(1));
        p.record(1, "read", 110, true, false, None);
        let b = Catalog::load();
        let out = evaluate(
            &b,
            Request {
                progress: p.clone(),
                day: 110,
                ..request()
            },
        )
        .unwrap();
        assert_eq!(out.task.unwrap().id, 0);
        let orig = p.get(0, "read").weights;
        p.record(0, "read", 110, true, false, None);
        assert_eq!(orig, p.get(0, "read").weights);
        assert!(!p.get(0, "read").retry);
        let out = evaluate(
            &b,
            Request {
                progress: p,
                day: 150,
                ..request()
            },
        )
        .unwrap();
        assert!(out.due >= 2);
        assert_eq!(out.task.unwrap().reason, "Пора повторить");
    }
}
