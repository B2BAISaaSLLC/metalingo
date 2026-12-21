// Rust handles dense indices in memory. Persist every cross-reference by content ID.
function translateProfile(input, catalog, legacy, save) {
  const data = structuredClone(input);
  const old = !save && data.format === "metalingo-1";
  if (!save && !old && data.format !== "metalingo-id")
    throw Error("Unknown profile format");
  const ids = catalog.items.map((e) => e.id);
  const positions = new Map(ids.map((id, i) => [id, i]));
  const item = (ref) => {
    if ((old || save) && (!Number.isSafeInteger(ref) || ref < 0))
      throw Error("Expected index");
    const key = old ? legacy.items[ref] : save ? ids[ref] : ref;
    if (!positions.has(key)) throw Error("Missing course item");
    return save ? key : positions.get(key);
  };
  const maybe = (ref) => (ref == null ? null : item(ref));
  if (data.session?.focus != null) {
    const focus = data.session.focus;
    const chapters = catalog.chapters.map((ch) => ids[ch.start]);
    const key = old ? legacy.chapters[focus] : save ? chapters[focus] : focus;
    // A changed topic boundary should not destroy an otherwise usable backup.
    const dest = chapters.indexOf(key);
    data.session.focus = dest < 0 ? null : save ? key : dest;
  }
  const p = data.progress;
  p.seen = (p.seen ?? []).map(item);
  if (new Set(p.seen).size !== p.seen.length) throw Error("Repeated entry");
  p.last = maybe(p.last);
  const mapped = {};
  for (const [name, state] of Object.entries(p.skills ?? {})) {
    const [key, mode, extra] = name.split(":");
    if (!mode || extra !== undefined) throw Error("Invalid memory key");
    const id = item(old || save ? Number(key) : key);
    const dest = id + ":" + mode;
    if (Object.hasOwn(mapped, dest)) throw Error("Repeated skill");
    mapped[dest] = { ...state, confused: maybe(state.confused) };
  }
  p.skills = mapped;
  data.history = data.history.map((e) => ({
    ...e,
    id: item(e.id),
    choice: maybe(e.choice),
  }));
  data.format = save ? "metalingo-id" : "metalingo-1";
  return data;
}
function savedProfile() {
  return translateProfile(profile, book, legacyCatalog, true);
}
