// Turns the events editors enter in Pages CMS into what the page and the structured data need.
// Times are Michigan local time; editors type them as they would say them ("8 am", "6:30 pm", "18:30").

export const TIME_ZONE = "America/Detroit";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

// "8", "8am", "8:30 a.m.", "08:30", "18:30" -> { h, m }; anything else -> null.
export function parseTime(text) {
  const m = /^(\d{1,2})(?::(\d{2}))?\s*(?:([ap])\.?\s*m\.?)?$/i.exec(String(text ?? "").trim());
  if (!m) return null;
  let h = Number(m[1]);
  const min = Number(m[2] ?? 0);
  const meridiem = m[3]?.toLowerCase();
  if (meridiem) {
    if (h < 1 || h > 12) return null;
    h = (h % 12) + (meridiem === "p" ? 12 : 0);
  }
  return h < 24 && min < 60 ? { h, m: min } : null;
}

// Today's date in Michigan, as YYYY-MM-DD.
export const todayInMichigan = (now = new Date()) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);

// UTC offset in Michigan on that date and time, e.g. "-05:00" in winter, "-04:00" in summer.
function michiganOffset(date, { h, m }) {
  const [y, mo, d] = date.split("-").map(Number);
  const name = new Intl.DateTimeFormat("en-US", { timeZone: TIME_ZONE, timeZoneName: "longOffset" })
    .formatToParts(new Date(Date.UTC(y, mo - 1, d, h + 5, m)))
    .find((p) => p.type === "timeZoneName").value; // "GMT-05:00"
  return name === "GMT" ? "+00:00" : name.slice(3);
}

const pad = (n) => String(n).padStart(2, "0");

// ISO 8601 with offset when there is a time, else the bare date.
export const isoDateTime = (date, time) =>
  time ? `${date}T${pad(time.h)}:${pad(time.m)}:00${michiganOffset(date, time)}` : date;

const clock = ({ h, m }) => `${h % 12 || 12}:${pad(m)}`;
const meridiem = ({ h }) => (h < 12 ? "am" : "pm");

// "8:00–11:00 am", "11:30 am–1:00 pm", "6:30 pm", or "".
export function formatTimes(start, end) {
  if (!start) return "";
  if (!end) return `${clock(start)} ${meridiem(start)}`;
  return meridiem(start) === meridiem(end)
    ? `${clock(start)}–${clock(end)} ${meridiem(end)}`
    : `${clock(start)} ${meridiem(start)}–${clock(end)} ${meridiem(end)}`;
}

const asDate = (date) => {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d, 12));
};
const fmt = (options) => new Intl.DateTimeFormat("en-US", { timeZone: "UTC", ...options });

// "Saturday, March 13, 2027"
export const formatDate = (date) =>
  fmt({ weekday: "long", month: "long", day: "numeric", year: "numeric" }).format(asDate(date));

// One day as formatDate; several as "July 15 – 17, 2027", "June 30 – July 2, 2027" or "Dec 31, 2027 – Jan 2, 2028".
export function formatDateRange(start, end) {
  if (!end || end === start) return formatDate(start);
  const range = (options) => fmt(options).formatRange(asDate(start), asDate(end));
  return start.slice(0, 4) === end.slice(0, 4)
    ? range({ month: "long", day: "numeric", year: "numeric" })
    : range({ month: "short", day: "numeric", year: "numeric" });
}

// Events still to come (or still running) on `today`, soonest first, each ready for the template and the JSON-LD.
// Entries without a valid date are skipped with a warning, so one typo never breaks the build.
export function upcomingEvents(events = [], today = todayInMichigan(), warn = console.warn) {
  return events
    .filter((e) => {
      const ok = DATE_RE.test(e?.date ?? "") && (!e.end_date || DATE_RE.test(e.end_date));
      if (!ok) warn(`Skipping event "${e?.title ?? "(untitled)"}": dates must look like 2027-03-13.`);
      return ok;
    })
    .filter((e) => (e.end_date || e.date) >= today)
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((e) => {
      const start = parseTime(e.start);
      const end = parseTime(e.end);
      if (e.start && !start) warn(`Event "${e.title}": couldn't read start time "${e.start}"; showing the date only.`);
      if (e.end && !end) warn(`Event "${e.title}": couldn't read end time "${e.end}".`);
      const endDate = e.end_date || e.date;
      const days = formatDateRange(e.date, e.end_date);
      const times = formatTimes(start, end);
      return {
        ...e,
        when: times ? `${days} · ${times}` : days,
        startIso: isoDateTime(e.date, start),
        // An end time without a start time would mix a date with a date-time; keep only the end date then.
        endIso: start && end ? isoDateTime(endDate, end) : e.end_date || undefined,
      };
    });
}
