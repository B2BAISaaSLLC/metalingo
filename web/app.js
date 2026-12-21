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
  const value = profile.days[today()] || 0;
  return `<aside><section class="summary"><h2>Цель на сегодня ${icon("target", 25)}</h2>
 <p><strong>${value} из ${profile.goal}</strong> заданий</p>${bar(value, profile.goal)}
 <small>${value >= profile.goal ? "Цель достигнута! Можно отдохнуть." : "Одна короткая тренировка в день"}</small></section>
 <section class="summary"><h2>Моя практика</h2>${[
   ["due", "Пора повторить", snapshot.due],
   ["errors", "Работа над ошибками", snapshot.mistakes],
 ]
   .map(([k, t, n]) =>
     button(
       `${t}<span>${n} ${icon("right", 17)}</span>`,
       "train:" + k,
       "lineBtn",
     ),
   )
   .join("")}</section>
 <section class="note"><h3>${icon("light")} Никуд подсказывает</h3><p>${snapshot.unlocked === 0 ? "Начинай с правого края. Название буквы и звук, который она даёт, могут отличаться." : book.chapters[snapshot.unlocked].description}</p></section>
 </aside>`;
}
function home() {
  const { unlocked, levels } = snapshot,
    current = book.chapters[unlocked],
    s = profile.session;
  const active = s?.focus ?? unlocked;
  const name =
    s && s.mode !== "auto" ? "Тренировка" : book.chapters[active].title;
  return `<main class="wrap layout"><div>
 <section class="hero"><div class="scene">${$("#studio").innerHTML}
 <button id="pause" aria-label="Переключить анимацию" data-do="motion">${icon(profile.motion ? "pause" : "play", 19)}</button></div>
 <div class="heroBody"><div><div class="label">${s ? "Занятие · " + s.count + " из " + profile.goal : "Тема " + (unlocked + 1) + " · " + current.kind}</div><h1>${name}</h1></div>
 ${button((s ? "Продолжить" : "Начать занятие") + icon("arrow"), "start")}</div></section>
 <div class="heading"><h2>Маршрут курса</h2><span>${unlocked + (levels.every((v) => v >= 2) ? 1 : 0)} из ${book.chapters.length} тем</span></div>
 <div class="path">${book.chapters
   .map((c, i) => {
     const count = levels.slice(c.start, c.end).filter((v) => v >= 2).length,
       n = c.end - c.start;
     const locked = i > unlocked;
     return `<button data-do="chapter:${i}" class="stop ${locked ? "locked" : count === n ? "cleared" : "current"}" ${locked ? "disabled" : ""}>
   <span class="number">${locked ? icon("lock", 19) : count === n ? icon("ok") : i + 1}</span>
   <span><strong>${c.title}</strong><small>${c.kind} · ${count} из ${n}</small></span>${locked ? "" : icon("right")}</button>`;
   })
   .join("")}</div></div>${goal()}</main>`;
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
 <div class="tabs">${groups.map((t) => button(t, "filter:" + t, filter === t ? "active" : "")).join("")}</div>
 ${
   filter === "Грамматика"
     ? grammar()
     : `<input id="query" type="search" placeholder="Поиск на русском или иврите" aria-label="Поиск">
 <div class="library">${visible.map(([e, i]) => `<article class="entry" data-index="${i}"><button data-do="entry:${i}">${he(e.he)} <span>${e.ru}</span>${done(i) ? icon("ok", 17) : ""}</button>${voice(i)}</article>`).join("")}</div><p id="empty" ${visible.length ? "hidden" : ""}>Ничего не нашлось. Новые записи появляются после знакомства в курсе.</p>`
 }
 </main>`;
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
  return rules
    .map(([t, d]) => `<details><summary>${t}</summary><p>${d}</p></details>`)
    .join("");
}
function practice() {
  return `<main class="wrap narrow"><h1>Практика</h1><p>Выбери, что повторить. Здесь встречается только знакомый материал.</p>
 ${[
   ["due", "replay", "Пора повторить", snapshot.due],
   ["errors", "target", "Работа над ошибками", snapshot.mistakes],
   ["read", "book", "Чтение"],
   ["reverse", "back", "С русского на иврит"],
   ["listen", "wave", "На слух"],
   ["write", "edit", "Сборка слов и фраз"],
   ["plain", "book", "Чтение без огласовок"],
   ["dictate", "edit", "Диктант"],
 ]
   .map(([key, i, title, n]) =>
     button(
       `${icon(i)}<strong>${title}</strong>${n ?? ""} ${icon("right")}`,
       "train:" + key,
       "rowBtn",
     ),
   )
   .join("")}
 <h2>Истории</h2>${sceneList()}</main>`;
}
function settings() {
  const list = [
    ["sound", "Звук"],
    ["slow", "Медленная речь"],
    ["motion", "Анимация"],
    ["large", "Увеличить иврит"],
  ];
  return `<main class="wrap narrow"><h1>Профиль</h1>
 <p>Освоено записей — <strong>${snapshot.levels.filter((v) => v >= 2).length}</strong>. Дней с занятиями — <strong>${Object.keys(profile.days).length}</strong>.</p>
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
 <label>Голос Тамар<select id="host"></select></label>
 <label>Голос Эйтана<select id="reporter"></select></label>
 <small>В списке доступны установленные на устройстве голоса иврита для слов и фраз. Буквы и похожие чтения звучат из встроенных записей.</small>
 <small>Тамар озвучена моделью Noa. Для Эйтана у того же голоса понижены тон и форманты.</small>
 ${list.map(([k, t]) => `<label>${t}<input type="checkbox" data-setting="${k}" ${profile[k] ? "checked" : ""}></label>`).join("")}
 <h2>Данные на этом устройстве</h2>
 <p>Копия сохранит занятия и настройки. Очистка данных браузера может удалить прогресс.</p>
 <div class="actions">${button("Скачать копию", "save", "soft")}${button("Загрузить копию", "import", "soft")}<input type="file" id="file" accept=".json" hidden></div>
 <h2>Установка</h2>
 <p>${location.protocol === "file:" ? "Это переносимая копия. Для установки открой сайт Metalingo по HTTPS." : "На Android выбери «Установить приложение» в меню Chrome. На iPhone открой «Поделиться» в Safari и нажми «На экран Домой»."}</p>
 <p id="offline">${navigator.serviceWorker?.controller ? "Можно заниматься без сети." : "Все звуки встроены в страницу."}</p>
 <a href="${source}">Исходный код · GNU AGPLv3</a> · <a href="${source}/blob/main/NOTICE.md">Материалы</a><details><summary>Лицензии и авторство</summary><pre id="credits"></pre></details></main>`;
}
