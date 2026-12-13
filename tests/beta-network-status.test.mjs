import test from "node:test";
import assert from "node:assert/strict";
import { createNetworkWindow, scanNetworkWindow } from "../beta/network-window.js";

const from = Date.parse("2026-12-13T23:50:00Z") / 1000, to = from + 1800;
function connection({ trip = 1, date = 20261213, departure = from + 60, delay = 0, arrivalDelay = 0, flags = 0 } = {}) {
  return { epoch: from, dep: [departure - from + delay], depDelay: [delay], arrDelay: [arrivalDelay], flags: [flags], trip: [trip], serviceDate: [date], dS: [0] };
}

test("each service-day train is counted once, with cancellation taking priority over delay", () => {
  const window = createNetworkWindow(from, to);
  for (const [options, reported] of [
    [{ trip: 1 }, true], [{ trip: 1, delay: 120 }, true],
    [{ trip: 2, delay: 60 }, true], [{ trip: 2, flags: 1 }, true],
    [{ trip: 3 }, false], [{ trip: 3 }, false], [{ trip: 4 }, true],
  ]) window.visit("belgium", connection(options), 0, reported);
  assert.deepEqual(window.finish(), { from, to, total: 4, clear: 1, delayed: 1, canceled: 1, unknown: 1 });
});

test("scheduled times define the half-open window, including trains delayed beyond its end", () => {
  const window = createNetworkWindow(from, to);
  for (const options of [
    { trip: 1, departure: from - 60, delay: 120 }, // Expected in window, scheduled before it.
    { trip: 2, departure: from },
    { trip: 3, departure: to - 1, delay: 3600 },
    { trip: 4, departure: to },
  ]) window.visit("belgium", connection(options), 0, true);
  assert.deepEqual(window.finish(), { from, to, total: 2, clear: 1, delayed: 1, canceled: 0, unknown: 0 });
});

test("source and service day distinguish trip identities across midnight", () => {
  const window = createNetworkWindow(from, to);
  window.visit("belgium", connection(), 0, true);
  window.visit("belgium", connection({ date: 20261214 }), 0, true);
  window.visit("other", connection(), 0, false);
  assert.equal(window.finish().total, 3);
});

test("delays at the following arrival count, while skipped stops are not whole-train cancellations", () => {
  const window = createNetworkWindow(from, to);
  window.visit("belgium", connection({ arrivalDelay: 30 }), 0, true);
  window.visit("belgium", connection({ trip: 2, flags: 2 }), 0, true);
  assert.equal(window.finish().delayed, 1);
  assert.equal(window.finish().canceled, 0);
});

test("missing real-time data remains unknown, including timetable-only operation", () => {
  const window = createNetworkWindow(from, to);
  window.visit("belgium", connection(), 0, false);
  assert.deepEqual(window.finish(), { from, to, total: 1, clear: 0, delayed: 0, canceled: 0, unknown: 1 });
  assert.deepEqual(createNetworkWindow(from, to).finish(), { from, to, total: 0, clear: 0, delayed: 0, canceled: 0, unknown: 0 });
});

test("the scanner widens the effective-time scan and checks real-time coverage per trip", async () => {
  const calls = [];
  const batches = [connection({ trip: 1, departure: to - 60, delay: 3600 }), connection({ trip: 2, flags: 1 }), connection({ trip: 3 })];
  const result = await scanNetworkWindow({
    async scanConnections(source, start, end, visit) {
      calls.push([source.id, start, end]);
      for (const batch of batches) if (batch.epoch + batch.dep[0] >= start && batch.epoch + batch.dep[0] < end) visit(batch, 0);
    },
    realtimeStop(source, trip) { return trip === 3 ? null : { delay: 0 }; },
  }, [{ id: "belgium", realtimeMargin: 4200, manifest: {} }], from, to);
  assert.deepEqual(calls, [["belgium", from, to + 4200]]);
  assert.deepEqual(result, { from, to, total: 3, clear: 0, delayed: 1, canceled: 1, unknown: 1 });
});

test("a window outside timetable coverage fails instead of showing an empty network", async () => {
  await assert.rejects(scanNetworkWindow({ scanConnections() { assert.fail("must not scan incomplete coverage"); } }, [
    { manifest: { coverageStart: new Date(from * 1000).toISOString(), coverageEnd: new Date((to - 1) * 1000).toISOString() } },
  ], from, to), /outsideCoverage/);
});
