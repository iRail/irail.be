import test from "node:test";
import assert from "node:assert/strict";
import { createStationSearch, matchingStationNames } from "../beta/station-search.js";

const ghent = { id: "gent", name: "Ghent-Sint-Pieters", standardName: "Gent-Sint-Pieters" };

test("station suggestions explain matches in another language", () => {
  assert.equal(matchingStationNames(ghent, ["Gand-Saint-Pierre"], "Gent"), "Gent-Sint-Pieters");
  assert.equal(matchingStationNames(ghent, ["Gand-Saint-Pierre"], "Gand"), "Gand-Saint-Pierre");
  assert.equal(matchingStationNames(ghent, ["Gent-Sint-Pieters", "Gand-Saint-Pierre"], "ghent"), "");
  assert.equal(matchingStationNames({ name: "Gent-Sint-Pieters" }, [ghent.name], "Ghent"), ghent.name);
});

test("fuzzy results only show an alternate label when the query is a substring", () => {
  const names = ["Gent-Sint-Pieters", "Gand-Saint-Pierre"];
  for (const typo of ["Gnet", "Gnad", "Ghnt"]) {
    assert.equal(matchingStationNames(ghent, names, typo), "");
  }
  assert.equal(matchingStationNames(ghent, names, "gent-sint"), "Gent-Sint-Pieters");
});

test("matching labels handle accents, punctuation and duplicates without unrelated names", () => {
  const liege = { name: "Luik-Guillemins", standardName: "Liège-Guillemins" };
  assert.equal(matchingStationNames(liege, ["Liège-Guillemins", "Lüttich-Guillemins"], "LIEGE guil"), "Liège-Guillemins");
  assert.equal(matchingStationNames(liege, ["Lüttich-Guillemins"], "luttich"), "Lüttich-Guillemins");
  assert.equal(matchingStationNames(liege, ["Lüttich-Guillemins"], "unrelated"), "");
  assert.equal(matchingStationNames(liege, [], ""), "");
});

test("search preserves planner results and caches translations across pickers and language changes", async () => {
  const calls = [];
  const labels = { en: ghent.name, nl: ghent.standardName, fr: "Gand-Saint-Pierre", de: ghent.standardName };
  const search = createStationSearch({ stations: async payload => {
    calls.push(payload);
    return [{ ...ghent, name: labels[payload.language] }];
  } }, Object.keys(labels));
  const [dutch, french] = await Promise.all([search("Gent", "en"), search("Gand", "en")]);
  assert.deepEqual(dutch, [{ ...ghent, matchedName: "Gent-Sint-Pieters" }]);
  assert.equal(french[0].matchedName, "Gand-Saint-Pierre");
  const english = await search("Ghent", "nl");
  assert.equal(english[0].name, "Gent-Sint-Pieters");
  assert.equal(english[0].matchedName, ghent.name);
  assert.equal(calls.filter(call => !call.query).length, 4);
  assert.deepEqual(calls.filter(call => call.query), [
    { query: "Gent", language: "en", limit: 8 },
    { query: "Gand", language: "en", limit: 8 },
    { query: "Ghent", language: "nl", limit: 8 },
  ]);
});

test("a failed translation lookup keeps suggestions usable and retries later", async () => {
  let attempts = 0;
  const search = createStationSearch({ stations: async ({ query }) => {
    if (query) return [ghent];
    if (++attempts === 1) throw new Error("Unavailable");
    return [{ ...ghent, name: "Gand-Saint-Pierre" }];
  } }, ["fr"]);
  assert.equal((await search("Gand", "en"))[0].matchedName, "");
  assert.equal((await search("Gand", "en"))[0].matchedName, "Gand-Saint-Pierre");
});
