const numberIds = [
  "zero",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
];

function dial(value) {
  const [hours, minutes] = value.split(":").map(Number);
  const ticks = Array.from(
    { length: 60 },
    (_, i) =>
      `<path transform="rotate(${i * 6})" d="M0 -88V${i % 5 ? -85 : -81}" stroke-width="${i % 5 ? 1.5 : 3}"/>`,
  ).join("");
  const numbers = Array.from({ length: 12 }, (_, i) => {
    const rad = (i * Math.PI) / 6;
    return `<text x="${66 * Math.sin(rad)}" y="${6 - 66 * Math.cos(rad)}">${i || 12}</text>`;
  }).join("");
  return `<svg class="dial" role="img" aria-label="Часы, ${value}" viewBox="-100 -100 200 200">
    <g stroke="currentColor" stroke-linecap="round">
      <circle r="96" fill="#ffca47" stroke-width="4"/><circle r="90" fill="#fffdf5" stroke-width="2"/>
      ${ticks}
      <g stroke="none" fill="currentColor" text-anchor="middle" font-weight="900" font-size="18">${numbers}</g>
      <path d="M0 5V-42" transform="rotate(${30 * hours + minutes / 2})" stroke-width="9"/>
      <path d="M0 8V-61" transform="rotate(${6 * minutes})" stroke="#204fdc" stroke-width="5"/>
      <circle r="6" fill="#ff9364" stroke-width="3"/>
    </g></svg>`;
}
function countFruit(n) {
  const fruit = (
    x,
    y,
  ) => `<g transform="translate(${x} ${y})" stroke="#352441" stroke-width="2.7">
    <path d="M1 -11Q-2-29 15-24Q13-13 1-11" fill="#50b97c"/>
    <path d="M-1 -13L-5 -23" stroke-linecap="round"/>
    <circle r="16" fill="#ff9c36"/>
    <path d="M-10 -4Q-9 -9 -4 -10" stroke="#fff1ba" fill="none" stroke-linecap="round"/>
  </g>`;
  const row = (size, y) =>
    Array.from({ length: size }, (_, i) =>
      fruit(24 + ((5 - size) / 2 + i) * 48, y),
    ).join("");
  return `<svg class="fruit" viewBox="0 0 240 102" role="img" aria-label="Апельсины, ${n}">
  ${n ? row(Math.min(5, n), n > 5 ? 28 : 53) + row(Math.max(0, n - 5), 78) : '<ellipse cx="120" cy="50" rx="19" ry="25" fill="none" stroke="#204fdc" stroke-width="9"/>'}</svg>`;
}
function visual(e) {
  if (/^\d{1,2}:\d{2}$/.test(e.ru)) return dial(e.ru);
  const n = numberIds.indexOf(e.id);
  return n >= 0 ? countFruit(n) : "";
}
function canPicture(e) {
  return numberIds.includes(e.id) || /^\d{1,2}:\d{2}$/.test(e.ru);
}

function produce(e) {
  const leaf =
    '<path fill="#4ab678" d="M47 24Q49 4 75 10Q72 29 47 24Z"/><path d="M48 33L40 11"/>';
  const items = {
    orange:
      leaf +
      '<circle cx="48" cy="57" r="32" fill="#ff9139"/><path stroke="#ffe6aa" stroke-width="6" d="M27 50Q28 44 36 39"/><path stroke="#de5d24" d="M57 71h1m8-9h1"/>',
    lemon:
      '<g transform="rotate(42 48 48)"><path fill="#ffe242" d="M40 11Q46-1 55 11C82 26 86 66 55 84Q49 98 40 84C12 67 15 28 40 11Z"/><path d="M31 44Q31 34 39 27" stroke="#fff9cd" stroke-width="7"/></g>',
    banana:
      '<path fill="#ffce2e" d="M11 68Q60 76 63 26L59 13L69 10L73 23C108 61 54 109 10 77Z"/><path fill="#fff095" d="M11 68Q60 76 63 26Q74 76 11 76Z"/><path d="M11 70L10 76M60 13L68 11" stroke-width="6"/>',
    grapes:
      leaf +
      '<g fill="#a37bdf">' +
      [
        [47, 79],
        [34, 58],
        [61, 58],
        [22, 36],
        [74, 36],
        [48, 36],
      ]
        .map(
          ([x, y]) =>
            `<circle cx="${x}" cy="${y}" r="14"/><path d="M${x - 6} ${y - 4}l3-3" stroke="#e6c6ff"/>`,
        )
        .join("") +
      "</g>",
  };
  if (!Object.hasOwn(items, e.id)) return "";
  return `<svg role="img" aria-label="${e.ru}" class="produce" viewBox="0 0 96 96" fill="none" stroke="#221f40" stroke-width="3.6" stroke-linejoin="round" stroke-linecap="round">${items[e.id]}</svg>`;
}
