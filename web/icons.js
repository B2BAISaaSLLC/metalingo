const shapes = {
  home: "M3 10 12 3 21 10V21H15V14H9V21H3Z",
  book: "M12 6Q7 3 2 5V20Q7 18 12 21Q17 18 22 20V5Q17 3 12 6V21",
  practice: "M19 11a7 7 0 1 0-7 8M12 5V2M9 2h6m-3 10 3-3m0 9 2 2 5-6",
  person: "M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21a8 7 0 0 1 16 0",
  back: "M19 12H5m7-7-7 7 7 7",
  arrow: "M4 12h16m-7-7 7 7-7 7",
  right: "m9 6 6 6-6 6",
  close: "M6 6l12 12M6 18 18 6",
  ok: "m4 13 5 5L20 6",
  lock: "M6 11h12v10H6zm2 0V7a4 4 0 0 1 8 0v4m-4 4v2",
  speaker: "M3 9h4l5-5v16l-5-5H3zm13-1q4 4 0 8m3-11q7 7 0 14",
  target: "M21 12a9 9 0 1 1-9-9m4 9a4 4 0 1 1-4-4m0 4 9-9m-4 0v4h4",
  fire: "M12 2C14 9 4 8 5 16a7 7 0 0 0 14-1q0-3-2-5 0 3-2 3Q18 7 12 2Z",
  star: "m12 2 3 6 7 2-5 5 1 7-6-4-6 4 1-7-5-5 7-2Z",
  edit: "M4 16 17 3l4 4L8 20l-5 1ZM14 6l4 4",
  light: "M9 17c0-3-4-4-4-8a7 7 0 0 1 14 0c0 4-4 5-4 8ZM10 21h4",
  wave: "M3 10v4m4-8v12m5-15v18m5-14v10m4-7v4",
  replay: "M3 10a9 9 0 1 1 2 8M3 4v6h6",
  pause: "M8 5v14M16 5v14",
  play: "M7 4v16l12-8Z",
};
function icon(name, size = 22) {
  return (
    '<svg class="ico ' +
    name +
    '" width="' +
    size +
    '" height="' +
    size +
    '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' +
    shapes[name] +
    '"/></svg>'
  );
}
