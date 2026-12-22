let tab = "home",
  filter = "Буквы",
  selected = null;
const nav = [
  ["home", "Курс"],
  ["book", "Справочник"],
  ["practice", "Практика"],
  ["person", "Профиль"],
];
const source = "https://github.com/B2BAISaaSLLC/metalingo";
const he = (text, cls = "") =>
  `<b dir="rtl" lang="he" class="${cls}">${text}</b>`;
const voice = (id) =>
  `<button class="voice" data-say="${id}" aria-label="Прослушать" ${!profile.sound ? "disabled" : ""}>${icon("speaker", 25)}</button>`;
const button = (text, action, cls = "cta") =>
  `<button class="${cls}" data-do="${action}">${text}</button>`;
const done = (i) => snapshot.levels[i] >= 2;
const bar = (n, total) =>
  `<progress value="${Math.min(n, total)}" max="${total}" aria-label="Прогресс"></progress>`;
function streak() {
  let n = 0,
    d = today();
  if (!profile.days[d]) d--;
  while (profile.days[d--]) n++;
  return n;
}
function header() {
  return `<header><div class="wrap top">
 <button class="brand" data-do="home"><img src="${iconUrl}" alt="">metalingo</button>
 <nav>${nav.map(([key, title]) => `<button data-do="${key}" ${key === tab ? 'aria-current="page"' : ""}>${icon(key)}${title}</button>`).join("")}</nav>
 <div class="xp"><span title="Дней подряд">${icon("fire")} ${streak()}</span><span>${icon("star")} ${profile.xp} XP</span></div>
 </div></header>`;
}
function goal() {
  const count = profile.days[today()] || 0;
  return `<section class="daily">
   ${icon("target", 25)}<strong>Сегодня</strong>${bar(count, profile.goal)}
   <span>${count} / ${profile.goal}</span>${count >= profile.goal ? icon("ok") : ""}</section>`;
}
function routeStop(c, i) {
  const { unlocked, levels } = snapshot;
  const count = levels.slice(c.start, c.end).filter((v) => v >= 2).length;
  const locked = i > unlocked,
    complete = count >= c.target;
  return `<button data-do="chapter:${i}" class="stop ${locked ? "locked" : complete ? "cleared" : "current"}" ${locked ? "disabled" : ""}>
  <span class="number">${locked ? icon("lock", 18) : complete ? icon("ok") : i + 1}</span>
  <span><strong>${c.title}</strong>${!locked && !complete ? `<small>${count} из ${c.target}</small>` : ""}</span>
  ${locked ? "" : icon("right", 19)}</button>`;
}
function place(chapter) {
  const opening = book.items[chapter.start].id;
  if (["where", "clockone", "sixhalf"].includes(opening)) return "lera";
  if (["shekel", "tomato", "howmuch"].includes(opening)) return "market";
  return "studio";
}
function home() {
  const { unlocked, levels } = snapshot;
  const s = profile.session;
  const active = s?.focus ?? unlocked;
  const name =
    s && s.mode !== "auto" ? "Тренировка" : book.chapters[active].title;
  const start = Math.max(0, Math.min(unlocked - 1, book.chapters.length - 5));
  const stops = book.chapters.map(routeStop);
  const review = [
    ["due", "Повторить", snapshot.due],
    ["errors", "Ошибки", snapshot.mistakes],
  ];
  return `<main class="wrap layout">
  <div>
   <section class="hero"><div class="scene">${$("#" + place(book.chapters[active])).innerHTML}
   <button id="pause" aria-label="Анимация" aria-pressed="${profile.motion}" data-do="motion">${icon(profile.motion ? "pause" : "play", 19)}</button></div>
   <div class="heroBody"><h1>${name}</h1>
   ${button((s ? "Продолжить" : "Начать") + icon("arrow"), "start")}</div></section>
   ${goal()}
   <div class="reviews">${review
     .filter(([, , n]) => n)
     .map(([k, t, n]) =>
       button(`${t} · ${n} ${icon("right", 17)}`, "train:" + k, "plain"),
     )
     .join("")}</div>
  </div>
  <section class="path">
   <div class="heading"><h2>Темы</h2><span>${unlocked + Number(book.chapters.every((c) => levels.slice(c.start, c.end).filter((v) => v >= 2).length >= c.target))} / ${stops.length}</span></div>
   ${start ? `<details><summary>Пройденные</summary>${stops.slice(0, start).join("")}</details>` : ""}
   ${stops.slice(start, start + 5).join("")}
   ${stops.length > start + 5 ? `<details><summary>Дальше по курсу</summary>${stops.slice(start + 5).join("")}</details>` : ""}
  </section></main>`;
}
function library() {
  const groups = [
    "Буквы",
    "Чтение",
    "Слова",
    "Фразы",
    "Изученные",
    "Грамматика",
  ];
  const visible = book.items
    .map((e, i) => [e, i])
    .filter(([e, i]) =>
      filter === "Изученные"
        ? snapshot.progress.seen.includes(i)
        : book.chapters[e.chapter].kind === filter,
    );
  return `<main class="wrap narrow"><h1>Справочник</h1>
 <div class="tabs bookTabs">${groups.map((t) => button(t, "filter:" + t, filter === t ? "active" : "")).join("")}</div>
 ${
   filter === "Грамматика"
     ? grammar()
     : `<input id="query" type="search" placeholder="Поиск на русском или иврите" aria-label="Поиск">
 <div class="library">${visible.map(([e, i]) => `<article class="entry" data-index="${i}"><button data-do="entry:${i}">${he(e.he)} <span>${e.ru}</span>${done(i) ? icon("ok", 17) : ""}</button>${voice(i)}</article>`).join("")}</div><p id="empty" ${visible.length ? "hidden" : ""}>Пока пусто</p>`
 }
 </main>`;
}
const paradigms = {
  write: ["wrote", "write", "willwrite"],
  read: ["pastread", "read", "willread"],
  send: ["sent", "send", "willsend"],
};
function timeline(verb = "write", sex = "m") {
  return paradigms[verb]
    .map((stem, j) => {
      const i = book.items.findIndex((e) => e.id === stem + sex);
      const e = book.items[i];
      return `<div class="tenseRow">
      <span><small>${["Вчера", "Сейчас", "Завтра"][j]}</small>${e.ru.split(" (")[0]}</span>
      <span>${he(e.he)}<small>${e.tr}</small></span>${voice(i)}</div>`;
    })
    .join("");
}
function grammar() {
  const rules = [
    [
      "Направление письма",
      "Читай справа налево. В слове " +
        he("שָׁם") +
        " справа «ша», слева конечная «м». Порядок звуков — шам.",
    ],
    [
      "Пять конечных форм",
      "В конце слова пять букв меняют вид. Сравни пары " +
        ["כ ך", "מ ם", "נ ן", "פ ף", "צ ץ"].map((t) => he(t)).join(", ") +
        ".",
    ],
    [
      "Огласовки",
      "Черта под буквой — «а». Одна точка — «и», две рядом или три треугольником — «э». Точка над Вав — «о», внутри — «у». Шва может читаться как короткое «э» или не давать гласной.",
    ],
    [
      "Ты и я",
      "Слово " +
        he("אֲנִי") +
        " подходит всем. К мужчине обращаются " +
        he("אַתָּה") +
        ", а к женщине " +
        he("אַתְּ") +
        ". Для выбора «ты» важен собеседник.",
    ],
    [
      "Настоящее время",
      he("הוּא שׁוֹתֶה") +
        " — он пьёт. " +
        he("הִיא שׁוֹתָה") +
        " — она пьёт. Меняется гласная в последнем слоге. Без огласовок написание глагола совпадёт.",
    ],
    [
      "Определённый артикль",
      "Букву " +
        he("ה") +
        " обычно читают «ха» и пишут слитно с существительным. " +
        he("יֶלֶד") +
        " — мальчик, " +
        he("הַיֶּלֶד") +
        " — тот самый мальчик.",
    ],
    [
      "Порядок слов",
      "Частый порядок — кто, что делает, с чем. В " +
        he("הִיא שׁוֹתָה מַיִם") +
        " сначала «она», затем «пьёт», затем «воду». Прилагательное обычно стоит после существительного.",
    ],
  ];
  return (
    `<details id="verbForms"><summary>Сравнить времена</summary>
    <div class="verbControls">
      <select id="verbSubject" aria-label="Кто"><option value="m">Он</option><option value="f">Она</option></select>
      <select id="verbRoot" aria-label="Действие">
        <option value="write">Писать</option><option value="read">Читать</option><option value="send">Отправлять</option>
      </select>
    </div>
    <div id="timeline" aria-live="polite">${timeline()}</div></details>` +
    rules
      .map(([t, d]) => `<details><summary>${t}</summary><p>${d}</p></details>`)
      .join("")
  );
}
let storyList = false;
function practice() {
  return `<main class="wrap narrow"><h1>Практика</h1>
 <div class="tabs">${button("Задания", "drills", storyList ? "" : "active")}${button("Истории", "stories", storyList ? "active" : "")}</div>
 ${
   storyList
     ? sceneList()
     : !snapshot.available.length
       ? `<div class="panel firstPractice"><div class="scene">${$("#studio").innerHTML}</div>
 <h2>Сначала две буквы</h2>${button((profile.session ? "Продолжить" : "Начать") + icon("arrow"), "start")}</div>`
       : [
           ["due", "replay", "Пора повторить", snapshot.due],
           ["errors", "target", "Мои ошибки", snapshot.mistakes],
           ["read", "book", "Чтение"],
           ["blend", "wave", "Слоги"],
           ["contrast", "target", "Похожие знаки"],
           ["agree", "edit", "Формы глагола"],
           ["reverse", "back", "С русского на иврит"],
           ["listen", "wave", "На слух"],
           ["write", "edit", "Сборка"],
           ["plain", "book", "Без огласовок"],
           ["dictate", "edit", "Диктант"],
         ]
           .filter(([key, , , n]) =>
             n === undefined ? snapshot.available.includes(key) : n > 0,
           )
           .map(([key, i, title, n]) =>
             button(
               `${icon(i)}<strong>${title}</strong>${n ?? ""} ${icon("right")}`,
               "train:" + key,
               "rowBtn",
             ),
           )
           .join("")
 }
 </main>`;
}
function settings() {
  const list = [
    ["sound", "Звук"],
    ["slow", "Медленная речь"],
    ["motion", "Анимация"],
    ["large", "Увеличить иврит"],
  ];
  return `<main class="wrap narrow"><h1>Профиль</h1>
 <p>Освоено · <strong>${snapshot.levels.filter((v) => v >= 2).length}</strong> &nbsp; Дней занятий · <strong>${Object.keys(profile.days).length}</strong>.</p>
 <section class="panel"><h2>Достижения</h2>
 ${[
   [profile.xp > 0, "Первый ответ"],
   [snapshot.unlocked > 0, "Первые звуки"],
   [streak() >= 3, "Три дня подряд"],
   [profile.xp >= 500, "500 XP"],
 ]
   .map(
     ([d, t]) =>
       `<p class="badge ${d ? "won" : ""}">${icon(d ? "star" : "lock")} ${t}</p>`,
   )
   .join("")}</section>
 <h2>Настройки</h2>
 <label>Цель на день<select id="goal">${[5, 8, 12].map((n) => `<option value="${n}" ${profile.goal === n ? "selected" : ""}>${n} заданий</option>`).join("")}</select></label>
 <label>Озвучка<select id="voice">${[
   ["alternate", "По очереди"],
   ["high", "Тамар"],
   ["low", "Эйтан"],
 ]
   .map(
     ([k, t]) =>
       `<option value="${k}" ${profile.voice === k ? "selected" : ""}>${t}</option>`,
   )
   .join("")}</select></label>
 <details><summary>Голоса героев</summary><label>Голос Тамар<select id="host"></select></label>
 <label>Голос Эйтана<select id="reporter"></select></label>
 <small>Можно выбрать голоса иврита с устройства. Встроенный голос Эйтана — пониженный тембр Noa.</small></details>
 ${list.map(([k, t]) => `<label>${t}<input type="checkbox" data-setting="${k}" ${profile[k] ? "checked" : ""}></label>`).join("")}
 <h2>Прогресс</h2>
 <p>Хранится на этом устройстве.</p>
 <div class="actions">${button("Скачать копию", "save", "soft")}${button("Загрузить копию", "import", "soft")}<input type="file" id="file" accept=".json" hidden></div>
 <details><summary>Как установить</summary>
 <p>${location.protocol === "file:" ? "Это переносимая копия. Для установки открой сайт Metalingo по HTTPS." : "На Android выбери «Установить приложение» в меню Chrome. На iPhone открой «Поделиться» в Safari и нажми «На экран Домой»."}</p>
 </details><p id="offline">${navigator.serviceWorker?.controller ? "Можно заниматься без сети." : "Все звуки встроены в страницу."}</p>
 <a href="${source}">Исходный код · GNU AGPLv3</a> · <a href="${source}/blob/main/NOTICE.md">Материалы</a><details><summary>Лицензии и авторство</summary><pre id="credits"></pre></details></main>`;
}
