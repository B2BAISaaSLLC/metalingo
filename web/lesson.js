let task,
  graded = false,
  hinted = false,
  pieces = [],
  order = [],
  storyTurn = 0,
  storyMode = false,
  heard = false;
const glyphs = (s) =>
  Array.from(s.matchAll(/[א-ת][\u0591-\u05c7]*/gu), (m) => m[0]);
function refresh() {
  snapshot = engine(profile);
  document.body.classList.toggle("still", !profile.motion);
  document.body.classList.toggle("large", profile.large);
}
function go(name) {
  stopAudio();
  storyMode = false;
  task = null;
  tab = name;
  refresh();
  root.innerHTML =
    header() + { home, book: library, practice, person: settings }[tab]();
  if (tab === "person") {
    fillVoiceSelectors();
    $("#credits").textContent = credits;
  }
  window.scrollTo(0, 0);
}
function start(mode = "auto", focus = null, resume = false) {
  if (["listen", "dictate"].includes(mode) && !profile.sound) {
    notify("Включи звук в профиле.");
    return;
  }
  if (!resume) {
    const s = { mode, focus, count: 0, score: 0, points: 0 };
    if (!engine(profile, s).task) {
      notify(
        {
          blend: "Сначала освой первые две огласовки.",
          contrast: "Сначала изучи пару похожих букв.",
          agree: "Сначала изучи глаголы и местоимения.",
          due: "На сегодня всё повторено.",
          errors: "Список ошибок пуст.",
          write: "Сначала изучи первые слова.",
          plain: "Сначала освой слова в двух режимах.",
          dictate: "Для диктанта нужны освоенные слова.",
        }[mode] || "Начни с двух записей в курсе.",
      );
      return;
    }
    if (
      profile.session?.count &&
      !confirm("Начать новое занятие? Результаты всех ответов уже сохранены.")
    )
      return;
    profile.session = s;
  }
  persist();
  turn();
}
const displayWord = (text) =>
  he(text, glyphs(text).length > 4 || text.includes(" ") ? "phrase" : "big");
