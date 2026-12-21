import { test } from "node:test";
import assert from "node:assert/strict";
import { parseTime, isoDateTime, formatTimes, upcomingEvents, todayInMichigan } from "../lib/events.mjs";

test("parseTime reads the ways people write times", () => {
  for (const [text, h, m] of [["8", 8, 0], ["8am", 8, 0], ["8:30 a.m.", 8, 30], ["12 pm", 12, 0], ["12:15 AM", 0, 15], ["18:30", 18, 30]]) {
    assert.deepEqual(parseTime(text), { h, m }, text);
  }
  for (const text of ["", "noon", "13 pm", "25:00", "8:75"]) assert.equal(parseTime(text), null, text);
});

test("isoDateTime uses Michigan's offset for the date, including daylight saving time", () => {
  assert.equal(isoDateTime("2027-01-11", { h: 18, m: 30 }), "2027-01-11T18:30:00-05:00");
  assert.equal(isoDateTime("2027-07-15", { h: 9, m: 0 }), "2027-07-15T09:00:00-04:00");
  assert.equal(isoDateTime("2027-07-15", null), "2027-07-15");
});

test("formatTimes shares am/pm when both times fall on the same side of noon", () => {
  assert.equal(formatTimes({ h: 8, m: 0 }, { h: 11, m: 0 }), "8:00–11:00 am");
  assert.equal(formatTimes({ h: 11, m: 30 }, { h: 13, m: 0 }), "11:30 am–1:00 pm");
  assert.equal(formatTimes({ h: 18, m: 30 }, null), "6:30 pm");
  assert.equal(formatTimes(null, null), "");
});

test("upcomingEvents keeps today and later, sorts them, and skips bad dates with a warning", () => {
  const warnings = [];
  const events = upcomingEvents(
    [
      { title: "Later", date: "2027-03-13", start: "8 am", end: "11 am" },
      { title: "Past", date: "2027-01-01" },
      { title: "Today", date: "2027-01-10" },
      { title: "Still running", date: "2027-01-08", end_date: "2027-01-10" },
      { title: "Typo", date: "March 3" },
    ],
    "2027-01-10",
    (w) => warnings.push(w),
  );
  assert.deepEqual(events.map((e) => e.title), ["Still running", "Today", "Later"]);
  assert.equal(events[2].when, "Saturday, March 13, 2027 · 8:00–11:00 am");
  assert.equal(events[2].endIso, "2027-03-13T11:00:00-05:00");
  assert.equal(events[0].endIso, "2027-01-10");
  assert.equal(warnings.length, 1);
});

test("an end time without a start time doesn't mix a date with a date-time", () => {
  const [e] = upcomingEvents([{ title: "x", date: "2027-03-13", end: "11 am" }], "2027-01-01", () => {});
  assert.equal(e.startIso, "2027-03-13");
  assert.equal(e.endIso, undefined);
});

test("todayInMichigan is the Michigan date, not the UTC date", () => {
  assert.equal(todayInMichigan(new Date("2027-01-11T03:00:00Z")), "2027-01-10");
});
