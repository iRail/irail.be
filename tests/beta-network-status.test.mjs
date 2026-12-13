import test from "node:test";
import assert from "node:assert/strict";
import { networkSnapshot } from "../beta/network-status.js";

const feed = { supported: true, timestamp: 1797166800, updates: 120, matched: 100, unmatched: 20, delayed: 25, canceled: 5 };

test("the network chart partitions matched trips, excluding unmatched updates", () => {
  assert.deepEqual(networkSnapshot(feed), { total: 100, clear: 70, delayed: 25, canceled: 5 });
});

test("zero matched trips is an empty snapshot rather than an on-time network", () => {
  assert.deepEqual(networkSnapshot({ ...feed, matched: 0, delayed: 0, canceled: 0 }), { total: 0, clear: 0, delayed: 0, canceled: 0 });
});

test("missing or unsupported feeds do not produce fabricated zero counts", () => {
  for (const value of [null, {}, { ...feed, supported: false }, { ...feed, timestamp: undefined }, { ...feed, delayed: undefined }]) {
    assert.equal(networkSnapshot(value), null);
  }
});

test("inconsistent counters do not produce misleading chart segments", () => {
  for (const values of [{ delayed: -1 }, { canceled: 0.5 }, { matched: 20 }, { delayed: NaN }]) {
    assert.equal(networkSnapshot({ ...feed, ...values }), null);
  }
});
