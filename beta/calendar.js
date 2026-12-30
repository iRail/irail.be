const encoder = new TextEncoder();

// Use UTC, so calendar apps show the right moment in every timezone.
const utc = milliseconds => new Date(milliseconds).toISOString().replace(/[-:]|\.\d{3}/g, "");
// Backslashes, semicolons and commas have a special meaning in iCalendar text.
const text = value => String(value).replace(/[\\;,]/g, "\\$&").replace(/\r?\n/g, "\\n");

// iCalendar lines should hold at most 75 bytes. Longer lines continue after a space.
function fold(line) {
  let result = "", size = 0;
  for (const character of line) {
    const bytes = encoder.encode(character).length;
    if (size + bytes > 75) {
      result += "\r\n ";
      size = 1;
    }
    result += character;
    size += bytes;
  }
  return result;
}

export function createCalendar({ id, start, end, title, location, details, url }, now = Date.now()) {
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//iRail//iRail.be//EN",
    "BEGIN:VEVENT",
    // The same journey keeps its UID, so calendar apps can recognize a repeated download.
    `UID:${utc(start)}-${utc(end)}-${text(id)}@irail.be`,
    `DTSTAMP:${utc(now)}`,
    `DTSTART:${utc(start)}`,
    `DTEND:${utc(end)}`,
    `SUMMARY:${text(title)}`,
    `LOCATION:${text(location)}`,
    `DESCRIPTION:${text(details)}`,
    // A URL is not iCalendar text, so its characters are not escaped.
    `URL:${url}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].map(line => `${fold(line)}\r\n`).join("");
}