function detail(e) {
  const ch = book.chapters[e.chapter];
  return `<details class="explain"><summary>Разбор</summary>
  <p>${e.note}</p>${ch.kind === "Слова" ? `<p>Без огласовок · ${he(e.plain)}</p>` : ""}
  ${
    e.clips.length > 1
      ? e.clips
          .map((id) => {
            const i = book.items.findIndex((x) => x.id === id);
            const word = book.items[i];
            return `<div class="wordLine">${he(word.he)} <span>${word.ru}</span>${voice(i)}</div>`;
          })
          .join("")
      : ""
  }
  <p class="context">${ch.description}</p></details>`;
}
function readAlong(i) {
  const parts = readings[book.items[i].id];
  if (!parts) return "";
  return `<div class="readAlong">
    <button class="partsSwitch" data-do="segments:${i}" aria-expanded="false" aria-controls="sounds">${icon("wave", 19)} По частям</button>
    <div id="sounds" dir="rtl" hidden>${parts
      .map(
        (
          part,
        ) => `<button data-do="segment:${i}" data-sound="${part.audio}" class="soundPart" ${profile.sound ? "" : "disabled"}>
      ${he(part.he)}<span dir="ltr">${part.tr}</span>
    </button>`,
      )
      .join("")}</div></div>`;
}
// Use the original jointed cast in the lesson, without rendering the entire studio.
function presenter(male) {
  const studio = $("#studio").content;
  const name = male ? "Эйтан" : "Тамар";
  const box = male ? "639 6 400 444" : "0 6 400 444";
  const actor = studio.querySelector(male ? "#eitan" : "#tamar");
  return `<div class="presenter ${male ? "eitan" : "tamar"}">
    <svg role="img" aria-label="${name}" viewBox="${box}">
      ${actor.outerHTML}
    </svg>
  </div>`;
}
function stage(content, size = "", spoken = false) {
  return `<div class="onAir ${size}">
    <div class="bay">${$("#bay").innerHTML}</div>
    ${spoken ? presenter(lowerVoice()) : `<button type="button" class="nikud" data-do="wave" aria-label="Помахать Никуду">${$("#coachArt").innerHTML}</button>`}
    <div class="prompt">${content}</div>
  </div>`;
}
function stageSize(text) {
  return glyphs(text).length >= 4 || text.includes(" ")
    ? "wide"
    : glyphs(text).length >= 2
      ? "medium"
      : "";
}
function intro(i) {
  const e = book.items[i],
    ch = book.chapters[e.chapter];
  const phoneme = {
    mem: ["м", "unitm"],
    memend: ["м", "unitm"],
    shin: ["ш", "unitshin"],
    sin: ["с", "unitsin"],
    samekh: ["с", "unitsin"],
  }[e.id];
  const cue =
    ch.kind === "Буквы"
      ? e.note.split(". ")[0].replace(/\.$/, "")
      : ch.kind === "Чтение"
        ? e.note.split(". ")[0]
        : "";
  if (phoneme) {
    const [label, clip] = phoneme;
    return `<section class="study">
      ${stage(displayWord(e.he))}
      <div class="readout"><h1>${e.ru}</h1>${voice(i)}</div>
      <button class="partsSwitch phoneme" data-do="segment:${i}" data-sound="${clip}" ${profile.sound ? "" : "disabled"}>
      ${icon("speaker", 20)} Звук «${label}»</button>
      ${i === 0 ? `<div class="reading">${icon("back", 20)} Читаем справа налево</div>` : ""}
    </section>${detail(e)}`;
  }
  return `<section class="study">
    ${stage(displayWord(e.he), stageSize(e.he))}
    <div class="readout">${visual(e)}<h1>${e.ru}</h1>${voice(i)}</div>
    ${cue ? `<p class="cue">${cue}</p>` : e.tr.toLowerCase() === e.ru.toLowerCase() ? "" : `<strong class="pron">${e.tr}</strong>`}
    ${readAlong(i)}
  </section>${detail(e)}`;
}
function turn() {
  stopAudio();
  refresh();
  graded = hinted = heard = false;
  pieces = [];
  task = snapshot.task;
  const s = profile.session;
  if (!task || s.count >= profile.goal) return finish();
  const i = task.id,
    e = book.items[i],
    m = task.mode;
  const top = `<div class="lessonTop"><button class="plain" data-do="home" aria-label="Прервать занятие и сохранить прогресс">${icon("close")}</button>${bar(s.count, profile.goal)}<b>${s.count} / ${profile.goal}</b><button type="button" class="stepMotion" aria-label="Анимация" aria-pressed="${profile.motion}" data-do="motion">${icon(profile.motion ? "pause" : "play", 17)}</button></div>`;
  const title = {
    blend: "Прочитай слог",
    contrast: "Выбери верный вариант",
    agree: "Какая форма подходит?",
    dictate: "Напиши без огласовок",
    plain: "Прочитай без огласовок",
    read: "Что это значит?",
    reverse: "Найди запись на иврите",
    listen: "Что ты слышишь?",
    write: "Собери справа налево",
  };
  if (book.chapters[e.chapter].kind === "Буквы")
    title.read = "Как называется буква?";
  if (book.chapters[e.chapter].kind === "Чтение")
    title.read = "Как это читается?";
  if (canPicture(e)) {
    title.read = numberIds.includes(e.id) ? "Сколько?" : "Который час?";
    title.reverse = "Как сказать на иврите?";
  }
  let body = "";
  if (m === "show")
    body = intro(i) + button("Дальше " + icon("arrow"), "learn");
  else {
    const prompt =
      m === "blend"
        ? displayWord(task.blend.he.normalize("NFC"))
        : m === "agree"
          ? `<div class="sentence" dir="rtl">${he(book.items[task.context.subject].he)} <span class="gap">…</span> ${he(book.items[task.context.object].he)}</div>`
          : m === "plain"
            ? displayWord(e.plain)
            : ["listen", "dictate"].includes(m)
              ? button(icon("speaker", 34) + " Слушать", "listen", "audioBtn")
              : m === "read"
                ? displayWord(e.he)
                : visual(e) || e.ru;
    const size =
      m === "agree"
        ? "wide"
        : m === "read" || m === "plain"
          ? stageSize(m === "plain" ? e.plain : e.he)
          : m === "blend"
            ? stageSize(task.blend.he)
            : ["listen", "dictate"].includes(m) || canPicture(e)
              ? ""
              : e.ru.length > 7
                ? "wide"
                : "";
    body = `<h1>${title[m]}</h1>${stage(prompt, size, ["listen", "dictate"].includes(m))}`;
    if (m === "dictate") {
      const known = new Set(
        snapshot.progress.seen.flatMap((i) => [...book.items[i].plain]),
      );
      const keys = [..."אבגדהוזחטיכךלמםנןסעפףצץקרשת"].filter((l) =>
        known.has(l),
      );
      body += `<input id="dictate" dir="rtl" lang="he" maxlength="24" autocomplete="off" spellcheck="false" aria-label="Слово на иврите">
       <div class="keyboard" dir="rtl">${keys.map((k) => button(he(k), "key:" + k, "key")).join("")}${e.plain.includes(" ") ? button("Пробел", "key: ", "key space") : ""}</div>
       <div class="actions">${button("Стереть", "erase", "soft")}${button("Проверить", "check")}</div>`;
    } else if (m === "write") {
      const units = e.he.includes(" ") ? e.he.split(" ") : glyphs(e.he);
      order = units
        .map((v, k) => [v, k])
        .sort(
          (a, b) =>
            (((a[1] + profile.seed) * 137) % 29) -
            (((b[1] + profile.seed) * 137) % 29),
        )
        .map((a) => a[0]);
      if (order.join("") === units.join("")) order.reverse();
      body += `<div id="parts" dir="rtl"></div><div class="pieces">${order.map((v, k) => button(he(v), "piece:" + k, "tile")).join("")}</div>
     <div class="actions">${button("Отменить", "undo", "soft")}${button("Проверить", "check")}</div>`;
    } else {
      body += `<div class="options">${task.offers
        .map((j) => {
          const y = book.items[j];
          return button(
            task.blend
              ? task.blend.labels[j]
              : ["read", "plain"].includes(m)
                ? visual(y) || y.ru
                : displayWord(y.he),
            "answer:" + j,
            ["read", "plain"].includes(m) &&
              !canPicture(y) &&
              y.ru.split(" ").some((word) => word.length > 10)
              ? "option longChoice"
              : "option",
          );
        })
        .join("")}</div>`;
    }
    body += `<div id="feedback" aria-live="polite">${button(icon("light") + " Подсказка", "hint", "plain")}</div>`;
  }
  root.innerHTML = `<main class="lesson exercise" data-mode="${m}">${top}${body}</main>`;
  window.scrollTo(0, 0);
}
function compose() {
  $("#parts").innerHTML = pieces.map((k) => he(order[k])).join(" ");
  document
    .querySelectorAll(".tile")
    .forEach((el, k) => (el.disabled = pieces.includes(k)));
}
function grade(choice) {
  if (graded || !task) return;
  const s = profile.session,
    { id, mode } = task,
    e = book.items[id];
  if (["listen", "dictate"].includes(mode) && !heard && !hinted) {
    notify("Сначала включи запись.");
    return;
  }
  if (mode === "write" && pieces.length !== order.length) {
    notify("Используй все части слова или фразы.");
    return;
  }
  if (mode === "dictate" && !$("#dictate").value.trim()) {
    notify("Введи услышанное слово.");
    return;
  }
  const text =
    mode === "dictate"
      ? $("#dictate").value
      : pieces.map((k) => order[k]).join(e.he.includes(" ") ? " " : "");
  const result = engine(profile, s, { id, mode, choice, text, hint: hinted });
  graded = true;
  profile.progress = result.progress;
  profile.seed = crypto.getRandomValues(new Uint32Array(1))[0];
  if (mode === "show") {
    persist();
    turn();
    return;
  }
  const passed = result.passed,
    points = passed ? (hinted ? 3 : 10) : 0;
  profile.xp += points;
  s.points += points;
  s.count++;
  if (passed) s.score++;
  profile.days[today()] = (profile.days[today()] || 0) + 1;
  profile.history.push({ id, mode, day: today(), passed, hinted, choice });
  profile.history = profile.history.slice(-500);
  persist();
  document
    .querySelectorAll(".option,.tile,.key,#dictate,.actions button")
    .forEach((el) => {
      el.disabled = true;
      if (el.dataset.do === "answer:" + id) el.classList.add("right");
      else if (el.dataset.do === "answer:" + choice) el.classList.add("wrong");
    });
  stopAudio();
  const scene = $(".onAir");
  scene.classList.add(passed ? "wonTurn" : "missTurn");
  if (passed) {
    scene.insertAdjacentHTML(
      "beforeend",
      `<div class="burst" aria-hidden="true">${Array.from({ length: 10 }, (_, i) => `<i style="--i:${i}">${icon("star", i % 2 ? 17 : 23)}</i>`).join("")}</div>`,
    );
  } else {
    scene.insertAdjacentHTML(
      "beforeend",
      '<span class="questionMark" aria-hidden="true">?</span>',
    );
  }
  const progress = $(".lessonTop progress");
  progress.value = s.count;
  $(".lessonTop b").textContent = `${s.count} / ${profile.goal}`;
  if (mode === "agree") $(".gap").innerHTML = he(e.he);
  const resultText = passed
    ? `${icon("ok")} Верно! <span class="reward">${icon("star", 18)} +${points} XP</span>`
    : "Верный ответ";
  const nextButton = button("Дальше " + icon("arrow"), "next");
  if (task.blend) {
    const { he: syllable, labels, audio, clue } = task.blend;
    $("#feedback").innerHTML =
      `<div class="result ${passed ? "yes" : "again"}"><h2>${resultText}</h2>
       <p>${he(syllable.normalize("NFC"))} · ${labels[id]}
       <button class="voice phoneme" aria-label="Прослушать слог" data-do="segment:${id}" data-sound="${audio}" ${profile.sound ? "" : "disabled"}>${icon("speaker", 24)}</button></p>
       ${passed && !hinted ? "" : `<p>${clue}</p>`}</div>${nextButton}`;
    $("#feedback").scrollIntoView({ block: "nearest" });
    return;
  }
  const compare =
    mode === "dictate"
      ? `<p>Без огласовок — ${he(e.plain)}</p>`
      : !passed && choice != null && book.chapters[e.chapter].kind !== "Буквы"
        ? `<p>Твой ответ — ${he(book.items[choice].he)} · ${book.items[choice].ru}</p>`
        : "";
  const meaning =
    e.tr.toLowerCase() === e.ru.toLowerCase() ? e.ru : `${e.tr} · ${e.ru}`;
  const clue = task.context?.clue || e.note.split(". ")[0];
  $("#feedback").innerHTML = `<div class="result ${passed ? "yes" : "again"}">
      <h2>${resultText}</h2><div class="answerLine">${he(e.he)}<span>${meaning}</span>${voice(id)}</div>
      ${compare}${passed ? "" : `<p>${clue}</p>`}
    </div>${detail(e)}${nextButton}`;
  $("#feedback").scrollIntoView({ block: "nearest" });
}
function finish() {
  const s = profile.session;
  profile.session = null;
  task = null;
  persist();
  refresh();
  const unlockedStory = [...scenes].reverse().find(available);
  root.innerHTML = `<main class="lesson recorded"><div class="scene good">${$("#studio").innerHTML}</div>
 <h1>${s.count ? "Дубль записан!" : "Тренировка завершена"}</h1>
 ${
   s.count
     ? `<div class="creditsLine">
 <span>${icon("ok", 24)} ${s.score} из ${s.count} верно</span>
 <span>${icon("star", 23)} +${s.points} XP</span></div>`
     : ""
 }
 ${snapshot.mistakes ? button(icon("replay", 20) + " К ошибкам · " + snapshot.mistakes, "train:errors", "soft") : ""}
 ${unlockedStory && profile.sound ? button(icon("wave") + " " + unlockedStory.title, "story:" + scenes.indexOf(unlockedStory), "soft") : ""}${button("К маршруту", "home")} ${button("Ещё одно занятие", "start", "plain")}</main>`;
  window.scrollTo(0, 0);
}
root.addEventListener("click", (ev) => {
  const el = ev.target.closest("button");
  if (!el || el.disabled) return;
  if (el.dataset.say !== undefined) {
    if (storyMode) {
      say(+el.dataset.say, !!script.male);
    } else if (
      graded &&
      task?.mode === "agree" &&
      +el.dataset.say === task.id
    ) {
      say(task.id, null, [task.context.subject, task.id, task.context.object]);
    } else say(+el.dataset.say);
    return;
  }
  const [key, arg] = el.dataset.do.split(":"),
    n = Number(arg);
  if (key === "book" && selected) {
    go("book");
    $("#query").value = selected.query;
    $("#query").dispatchEvent(new Event("input", { bubbles: true }));
    window.scrollTo(0, selected.scroll);
    $('[data-do="entry:' + selected.id + '"]').focus({ preventScroll: true });
    selected = null;
    return;
  }
  if (nav.some(([k]) => k === key)) return go(key);
  switch (key) {
    case "start":
      return start("auto", null, !!profile.session);
    case "chapter":
      return start("auto", n === snapshot.unlocked ? null : n);
    case "train":
      return start(arg);
    case "wave": {
      const scene = el.closest(".onAir");
      if (scene.classList.contains("greeting")) return;
      scene.classList.add("greeting");
      setTimeout(() => scene.classList.remove("greeting"), 1320);
      break;
    }
    case "motion":
      profile.motion = !profile.motion;
      persist();
      refresh();
      el.setAttribute("aria-pressed", String(profile.motion));
      el.innerHTML = icon(profile.motion ? "pause" : "play", 19);
      break;
    case "filter":
      filter = arg;
      go("book");
      break;
    case "entry":
      selected = { query: $("#query").value, scroll: window.scrollY, id: n };
      stopAudio();
      root.innerHTML = `<main class="lesson">${intro(n)}${button(icon("back") + " В справочник", "book")}</main>`;
      window.scrollTo(0, 0);
      break;
    case "segments": {
      stopAudio();
      const parts = $("#sounds");
      parts.hidden = !parts.hidden;
      el.setAttribute("aria-expanded", String(!parts.hidden));
      if (!parts.hidden && profile.sound) say(n, null, [], parts.children);
      parts.parentElement.scrollIntoView({ block: "nearest" });
      break;
    }
    case "segment":
      say(n, null, [], [el]);
      break;
    case "learn":
      grade(null);
      break;
    case "answer":
      grade(n);
      break;
    case "next":
      turn();
      break;
    case "listen":
      heard = true;
      // Keep replays in the same voice even after grading advances the step.
      say(task.id, !!$(".onAir .eitan"));
      break;
    case "hint": {
      hinted = true;
      if (task.blend) {
        $("#feedback").innerHTML =
          `<p>${task.blend.clue} · <strong>${task.blend.labels[task.id]}</strong></p>`;
        break;
      }
      const e = book.items[task.id];
      $("#feedback").innerHTML =
        `<p>${he(task.mode === "dictate" ? e.plain : e.he)} · ${e.tr} · ${e.ru}.</p>${task.context ? `<p>${task.context.clue}</p>` : ""}`;
      break;
    }
    case "key":
      $("#dictate").value = ($("#dictate").value + arg).slice(0, 24);
      break;
    case "erase":
      $("#dictate").value = $("#dictate").value.slice(0, -1);
      break;
    case "piece":
      pieces.push(n);
      compose();
      break;
    case "undo":
      pieces.pop();
      compose();
      break;
    case "check":
      grade(null);
      break;
    case "stories":
    case "drills":
      storyList = key === "stories";
      return go("practice");
    case "story":
      storyList = true;
      openStory(n);
      break;
    case "second":
      storyTurn = 1;
      story();
      break;
    case "track":
      heard = true;
      say(trackId, !!script.male);
      break;
    case "pick":
      chooseTrack(n);
      break;
    case "save":
      backup();
      break;
    case "import":
      $("#file").click();
      break;
  }
});
root.addEventListener("input", (ev) => {
  if (ev.target.id !== "query") return;
  const clean = (s) =>
    s
      .toLowerCase()
      .replace(/[\u0591-\u05c7\u0301]/g, "")
      .trim();
  let count = 0;
  for (const el of document.querySelectorAll(".entry")) {
    const e = book.items[el.dataset.index];
    el.hidden = !clean([e.he, e.plain, e.ru, e.tr].join(" ")).includes(
      clean(ev.target.value),
    );
    if (!el.hidden) count++;
  }
  $("#empty").hidden = count > 0;
});
root.addEventListener("change", (ev) => {
  const el = ev.target;
  if (el.id === "verbRoot" || el.id === "verbSubject") {
    stopAudio();
    $("#timeline").innerHTML = timeline(
      $("#verbRoot").value,
      $("#verbSubject").value,
    );
    return;
  }
  if (el.id === "file") return restore(el.files[0]);
  if (el.dataset.setting) profile[el.dataset.setting] = el.checked;
  if (el.id === "goal") profile.goal = +el.value;
  if (["host", "reporter"].includes(el.id)) profile[el.id] = el.value;
  if (el.id === "voice") profile.voice = el.value;
  stopAudio();
  refresh();
  persist();
});
async function boot() {
  await __wbg_init({ module_or_path: bytes });
  book = JSON.parse(catalog());
  try {
    profile = await load();
  } catch {
    db = null;
    profile = fresh();
    notify("Не удалось открыть хранилище. Доступен временный режим.");
  }
  go("home");
  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    navigator.serviceWorker
      .register("./sw.js")
      .catch(() =>
        notify("Не удалось сохранить приложение для офлайн-запуска."),
      );
  }
}
boot().catch((err) => {
  console.error(err);
  root.textContent =
    "Не удалось запустить курс. Обнови браузер и открой страницу снова.";
});
