// A scene constrains the cast and possible replies. The current learner supplies the order.
const scenes = [
  {
    title: "Две записи из Хайфы",
    names: ["shem", "sham"],
    speaker: "Тамар",
    line: "Эйтан подписал обе записи одинаково. Тамар читает одну из них. Как перевести слово?",
    end: "Дорожки подписаны. Никуд в эфире!",
    pair: true,
  },
  {
    title: "Поворот к набережной",
    names: ["right", "left"],
    speaker: "Лера",
    line: "Лера ведёт команду к морю. Послушай, куда она просит повернуть на перекрёстке.",
    end: "Море уже слышно. Лера разворачивает микрофон к волнам.",
    map: true,
  },
  {
    title: "Заказ для студии",
    names: ["tea", "coffee", "juice", "water"],
    speaker: "Эйтан",
    line: "Эйтан перечисляет напитки, а ты передаёшь заказ в кафе. Что записать?",
    end: "Заказ собран. Эйтан наконец выпьет что-нибудь горячее!",
    male: true,
  },
  {
    title: "Сине-белый эфир",
    names: ["flag", "song", "holiday", "country"],
    speaker: "Тамар",
    line: "Для передачи ко Дню независимости Израиля Тамар подбирает названия глав. Какую главу она объявила?",
    end: "Выпуск готов! С праздником, Израиль!",
  },
];
function sceneIds(s) {
  return s.names.map((id) => book.items.findIndex((e) => e.id === id));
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
  const ids = sceneIds(script);
  const start = Math.floor(Math.random() * ids.length);
  parts = ids
    .slice(start)
    .concat(ids.slice(0, start))
    .sort((a, b) => trouble(b) - trouble(a))
    .slice(0, 2);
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
  const ids = sceneIds(script);
  choiceIds = ids.filter((i) => i !== trackId);
  const at = Math.floor(Math.random() * ids.length);
  choiceIds.splice(at, 0, trackId);
  root.innerHTML = `<main class="lesson story">
 <div class="scene">${$(script.map ? "#lera" : "#studio").innerHTML}</div>
 <div class="label">${script.speaker} · ${storyTurn + 1} из 2</div>
 <h1>${script.title}</h1><p>${storyTurn ? "Послушай вторую реплику." : script.line}</p>
 ${button(icon("speaker") + " Слушать", "track", "audioBtn")}
 <div class="options">${choiceIds.map((n) => button(book.items[n].ru, "pick:" + n, "option")).join("")}</div>
 <div id="feedback" role="status"></div>${button("К практике", "practice", "plain")}</main>`;
  window.scrollTo(0, 0);
}
function chooseTrack(n) {
  if (!heard) return notify("Сначала послушай запись");
  if (graded) return;
  const e = book.items[trackId],
    ok = n === trackId;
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
    document.querySelectorAll(".option").forEach((el) => (el.disabled = true));
    $("#feedback").innerHTML =
      `<p>${he(e.he)} · ${e.tr} · ${e.ru}</p>` +
      (storyTurn ? script.end : button("Дальше " + icon("arrow"), "second"));
  } else {
    hinted = true;
    $("#feedback").innerHTML =
      `<p>Нужен ещё дубль. ${he(e.he)} · ${e.tr}. ${e.note}</p>`;
  }
}
