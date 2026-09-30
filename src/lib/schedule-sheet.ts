// A batch's class plan kept in a Google Sheet: one row per class with Date, Time, Topic and
// Meet link (IST). Pure parsing, so it can be tested without the network.
//
// Sheets made for parents carry more than classes: a block of details above the table, and
// assignment and test rows mixed in. So the header row is looked for rather than assumed to be
// row 1, "Task Description" counts as the topic, and when there is a "Task Type" column only its
// "Class", "Revision" and test rows are scheduled.

const IST_MS = 330 * 60 * 1000;

/** The CSV export URL of a "Anyone with the link can view" Google Sheet, or null if it isn't one. */
export function sheetCsvUrl(link: string): string | null {
  const m = link.trim().match(/^https:\/\/docs\.google\.com\/spreadsheets\/d\/([A-Za-z0-9_-]{20,})/);
  if (!m) return null;
  const gid = link.match(/[#?&]gid=(\d+)/)?.[1];
  return `https://docs.google.com/spreadsheets/d/${m[1]}/export?format=csv${gid ? `&gid=${gid}` : ''}`;
}

// Minimal CSV (RFC 4180): quoted fields may hold commas, newlines and "" for a quote.
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(field); field = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(field); rows.push(row); row = []; field = '';
    } else field += ch;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  return rows;
}

function parseDate(s: string): [number, number, number] | null {
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (m) return [+m[1]!, +m[2]!, +m[3]!];
  m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/); // DD/MM/YYYY, as written in India
  if (m) return [+m[3]!, +m[2]!, +m[1]!];
  return null;
}

function parseTime(s: string): [number, number] | null {
  // "7:00 PM - 8:00 PM" is a class slot: it starts at the first time.
  const start = s.split(/\s*(?:[-–—]|\bto\b)\s*/i)[0] ?? '';
  const m = start.trim().toLowerCase().match(/^(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)?$/);
  if (!m) return null;
  let h = +m[1]!;
  const min = m[2] ? +m[2] : 0;
  if (m[3]) {
    if (h < 1 || h > 12) return null;
    if (m[3] === 'pm' && h !== 12) h += 12;
    if (m[3] === 'am' && h === 12) h = 0;
  } else if (!m[2]) return null; // a bare "5" is ambiguous
  if (h > 23 || min > 59) return null;
  return [h, min];
}

export type SheetClass = { scheduledAt: Date; topic: string; meetLink: string | null };
export type SheetError = { row: number; message: string };

/** Classes from the sheet's CSV. The header row names the columns (Date, Time, Topic, Meet link). */
export function parseSchedule(csv: string): { classes: SheetClass[]; errors: SheetError[] } {
  const all = parseCsv(csv);
  const named = (cells: string[], name: string) => cells.findIndex((h) => h.trim().toLowerCase().startsWith(name));
  const at = all.findIndex((cells) => named(cells, 'date') >= 0 && named(cells, 'time') >= 0);
  if (at < 0) {
    return { classes: [], errors: [{ row: 1, message: 'No header row with "Date" and "Time" columns (and "Topic").' }] };
  }
  const header = all[at]!;
  const rows = all.slice(at + 1);
  const col = (name: string) => named(header, name);
  const firstOf = (...names: string[]) => names.map(col).find((i) => i >= 0) ?? -1;
  const [iDate, iTime] = [col('date'), col('time')];
  const iTopic = firstOf('topic', 'task description', 'description');
  const iLink = firstOf('meet', 'link');
  const iType = firstOf('task type', 'type');

  const classes: SheetClass[] = [];
  const errors: SheetError[] = [];
  rows.forEach((cells, i) => {
    const row = at + i + 2; // as the sheet numbers it
    const cell = (i: number) => (i >= 0 ? cells[i]?.trim() ?? '' : '');
    const [date, time, topic, link] = [cell(iDate), cell(iTime), cell(iTopic), cell(iLink)];
    if (!date && !time && !topic && !link) return; // blank row
    // Classes, revision sessions and tests happen at a set time, so they are scheduled (and
    // reminded) the same way; assignments are not. A test is labelled so nobody mistakes it for a class.
    const type = iType >= 0 ? cell(iType).toLowerCase() : 'class';
    const isTest = /\b(test|exam)\b/.test(type);
    if (!isTest && !['class', 'revision'].includes(type)) return;
    const d = parseDate(date);
    const t = parseTime(time);
    if (!d) return errors.push({ row, message: `"${date}" is not a date (use DD/MM/YYYY)` });
    if (!t) return errors.push({ row, message: `"${time}" is not a time (use 17:30 or 5:30 PM)` });
    const when = Date.UTC(d[0], d[1] - 1, d[2], t[0], t[1]) - IST_MS;
    const check = new Date(when + IST_MS);
    if (check.getUTCDate() !== d[2] || check.getUTCMonth() !== d[1] - 1) {
      return errors.push({ row, message: `"${date}" is not a real date` });
    }
    // https only: the link becomes an href on the site.
    if (link && !/^https:\/\/\S+$/.test(link)) return errors.push({ row, message: `"${link}" is not a https:// link` });
    classes.push({ scheduledAt: new Date(when), topic: isTest ? `Test: ${topic || cell(iType)}` : topic, meetLink: link || null });
  });
  return { classes, errors };
}
