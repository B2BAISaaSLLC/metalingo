const $ = (q) => document.querySelector(q),
  root = $("#app");
let db,
  profile,
  book,
  snapshot,
  toastTimer,
  activeAudio,
  playToken = 0;
function notify(msg) {
  const el = $("#toast");
  el.hidden = false;
  el.textContent = msg;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (el.hidden = true), 4200);
}
function today() {
  let d = new Date();
  return Math.floor(
    Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000,
  );
}
function fresh() {
  return {
    format: "metalingo-1",
    progress: {},
    seed: crypto.getRandomValues(new Uint32Array(1))[0],
    xp: 0,
    days: {},
    session: null,
    voice: "alternate",
    motion: true,
    sound: true,
    large: false,
    goal: 8,
    slow: false,
    history: [],
  };
}
function engine(a, session = a.session, answer = null) {
  const result = next(
    JSON.stringify({
      progress: a.progress,
      day: today(),
      seed: a.seed,
      mode: session?.mode || "auto",
      focus: session?.focus ?? null,
      sound: a.sound,
      answer,
    }),
  );
  if (!result) throw Error("Данные прогресса не прошли проверку");
  return JSON.parse(result);
}
function valid(raw) {
  const a = translateProfile(raw, book, legacyCatalog, false);
  const uint = (x) => Number.isSafeInteger(x) && x >= 0 && x < 1e9;
  if (
    !a ||
    a.format !== "metalingo-1" ||
    !uint(a.xp) ||
    !a.days ||
    !Object.entries(a.days).every(([d, v]) => /^\d+$/.test(d) && uint(v)) ||
    !["alternate", "high", "low"].includes(a.voice) ||
    ![5, 8, 12].includes(a.goal) ||
    !["motion", "sound", "large", "slow"].every(
      (k) => typeof a[k] === "boolean",
    ) ||
    !Array.isArray(a.history) ||
    a.history.length > 500 ||
    (a.session &&
      (![
        "auto",
        "errors",
        "due",
        "listen",
        "read",
        "write",
        "reverse",
        "dictate",
        "plain",
        "agree",
        "blend",
        "contrast",
      ].includes(a.session.mode) ||
        !uint(a.session.count) ||
        !uint(a.session.score) ||
        !uint(a.session.points)))
  )
    throw Error("Формат файла не поддерживается");
  const state = engine(a);
  if (a.session?.focus != null && a.session.focus > state.unlocked)
    a.session.focus = null;
  return a;
}
async function load() {
  const initial = await new Promise((ok, fail) => {
    const req = indexedDB.open("metalingo", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("local");
    req.onerror = () => fail(req.error);
    req.onsuccess = () => {
      db = req.result;
      const read = db.transaction("local").objectStore("local").get("profile");
      read.onsuccess = () => ok(read.result);
      read.onerror = () => fail(read.error);
    };
  });
  return initial ? valid(initial) : fresh();
}
function persist() {
  if (!db) {
    notify("Память браузера недоступна. Экспортируй прогресс перед выходом.");
    return;
  }
  const tx = db.transaction("local", "readwrite");
  tx.onabort = () =>
    notify("Не удалось сохранить занятие. Скачай резервную копию.");
  tx.objectStore("local").put(savedProfile(), "profile");
}
function backup() {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(savedProfile())], { type: "application/json" }),
  );
  a.download = "metalingo-" + new Date().toISOString().slice(0, 10) + ".json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}
async function restore(file) {
  if (!file) return;
  try {
    if (file.size > 3000000) throw Error();
    const a = valid(JSON.parse(await file.text()));
    if (
      !confirm(
        "Заменить текущий прогресс? В копии " +
          a.xp +
          " XP и " +
          (a.progress.seen?.length || 0) +
          " изучаемых записей.",
      )
    )
      return;
    profile = a;
    persist();
    go("home");
  } catch {
    notify("Не удалось прочитать копию Metalingo. Текущий прогресс сохранён.");
  }
}
function stopAudio() {
  $(".listening")?.classList.remove("listening");
  playToken++;
  if (window.speechSynthesis?.speaking) window.speechSynthesis.cancel();
  if (activeAudio) {
    activeAudio.pause();
    activeAudio = null;
  }
  document
    .querySelectorAll(".playing")
    .forEach((el) => el.classList.remove("playing"));
}
function lowerVoice() {
  return (
    profile.voice === "low" ||
    (profile.voice === "alternate" && profile.progress.step % 2 === 1)
  );
}
function say(id, low = null, sequence = [id], groups = null) {
  if (!profile.sound) {
    notify("Звук выключен в профиле.");
    return;
  }
  stopAudio();
  $(".onAir, .story .scene")?.classList.add("listening");
  const token = playToken,
    queue = groups ? [...groups] : sequence.flatMap((i) => book.items[i].clips);
  const male = low ?? lowerVoice();
  const speaker = $('[data-say="' + id + '"]');
  if (!groups) speaker?.classList.add("playing");
  const play = () => {
    if (token !== playToken) return;
    const part = queue.shift();
    if (!part) {
      stopAudio();
      return;
    }
    const name = groups ? part.dataset.sound : part;
    if (groups) {
      document
        .querySelectorAll(".soundPart.playing")
        .forEach((el) => el.classList.remove("playing"));
      part.classList.add("playing");
    }
    const audio = (activeAudio = new Audio(clips[name + (male ? "-m" : "")]));
    audio.playbackRate = profile.slow ? 0.78 : 1;
    audio.onended = play;
    audio.play().catch(() => {
      if (token === playToken) {
        stopAudio();
        notify("Звук недоступен. Попробуй нажать ещё раз.");
      }
    });
  };
  const item = book.items[id];
  const chosen = profile[male ? "reporter" : "host"];
  const local = chosen && installedVoices().find((v) => v.voiceURI === chosen);
  const usesWords = ["Слова", "Фразы", "Диалоги"].includes(
    book.chapters[item.chapter].kind,
  );
  if (
    !groups &&
    local &&
    usesWords &&
    !["shem", "sham", "drinkm", "drinkf", "wantm", "wantf"].includes(item.id)
  ) {
    const speech = new SpeechSynthesisUtterance(
      sequence.map((i) => book.items[i].he).join(" "),
    );
    speech.voice = local;
    speech.lang = local.lang;
    speech.rate = profile.slow ? 0.72 : 0.92;
    speech.onerror = play;
    speech.onend = () => {
      if (token === playToken) stopAudio();
    };
    window.speechSynthesis.speak(speech);
  } else play();
}

// Only enumerate on-device voices and populate options using text nodes.
function installedVoices() {
  return (
    window.speechSynthesis
      ?.getVoices()
      .filter((v) => v.localService && /^(he|iw)(-|$)/i.test(v.lang)) || []
  );
}
function fillVoiceSelectors() {
  for (const field of ["host", "reporter"]) {
    const select = document.getElementById(field);
    if (!select) continue;
    select.replaceChildren(new Option("Встроенный", ""));
    for (const v of installedVoices())
      select.add(new Option(v.name, v.voiceURI));
    select.value = installedVoices().some((v) => v.voiceURI === profile[field])
      ? profile[field]
      : "";
  }
}
window.speechSynthesis?.addEventListener("voiceschanged", fillVoiceSelectors);
