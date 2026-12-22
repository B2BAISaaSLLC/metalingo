// A scene constrains the cast and possible replies. The current learner supplies the order.
const scenes = [
  {
    title: "Две записи из Хайфы",
    names: ["shem", "sham"],
    speaker: "Тамар",
    line: "Какую запись нашла Тамар?",
    end: "Дорожки подписаны. Никуд в эфире!",
    pair: true,
  },
  {
    title: "Поворот к набережной",
    names: ["right", "left"],
    speaker: "Лера",
    line: "Куда Лера просит повернуть?",
    end: "Море уже слышно. Лера разворачивает микрофон к волнам.",
    art: "lera",
  },
  {
    title: "Заказ для студии",
    names: ["tea", "coffee", "juice", "water"],
    speaker: "Эйтан",
    line: "Что заказал Эйтан?",
    end: "Напитки в студии. Начинаем эфир!",
    male: true,
  },
  {
    title: "Сине-белый эфир",
    names: ["flag", "song", "holiday", "country"],
    speaker: "Тамар",
    line: "Как Тамар назвала главу ко Дню независимости?",
    end: "Выпуск готов! С праздником, Израиль!",
  },
  {
    title: "Никуд на рынке",
    names: ["orange", "banana", "lemon", "grapes"],
    follow: ["onekg", "halfkg"],
    line: "Что купить для Тамар?",
    next: "Сколько взвесить?",
    art: "market",
    end: "Пакет у Тамар. Апельсин у Никуда.",
  },
  {
    title: "Успеть к эфиру",
    names: ["sixhalf", "sevenhalf", "eighthalf", "ninehalf"],
    follow: ["sixquarter", "sevenquarter", "eightquarter", "toeight"],
    line: "Во сколько Лера ждёт звонка?",
    next: "Во сколько перезвонить завтра?",
    art: "lera",
    end: "Записано! Лера в эфире.",
  },
  {
    title: "За минуту до новостей",
    names: ["message", "letter", "article", "paper"],
    follow: ["readm", "writem", "sendm"],
    line: "Что получил Эйтан?",
    next: "Что он делает?",
    male: true,
    end: "Запись готова. Передаём слово Тамар!",
  },
];
function sceneIds(s) {
  return [...s.names, ...(s.follow || [])].map((id) =>
    book.items.findIndex((e) => e.id === id),
  );
}
function available(s) {
  return sceneIds(s).every((i) => snapshot.progress.seen.includes(i));
}
function sceneList() {
  return scenes
    .map((s, k) =>
      button(
        icon(available(s) ? "speaker" : "lock") +
          `<strong>${s.title}</strong>` +
          icon("right"),
        "story:" + k,
        "rowBtn",
      ),
    )
    .join("");
}
let script, parts, trackId, choiceIds;
function openStory(k) {
  refresh();
  script = scenes[k];
  if (!available(script)) {
    const ch = Math.max(...sceneIds(script).map((i) => book.items[i].chapter));
    return notify(
      "Сначала познакомься со словами в теме «" +
        book.chapters[ch].title +
        "».",
    );
  }
  if (!profile.sound) return notify("Для диалога включи звук.");
  // Revisit heard-but-confused words first. Only previously introduced words enter the scene.
  const trouble = (i) =>
    Number(!!snapshot.progress.skills[i + ":listen"]?.retry);
  const sample = (names) => {
    const ids = sceneIds({ names });
    const start = Math.floor(Math.random() * ids.length);
    return ids
      .slice(start)
      .concat(ids.slice(0, start))
      .sort((a, b) => trouble(b) - trouble(a))
      .slice(0, 2);
  };
  parts = sample(script.names);
  if (script.follow) parts[1] = sample(script.follow)[0];
  storyTurn = 0;
  story();
}
function story() {
  stopAudio();
  storyMode = true;
  heard = false;
  graded = false;
  hinted = false;
  trackId = parts[storyTurn];
  const ids = sceneIds({ names: (storyTurn && script.follow) || script.names });
  choiceIds = ids.filter((i) => i !== trackId);
  const at = Math.floor(Math.random() * ids.length);
  choiceIds.splice(at, 0, trackId);
  root.innerHTML = `<main class="lesson story">
 <div class="scene" data-host="${script.male ? "eitan" : "tamar"}">${$("#" + (script.art || "studio")).innerHTML}</div>
 
 <h1>${script.title}</h1><p>${storyTurn ? script.next || "А теперь вторая запись." : script.line}</p>
 ${button(icon("speaker") + " Слушать", "track", "audioBtn")}
 <div class="options">${choiceIds.map((n) => button(produce(book.items[n]) || visual(book.items[n]) || book.items[n].ru, "pick:" + n, "option")).join("")}</div>
 <div id="feedback" role="status"></div>${button("К практике", "practice", "plain")}</main>`;
  window.scrollTo(0, 0);
}
function chooseTrack(n) {
  if (!heard) return notify("Сначала послушай запись");
  if (graded) return;
  const e = book.items[trackId],
    ok = n === trackId;
  stopAudio();
  $(".scene").className = "scene " + (ok ? "good" : "retry");
  if (!hinted) {
    const answer = { id: trackId, mode: "listen", choice: n, hint: false };
    profile.progress = engine(profile, null, answer).progress;
    profile.days[today()] = (profile.days[today()] || 0) + 1;
    profile.history.push({ ...answer, day: today(), passed: ok });
    profile.history = profile.history.slice(-500);
    if (ok) profile.xp += 10;
    persist();
  }
  if (ok) {
    graded = true;
    document.querySelectorAll(".option").forEach((el) => {
      el.disabled = true;
      if (el.dataset.do === "pick:" + n) el.classList.add("right");
    });
    $("#feedback").innerHTML =
      `<div class="result yes"><div class="answerLine">${he(e.he)}<span>${e.tr} · ${e.ru}</span>${voice(trackId)}</div>
      ${storyTurn ? `<p>${script.end}</p>` : ""}</div>` +
      (storyTurn ? "" : button("Дальше " + icon("arrow"), "second"));
  } else {
    hinted = true;
    const wrong = $('[data-do="pick:' + n + '"]');
    wrong.classList.add("wrong");
    wrong.disabled = true;
    $("#feedback").innerHTML =
      `<div class="result again">Ещё дубль! ${he(e.he)} · ${e.tr}</div>`;
  }
}
