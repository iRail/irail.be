import test from "node:test";
import assert from "node:assert/strict";
import { createCalendar } from "../beta/calendar.js";

const journey = {
  id: "8892007-8813003", title: "Ghent → Brussels", location: "Ghent", details: "First train\nSecond train",
  url: "https://irail.be/beta/?view=route&date=2026-07-09&time=23%3A30",
  start: Date.parse("2026-07-09T21:30:00Z"), end: Date.parse("2026-07-09T22:05:00Z"),
};
const uid = calendar => /^UID:.*$/m.exec(calendar)[0];

test("calendar events use UTC, also for journeys past Belgian midnight", () => {
  const calendar = createCalendar(journey, Date.parse("2026-07-01T08:00:00Z"));
  assert.ok(calendar.includes("\r\nDTSTAMP:20260701T080000Z\r\n"));
  assert.ok(calendar.includes("\r\nDTSTART:20260709T213000Z\r\n"));
  assert.ok(calendar.includes("\r\nDTEND:20260709T220500Z\r\n"));
});

test("special characters and line breaks are escaped in calendar text", () => {
  const calendar = createCalendar({ ...journey, title: "A, B; C\\D" });
  assert.ok(calendar.includes("\r\nSUMMARY:A\\, B\\; C\\\\D\r\n"));
  assert.ok(calendar.includes("\r\nDESCRIPTION:First train\\nSecond train\r\n"));
});

test("calendar events link to the journey without escaping the URL", () => {
  const url = "https://irail.be/beta/?from=a,b;c";
  assert.ok(createCalendar({ ...journey, url }).includes(`\r\nURL:${url}\r\n`));
});

test("long calendar lines are folded at 75 bytes without losing text", () => {
  const details = "Liège → Brussels · ".repeat(20);
  const calendar = createCalendar({ ...journey, details });
  for (const line of calendar.split("\r\n")) assert.ok(Buffer.byteLength(line) <= 75);
  assert.ok(calendar.replaceAll("\r\n ", "").includes(`\r\nDESCRIPTION:${details}\r\n`));
});

test("downloading a journey again keeps its calendar identity, while a later journey gets its own", () => {
  const later = { ...journey, start: journey.start + 3600000, end: journey.end + 3600000 };
  assert.equal(uid(createCalendar(journey, 1000)), uid(createCalendar(journey, 2000)));
  assert.notEqual(uid(createCalendar(journey)), uid(createCalendar(later)));
});
