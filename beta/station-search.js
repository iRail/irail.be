// Compare labels without case, accents or punctuation differences.
const searchText = value => String(value ?? "").normalize("NFD")
  .replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

export function matchingStationNames(station, names, query) {
  const text = searchText(query);
  if (!text || searchText(station.name).includes(text)) return "";
  const seen = new Set([searchText(station.name)]);
  return [station.standardName, ...names].filter(name => {
    const normalized = searchText(name);
    if (!normalized.includes(text) || seen.has(normalized)) return false;
    seen.add(normalized);
    return true;
  }).join(" · ");
}

export function createStationSearch(planner, languages) {
  let directory;
  const namesByStation = () => directory ??= Promise.all(languages.map(language => planner.stations({ language })))
    .then(lists => {
      const names = new Map();
      for (const station of lists.flat()) {
        if (!names.has(station.id)) names.set(station.id, []);
        names.get(station.id).push(station.name);
      }
      return names;
    }).catch(() => {
      // Extra labels are optional; allow another attempt on the next search.
      directory = null;
      return new Map();
    });
  return async (query, language) => {
    const [stations, names] = await Promise.all([
      planner.stations({ query, language, limit: 8 }), namesByStation(),
    ]);
    return stations.map(station => ({
      ...station, matchedName: matchingStationNames(station, names.get(station.id) ?? [], query),
    }));
  };
}
