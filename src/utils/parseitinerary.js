import { isCode, isCodeLabel, removePrivate } from "./privatedetails.js";

// Turns the text of an itinerary into the fields of the trip form. Everything
// is rule-based and runs in the browser: no AI service and nothing uploaded.
//
// Input: lines in reading order, as made by readpdf.js:
//   { page, x, right, size, gap, cells: [{ x, right, text }] }
// `gap` is the distance down from the line before it (Infinity on a new page).
// For plain text, use linesFromText().

export const MAX_IMPORT_DAYS = 60; // same as MAX_DAYS in backend/utils/days.js
const MAX_FIELD_LENGTH = 5000; // same as MAX_TEXT_LENGTH there
const FIELDS = ["activities", "restaurants", "transit", "hotel", "other"];

/* ── Days and dates ─────────────────────────────────────────── */

const NUMBER_WORDS = [
  "zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten",
  "eleven", "twelve", "thirteen", "fourteen",
];
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const MONTH =
  "(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\b\\.?";
const WEEKDAY =
  "(?:mon(?:day)?|tue(?:s(?:day)?)?|wed(?:nesday)?|thu(?:r(?:s(?:day)?)?)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?)\\b\\.?";
const YEAR = "(?:,?\\s*(?:20)\\d{2}\\b)";
const DATE = [
  `(?<m1>${MONTH})\\s*(?<d1>\\d{1,2})(?:st|nd|rd|th)?\\b${YEAR}?`,
  `(?<d2>\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?(?<m2>${MONTH})${YEAR}?`,
  `20\\d{2}-(?<m3>\\d{2})-(?<d3>\\d{2})\\b`,
  `(?<n1>\\d{1,2})[/.](?<n2>\\d{1,2})(?:[/.](?<y>\\d{4}|\\d{2}))?(?![\\d/])`,
].join("|");

const SEPARATOR = "\\s*[:.,|–—-]*\\s*";
const DAY_HEADING = new RegExp(
  `^(?:day|days)\\s*#?\\s*(?<from>\\d{1,2}|${NUMBER_WORDS.join("|")})\\b(?:\\s*(?:-|–|—|&|and|to)\\s*(?:day\\s*)?(?<to>\\d{1,2})\\b(?!\\s*[:.]\\d|\\s*(?:am|pm)\\b))?(?!\\s*(?:pass|ticket|trip|tour)s?\\b)(?<rest>.*)$`,
  "i"
);
const DATE_START = new RegExp(`^(?:(?<weekday>${WEEKDAY})${SEPARATOR})?(?:${DATE})`, "i");
const WEEKDAY_START = new RegExp(`^(?<weekday>${WEEKDAY})(?=\\s*(?:$|[:–—-]))`, "i");
const RANGE_AFTER = new RegExp(
  `^\\s*(?:-|–|—|to|until|through)\\s*(?:${WEEKDAY}\\s*,?\\s*)?(?:${MONTH}|\\d{1,2}(?!\\s*:|\\d|\\s*(?:am|pm)\\b)|20\\d{2}-)`,
  "i"
);

function toNumber(value) {
  const word = NUMBER_WORDS.indexOf(value.toLowerCase());
  return word >= 0 ? word : Number(value);
}

// "Day 3: Kyoto" → { from: 3, to: 3, rest: "Kyoto" }
function readDayHeading(text) {
  const match = DAY_HEADING.exec(text);
  if (!match) return null;
  const from = toNumber(match.groups.from);
  const to = match.groups.to ? Number(match.groups.to) : from;
  return {
    from,
    to: to > from && to - from < 30 ? to : from,
    rest: match.groups.rest.replace(/^[\s:.,|–—-]+/, "").trim(),
  };
}

// "Mon, May 4 – Tokyo" → { key: "5/4", rest: "Tokyo" }. Ranges are not days.
function readDate(text, { loose = false } = {}) {
  const match = DATE_START.exec(text);

  if (match) {
    const g = match.groups;
    const after = text.slice(match[0].length);
    if (RANGE_AFTER.test(after)) return null;

    let key;
    if (g.n1) {
      // "1/2 day tour" and "10.30" aren't dates.
      if (!loose && !g.y && !g.weekday) return null;
      if (Number(g.n1) > 31 || Number(g.n2) > 31) return null;
      key = `${Number(g.n1)}/${Number(g.n2)}`;
    } else if (g.m3) {
      key = `${Number(g.m3)}/${Number(g.d3)}`;
    } else {
      const month = MONTHS.indexOf((g.m1 || g.m2).slice(0, 3).toLowerCase()) + 1;
      key = `${month}/${Number(g.d1 || g.d2)}`;
    }
    // "May 4 is a holiday" is a sentence, not a heading.
    if (!loose && /^\s+[a-z]/.test(after) && !/^\s+(?:at|in)\b/.test(after)) return null;
    return { key, rest: after.replace(/^[\s:.,|)–—-]+/, "").trim() };
  }

  const weekday = WEEKDAY_START.exec(text);
  if (!weekday) return null;
  const rest = text.slice(weekday[0].length);
  if (new RegExp(`^\\s*[–—-]\\s*${WEEKDAY}`, "i").test(rest)) return null;
  return {
    key: weekday.groups.weekday.slice(0, 3).toLowerCase(),
    rest: rest.replace(/^[\s:.,–—-]+/, "").trim(),
  };
}

// The date in "Day 1 (Mon, May 4): Tokyo" adds nothing to the plan.
function dropLeadingDate(text) {
  const inner = text.replace(/^\(/, "");
  const date = readDate(inner, { loose: true });
  return date ? date.rest.replace(/^\)?[\s:.,|–—-]*/, "") : text;
}

/* ── Which field a line belongs in ──────────────────────────── */

const LABELS = [
  ["restaurants", "restaurants?|food(?: (?:and|&) drinks?)?|meals?|dining|eats?|where to eat|breakfast|brunch|lunch|dinner|supper|snacks?|drinks?"],
  ["transit", "transit(?: info)?|transport(?:ation)?|getting (?:there|around)|travel|flights?|trains?|bus(?:es)?|transfers?|ferry|car rental|logistics"],
  ["hotel", "hotels?|hotel ?/ ?accommodations?|accommodations?|lodging|stay(?:ing)?|where to stay|overnight|sleep|check[- ]?in|check[- ]?out|airbnb|hostel"],
  ["activities", "activit(?:y|ies)|things to do|sightseeing|sights|to do|plans?|schedule|itinerary|highlights|attractions|see|do|morning|afternoon|evening|night|midday|noon|late night"],
  ["other", "(?:other |extra |travel )?notes?|tips?|reminders?|other|misc(?:ellaneous)?|good to know|important|budget|cost|costs"],
].map(([field, words]) => [field, new RegExp(`^(${words})$`, "i")]);
const LABEL_PREFIX = /^([A-Za-z][A-Za-z &/-]{1,28}?)\s*(?::|\s[–—-]\s)\s*(.*)$/;
const PART_OF_DAY = /^(?:early |late )?(?:morning|afternoon|evening|night|midday|noon)$/i;
// Labels whose word is worth keeping in the text: "Dinner: Ichiran".
const KEEP_LABEL = /^(?:breakfast|brunch|lunch|dinner|supper|snacks?|drinks?|flights?|trains?|bus(?:es)?|ferry|transfers?|check[- ]?in|check[- ]?out|budget|costs?|tips?|reminders?|important)$/i;

const KEYWORDS = [
  ["restaurants", /\b(?:breakfast|brunch|lunch|dinner|supper|restaurants?|cafes?|cafés?|coffee|bakery|eat(?: at)?|dine|dining|dessert|gelato|ice cream|snacks?|tapas|bistro|trattoria|izakaya|ramen|sushi|pizzeria|street food|food (?:hall|stalls?|court)|drinks at)(?![\wé])/i],
  ["transit", /\b(?:flights?|fly|flying|depart(?:s|ure)?|arriv(?:e|es|al|ing)|airport|airlines?|layover|trains?|shinkansen|eurostar|bus|buses|coach|taxi|cab|uber|lyft|metro|subway|tram|ferry|transfers?|drive|driving|rental car|car rental|pick up (?:the )?car|(?:suica|rail|jr|metro) (?:pass|card)|board(?:ing)?|terminal)\b/i],
  ["hotel", /\b(?:hotels?|hostels?|airbnb|vrbo|resort|ryokan|riad|guest ?house|motel|b&b|lodge|check(?:ing)?[- ]?(?:in|out)(?! (?:at|for|to) (?:the )?airport)|overnight|stay(?:ing)? (?:at|in|with)|accommodations?|lodging)\b/i],
];
const ACTIVITY_START =
  /^(?:visit|explore|tour|see|hike|walk|stroll|wander|shop|swim|snorkel|relax|climb|museum|sightsee|sightseeing|guided|free time|discover|watch|bike|cycle|kayak|photo|day trip|bus tour|boat tour|food tour|walking tour)\b/i;
const NOTE_START = /^(?:notes?|tips?|remember|reminder|bring|pack|don't forget|important|nb)\b/i;
const TIME =
  /^(?:(?:~|approx\.?|around|by|from|at)\s*)?\d{1,2}(?:[:.]\d{2})?\s*(?:am|pm|a\.m\.|p\.m\.|h|hrs)?(?:\s*(?:-|–|—|to)\s*\d{1,2}(?:[:.]\d{2})?\s*(?:am|pm|a\.m\.|p\.m\.|h|hrs)?)?(?=$|[\s:–—-])/i;
const BULLET = /^(?:[•●○◦▪▫■□‣⁃∙·*➢►▶✓✔☐❖]|[-–—](?=\s)|o(?=\s+[A-Z])|\d{1,2}[.)](?=\s))\s*/;

// Matches real times only, so "5 Days in Paris" doesn't count.
function readTime(text) {
  const match = TIME.exec(text);
  return match && /[:.]\d{2}|am\b|pm\b|a\.m|p\.m|\dh/i.test(match[0]) ? match[0] : "";
}

function labelField(text) {
  const word = text.trim();
  if (PART_OF_DAY.test(word)) return "activities";
  const match = LABELS.find(([, pattern]) => pattern.test(word));
  return match ? match[0] : null;
}

function classify(text) {
  const bare = text
    .slice(readTime(text).length)
    .replace(/^[\s:–—-]+/, "")
    .replace(/^(?:after|before|following) (?:breakfast|brunch|lunch|dinner|check[- ]?(?:in|out))\b,?\s*/i, "");
  if (NOTE_START.test(bare)) return "other";
  if (ACTIVITY_START.test(bare)) return "activities";
  if (/^hotel breakfast\b/i.test(bare)) return "restaurants";

  // The word that comes first wins: "Train to Kyoto, check in at the hotel" is
  // about getting there, "Breakfast at the hotel" is about food.
  let best = { field: "activities", at: Infinity };
  KEYWORDS.forEach(([field, pattern]) => {
    const at = bare.search(pattern);
    if (at >= 0 && at < best.at) best = { field, at };
  });
  return best.field;
}

function splitSentences(text) {
  return text
    .split(/(?<=[a-z0-9)’'"]{2}[.!?])\s+(?=[A-Z])/)
    .reduce((parts, part) => {
      const last = parts[parts.length - 1];
      if (last && /\b(?:st|mt|dr|mr|mrs|ms|no|approx|ave|blvd|rd|ft|jr|sr|vs|hrs?|mins?)\.$/i.test(last)) {
        parts[parts.length - 1] = `${last} ${part}`;
      } else {
        parts.push(part);
      }
      return parts;
    }, []);
}

/* ── Text outside the days ──────────────────────────────────── */

const AFTER_DAYS =
  /^(?:(?:estimated |trip |total )?(?:budget|costs?|expenses)(?: (?:breakdown|summary|estimate))?|packing(?: list)?|what to (?:pack|bring)|(?:useful |emergency |important )?contacts?|emergency (?:numbers|information|info)|(?:important |booking |general |practical |useful )(?:info(?:rmation)?|notes|details|tips)|(?:travel|general) tips|inclusions?|exclusions?|what'?s (?:not )?included|(?:price|package) (?:includes|excludes)|terms(?: (?:and|&) conditions)?|cancell?ation policy|documents?|appendix|reservations?|bookings?|useful (?:links|phrases))\s*:?$/i;
const PAGE_NUMBER = /^(?:page\s*)?\d{1,3}(?:\s*(?:\/|of)\s*\d{1,3})?$|^[-–]\s*\d{1,3}\s*[-–]$/i;
const TOTAL_COST =
  /\b(?:(?:grand |estimated |approx(?:imate)?\.? |trip )*total(?: (?:estimated|trip|approx(?:imate)?\.?))*(?: (?:cost|budget|price|spend|expenses))?|(?:estimated|trip|overall) (?:cost|budget|price)|budget|(?:total )?cost)\b(?: per person| pp| \(.{1,30}?\))?\s*(?::|=|is|–|-|~|of)?\s*(?:about |around |approx\.? |~)?(?<before>US\$|USD|[A-Z]{0,3}\$|[€£¥₹]|EUR|GBP|JPY|INR|CAD|AUD)?\s*(?<amount>\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?)(?!\s*(?:days?|nights?|people|%|km|miles|hours?))\s*(?<after>USD|dollars|EUR|euros?|GBP|pounds|JPY|yen|INR|CAD|AUD|€|£|¥)?/i;

function readCost(texts) {
  const found = texts
    .map((text) => {
      const match = TOTAL_COST.exec(text);
      if (!match) return null;
      const { before = "", after = "", amount } = match.groups;
      const currency = before || after;
      return {
        amount: Number(amount.replace(/,/g, "")),
        dollars: !currency || /^(?:US\$|USD|\$|dollars)$/i.test(currency),
        currency,
        text,
        total: /total/i.test(match[0]),
      };
    })
    .filter((cost) => cost && cost.amount > 0 && (cost.currency || cost.total));
  // A grand total comes last, after any subtotals.
  return found.filter((cost) => cost.total).pop() || found[0] || null;
}

const PLACE = "[A-ZÀ-Þ][\\p{L}'’.-]*(?:(?:,? (?:and|&) |, | )(?:(?:de|da|do|la|le|el|del|of|the) )?[A-ZÀ-Þ][\\p{L}'’.-]*)*";
const NOT_A_PLACE =
  /\b(?:my|our|your|the|a|an|final|draft|travel|trip|vacation|holiday|honeymoon|family|adventure|getaway|itinerary|plan|guide|tour|summer|spring|winter|autumn|fall|weekend|birthday|jan(?:uary)?|feb(?:ruary)?|march|april|may|june|july|august|september|october|november|december|days?|nights?|weeks?|week-?long|road|20\d{2}|\d+)\b/gi;

// "ANCIENT ROME" → "Ancient Rome". Short words like "UK" are left alone.
function calmCapitals(text) {
  if (text !== text.toUpperCase() || !/\p{L}{5}/u.test(text)) return text;
  return text
    .toLowerCase()
    .replace(/(^|[\s(/-])\p{L}/gu, (letter) => letter.toUpperCase())
    .replace(/(?<=\s)(?:And|In|To|The|Of|At|On|For|A)\b/g, (word) => word.toLowerCase());
}

// "5 Days in Paris, France" → "Paris, France"; "Japan Itinerary 2026" → "Japan"
function destinationFromTitle(text) {
  const match = new RegExp(`\\b(?:in|to|around|through|across|[Ii]n|To|Around|Through)\\s+(?:the\\s+)?(?<place>${PLACE})`, "u").exec(text);
  const from = match ? match.groups.place : /\b(?:trip|itinerary|days?|vacation|holiday|tour|getaway|guide|honeymoon|adventure|weekend|20\d{2})\b/i.test(text) ? text : "";
  const place = from
    .split(/\s*[:|(–—]\s*|\s-\s/)
    .map((part) => part.replace(NOT_A_PLACE, " ").replace(/\s+/g, " ").replace(/^[\s,'’&-]+|[\s,'’&-]+$/g, ""))
    .find((part) => part.length > 2);
  return place && place.length <= 60 ? place : "";
}

/* ── Tables with a column per field ─────────────────────────── */

const COLUMNS = [
  ["day", /^(?:day|date|day ?\/ ?date|days|day ?#|date ?\/ ?day)$/i],
  ["time", /^times?$/i],
];

function readColumn(text) {
  const word = text.trim().replace(/:$/, "");
  const special = COLUMNS.find(([, pattern]) => pattern.test(word));
  if (special) return { type: special[0], name: word };
  const field = labelField(word);
  if (field) return { type: field, name: word };
  if (/^(?:activity ?\/ ?.*|what|event|description|details|location|place|city|where|route)$/i.test(word)) {
    return { type: "activities", name: word };
  }
  if (isCodeLabel(word) || /^(?:confirmation|booking|reservation)\b/i.test(word)) {
    return { type: "private", name: word };
  }
  return { type: "unknown", name: word };
}

// A header row such as "Day | Activities | Food | Hotel".
function readTableHeader(line) {
  if (line.cells.length < 2) return null;
  const columns = line.cells.map((cell) => ({ ...readColumn(cell.text), x: cell.x, right: cell.right }));
  const known = columns.filter((column) => column.type !== "unknown").length;
  return known >= 2 && known >= columns.length / 2 ? columns : null;
}

// Text wraps when the next word wouldn't have fit. If it would have, the break
// was deliberate and starts something new. Letters average half their height.
function ranOut(right, nextText, edge, size) {
  const word = nextText.split(" ")[0];
  return right + (word.length + 0.5) * size * 0.5 > edge;
}

function nearestColumn(columns, cell) {
  const distance = (column) =>
    Math.min(
      Math.abs(column.x - cell.x),
      Math.abs((column.x + column.right) / 2 - (cell.x + cell.right) / 2)
    );
  return columns.reduce((best, column) => (distance(column) < distance(best) ? column : best));
}

/* ── Putting it together ────────────────────────────────────── */

export function linesFromText(text) {
  let blank = false;
  return text.split(/\r?\n/).flatMap((raw) => {
    if (!raw.trim()) {
      blank = true;
      return [];
    }
    const cells = raw.trim().split(/\t+/).map((cell, index) => ({ x: index * 100, right: index * 100 + 90, text: cell.trim() }));
    // right: 0 means the line never looks wrapped.
    const line = { page: 1, x: 0, right: 0, size: 12, gap: blank ? 30 : 14, cells };
    blank = false;
    return [line];
  });
}

const textOf = (line) => line.cells.map((cell) => cell.text).join(" ").replace(/\s+/g, " ").trim();

// Drops page numbers, and headers or footers repeated on most pages.
function dropPageFurniture(lines) {
  const pages = new Set(lines.map((line) => line.page)).size;
  const seen = new Map();
  const shape = (line) => textOf(line).replace(/\d+/g, "#");
  const edges = new Set();
  lines.forEach((line, index) => {
    const near = (offset) => lines[index + offset]?.page === line.page;
    if (!near(-2) || !near(2)) edges.add(line);
  });
  edges.forEach((line) => {
    const key = shape(line);
    seen.set(key, (seen.get(key) || new Set()).add(line.page));
  });

  return lines.filter((line) => {
    if (!edges.has(line)) return true;
    const text = textOf(line);
    if (PAGE_NUMBER.test(text) && pages > 1) return false;
    if (/^page \d+/i.test(text)) return false;
    // "Day 1", "Day 2" at the top of each page share a shape but aren't headers.
    if (readDayHeading(text) || readDate(text)) return true;
    return !(pages > 2 && seen.get(shape(line)).size > pages / 2);
  });
}

export function parseItinerary(rawLines) {
  const removed = new Set();
  let codeExpected = false;

  // Private details go first, so nothing below can put them in a field.
  const lines = dropPageFurniture(rawLines)
    .map((line) => {
      const whole = textOf(line);
      if (codeExpected && isCode(whole)) {
        codeExpected = false;
        removed.add("booking or document numbers");
        return null;
      }
      codeExpected = isCodeLabel(whole);
      if (codeExpected && /number|code|no\.?\b|#|locator|pnr/i.test(whole)) return null;

      const cleanWhole = removePrivate(whole);
      if (!cleanWhole.kinds.length) {
        return {
          ...line,
          cells: line.cells.map((cell) => ({ ...cell, text: removePrivate(cell.text).text })),
        };
      }
      cleanWhole.kinds.forEach((kind) => removed.add(kind));
      if (!cleanWhole.text) return null;

      // A label and its code can sit in neighboring cells, so clean per cell
      // only when that catches everything.
      const cells = line.cells
        .map((cell) => ({ ...cell, text: removePrivate(cell.text).text }))
        .filter((cell) => cell.text);
      const cleaned = removePrivate(cells.map((cell) => cell.text).join(" "));
      return cleaned.kinds.length
        ? { ...line, cells: [{ x: line.x, right: line.right, text: cleanWhole.text }] }
        : { ...line, cells };
    })
    .filter((line) => line && textOf(line));

  const headingText = (line) => textOf(line).replace(BULLET, "");
  const tableHeader = lines.map(readTableHeader);
  const hasDayTable = tableHeader.some((columns) => columns?.some((column) => column.type === "day"));
  const useNumbers =
    lines.some((line) => readDayHeading(headingText(line))) ||
    // A "Day" column holding just 1, 2, 3.
    (hasDayTable && lines.some((line) => /^\d{1,2}$/.test(line.cells[0].text)));

  /* Days, in order. Numbered days can be listed twice (a summary, then the
     details), so both go into the same day. */
  const days = new Map();
  const leftovers = [];
  const preamble = [];
  let current = null;
  let section = null;
  let prefix = "";
  let item = null;
  let dateKey = null;
  let dateCount = 0;

  const openDay = (number) => {
    if (!days.has(number)) days.set(number, []);
    current = days.get(number);
    section = null;
    prefix = "";
    item = null;
  };

  const readHeading = (text) => {
    if (useNumbers) return readDayHeading(text);
    const date = readDate(text);
    return date && { date: date.key, rest: date.rest };
  };

  const openHeading = (heading) => {
    if (heading.date === undefined) {
      for (let day = heading.to; day >= heading.from; day -= 1) openDay(day);
      if (heading.to > heading.from) {
        for (let day = heading.from + 1; day <= heading.to; day += 1) {
          if (heading.rest) days.get(day).push({ field: "activities", text: dropLeadingDate(heading.rest) });
        }
      }
      return;
    }
    if (heading.date === dateKey && current) return;
    dateKey = heading.date;
    const isDate = dateKey.includes("/");
    const known = isDate && [...days.entries()].find(([, items]) => items.key === dateKey);
    if (known) {
      openDay(known[0]);
    } else {
      dateCount += 1;
      openDay(dateCount);
      current.key = dateKey;
    }
  };

  const add = (text, field) => {
    const clean = text.replace(BULLET, "").trim();
    if (!clean) return;
    const full = prefix ? `${prefix}: ${clean}` : clean;
    prefix = "";
    item = { field, text: full };
    current.push(item);
  };

  const addHeadingRest = (rest) => {
    const title = calmCapitals(dropLeadingDate(rest));
    if (!title) return;
    if (title.length <= 80) {
      add(title, "activities");
      item.closed = true;
    } else {
      add(title, null);
    }
  };

  // Plain text has no right edge, so its lines never count as wrapped.
  const pageRight = Math.max(0, ...lines.map((line) => line.right)) || Infinity;

  const addLine = (line, previous) => {
    const text = textOf(line);
    const time = readTime(text);
    const bulleted = BULLET.test(text);
    const bare = text.replace(BULLET, "");

    // The rest of a wrapped line: the one above ran to the right edge, or this
    // one starts mid-sentence.
    if (item && !item.closed && previous && !bulleted && !time && !LABEL_PREFIX.test(text) && !labelField(text)) {
      const wrapped = line.gap < line.size * 2.2 && ranOut(previous.right, text, pageRight, line.size);
      const midSentence = /^[a-z(&]/.test(text) && !/[.!?]$/.test(item.text);
      if (wrapped || midSentence) {
        item.text += ` ${text}`;
        return;
      }
    }

    if (time && time.length === text.length) {
      prefix = text;
      return;
    }

    const alone = labelField(bare.replace(/:$/, ""));
    if (alone) {
      const word = bare.replace(/:$/, "");
      if (PART_OF_DAY.test(word)) {
        section = null;
        prefix = word;
      } else {
        section = alone;
        prefix = "";
      }
      item = null;
      return;
    }

    const label = LABEL_PREFIX.exec(bare);
    const labeled = label && labelField(label[1]);
    if (labeled && label[2]) {
      const word = label[1].trim();
      if (PART_OF_DAY.test(word)) {
        section = null;
        prefix = word;
        add(label[2], null);
      } else {
        section = null;
        add(KEEP_LABEL.test(word) ? `${word}: ${label[2]}` : label[2], labeled);
      }
      return;
    }

    // A blank gap ends "Hotel:" style sections once they have something in them.
    if (section && item && line.gap > line.size * 2.6 && !bulleted) section = null;
    add(bare, section);
  };

  const addTableBlock = (columns, block) => {
    const texts = new Map();
    let time = "";
    block.forEach((line) => {
      line.cells.forEach((cell) => {
        const column = nearestColumn(columns, cell);
        if (column.type === "day" || column.type === "private") return;
        if (column.type === "time") {
          time = cell.text;
          return;
        }
        const parts = texts.get(column) || [];
        texts.set(column, parts);
        const last = parts[parts.length - 1];
        const starts = BULLET.test(cell.text) || readTime(cell.text) || time;
        if (last && !starts && (/^[a-z(&]/.test(cell.text) || /[,&-]$/.test(last.text) || ranOut(last.right, cell.text, column.widest, line.size))) {
          last.text += ` ${cell.text}`;
          last.right = cell.right;
        } else {
          parts.push({ text: time ? `${time} ${cell.text}` : cell.text, right: cell.right });
          time = "";
        }
      });
    });
    columns.forEach((column) => {
      (texts.get(column) || []).forEach((part) => {
        const text = part.text.replace(BULLET, "");
        if (/^(?:-|–|—|n\/a|none)?$/i.test(text)) return;
        if (column.type === "unknown") add(`${column.name}: ${text}`, "other");
        // "Activity" columns hold everything unless there are others for the rest.
        else add(text, column.type === "activities" && columns.filter((c) => FIELDS.includes(c.type)).length === 1 ? null : column.type);
      });
    });
  };

  // Reads the rows under a header; returns the index of the first line after it.
  const readTable = (columns, start) => {
    const dayColumn = columns.find((column) => column.type === "day");
    const rows = [];
    let index = start;
    for (; index < lines.length; index += 1) {
      const line = lines[index];
      if (AFTER_DAYS.test(textOf(line)) && line.cells.length === 1) break;
      if (tableHeader[index]) {
        // The same header again at the top of the next page.
        if (textOf(line) === textOf(lines[start - 1])) continue;
        break;
      }
      const cells = line.cells.map((cell) => ({ cell, column: nearestColumn(columns, cell) }));
      const dayText = cells.find(({ column }) => column === dayColumn)?.cell.text;
      let heading = null;
      if (dayText) {
        if (useNumbers) {
          heading = readDayHeading(dayText) || (/^\d{1,2}\b/.test(dayText) && !readDate(dayText, { loose: true })
            ? { from: Number.parseInt(dayText, 10), to: Number.parseInt(dayText, 10), rest: "" }
            : null);
        } else {
          const date = readDate(dayText, { loose: true });
          heading = date && { date: date.key, rest: "" };
        }
      }
      // A line that starts at the far left and runs across the columns is text
      // after the table.
      const nextColumn = columns[columns.indexOf(dayColumn) + 1];
      const startsLeft = Math.abs(line.x - dayColumn.x) < line.size;
      if (startsLeft && !heading && cells.length === 1 && nextColumn && line.right > nextColumn.x) break;

      cells.forEach(({ cell, column }) => {
        column.widest = Math.max(column.widest || 0, cell.right);
      });

      // Cells can be centered beside taller ones, so a row is found by the space
      // around it rather than by where its day is written.
      const last = rows[rows.length - 1];
      if (!last || line.gap > line.size * 1.75 || (heading && last.heading)) {
        rows.push({ heading, lines: [line] });
      } else {
        last.lines.push(line);
        last.heading = last.heading || heading;
      }
    }
    rows.forEach((row) => {
      if (row.heading) openHeading(row.heading);
      if (current) addTableBlock(columns, row.lines);
      else leftovers.push(...row.lines.map(textOf));
    });
    return index;
  };

  const cost = readCost(lines.map(textOf));
  const isTripTotal = (text) =>
    text === cost?.text && /^(?:grand |estimated |approx|trip |overall )*(?:total|cost|budget|price)/i.test(text);

  let ended = false;
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    const text = headingText(line);
    const columns = tableHeader[index];

    if (columns) {
      if (columns.some((column) => column.type === "day")) {
        index = readTable(columns, index + 1) - 1;
        current = null;
        ended = days.size > 0;
      }
      continue; // "Time | Activity" headers above a day's own lines
    }

    const heading = readHeading(text);
    if (heading) {
      ended = false;
      openHeading(heading);
      addHeadingRest(heading.rest);
      continue;
    }
    if (current && AFTER_DAYS.test(text)) {
      ended = true;
      current = null;
    }
    if (current && isTripTotal(text)) leftovers.push(text);
    else if (current) addLine(line, lines[index - 1]);
    else if (ended) leftovers.push(text);
    else preamble.push(line);
  }

  /* No days found: keep everything together so nothing is lost. */
  const foundDays = days.size > 0;

  /* Title, destination, overview and cost from the text around the days. */
  const isInfo = (text) =>
    readDate(text) || PAGE_NUMBER.test(text) || LABEL_PREFIX.test(text) && !/itinerary|trip|days/i.test(text);
  const opening = (foundDays ? preamble : preamble.slice(0, 6)).filter((line) => line.page === 1);
  const headings = opening.filter((line) => {
    const text = textOf(line);
    return text.length >= 3 && text.length <= 100 && !isInfo(text) && !/[.,;]$/.test(text) && !BULLET.test(text);
  });
  const largest = Math.max(0, ...headings.map((line) => line.size));
  const titleLine = headings.find((line) => line.size >= largest - 0.5);
  const title = titleLine
    ? calmCapitals(textOf(titleLine).replace(/^(?:trip(?: name| title)?|title)\s*:\s*/i, ""))
    : "";

  const rest = preamble.filter((line) => line !== titleLine);
  let destination = "";
  const used = new Set();
  rest.forEach((line) => {
    const match = /^(?:destinations?|location|where|city|country|places?)\s*:\s*(.+)$/i.exec(textOf(line));
    if (match && !destination) {
      destination = calmCapitals(match[1]).slice(0, 120);
      used.add(line);
    }
  });
  if (!destination && title) destination = destinationFromTitle(title);

  if (!foundDays) {
    openDay(1);
    rest.filter((line) => !used.has(line) && !isTripTotal(textOf(line))).forEach((line, index, all) => addLine(line, all[index - 1]));
  }

  const paragraphs = [];
  if (foundDays) {
    let previous = null;
    rest.forEach((line) => {
      if (used.has(line)) return;
      const text = textOf(line);
      const label = /^(?:overview|summary|about(?: (?:this|the) trip)?|description|introduction)\s*:?\s*(.*)$/i.exec(text);
      if (label && !label[1]) return;
      const last = paragraphs[paragraphs.length - 1];
      if (last && !label && previous && line.gap < line.size * 2 && ranOut(previous.right, text, pageRight, line.size)) {
        last.text += ` ${text}`;
      } else {
        paragraphs.push({ text: label ? label[1] : text, overview: !!label });
      }
      previous = line;
    });
  }
  const isProse = ({ text, overview }) =>
    overview || (text.length >= 60 && !LABEL_PREFIX.test(text) && !readTime(text) && /\s\p{Ll}+\s\p{Ll}+/u.test(text));
  const description = paragraphs.filter(isProse).map(({ text }) => text).join("\n\n");
  leftovers.unshift(...paragraphs.filter((paragraph) => !isProse(paragraph)).map(({ text }) => text));

  if (cost?.dollars) {
    const at = leftovers.indexOf(cost.text);
    if (at >= 0) leftovers.splice(at, 1);
  }

  /* Days as the form wants them, numbered from the first one. */
  const numbers = [...days.keys()].sort((a, b) => a - b);
  const first = numbers[0];
  const span = Math.min(numbers[numbers.length - 1] - first + 1, MAX_IMPORT_DAYS);
  const formDays = Array.from({ length: span }, () =>
    Object.fromEntries(FIELDS.map((field) => [field, []]))
  );

  numbers.forEach((number) => {
    const day = formDays[number - first];
    days.get(number).forEach(({ field, text }) => {
      const parts = field ? [[field, text]] : splitSentences(text).map((part) => [classify(part), part]);
      let previousField = null;
      parts.forEach(([partField, part]) => {
        if (!day) {
          leftovers.push(part);
        } else if (partField === previousField) {
          day[partField][day[partField].length - 1] += ` ${part}`;
        } else if (!day[partField].includes(part)) {
          day[partField].push(part);
        }
        previousField = partField;
      });
    });
  });

  // A summary at the top often repeats a day's heading: "Rome", "Arrival in Rome".
  formDays.forEach((day) => {
    day.activities = day.activities.filter(
      (text, index) =>
        !day.activities.some(
          (other, at) => at !== index && other.length > text.length && other.toLowerCase().includes(text.toLowerCase())
        )
    );
  });

  return {
    title: title.slice(0, 150),
    destination,
    description: description.slice(0, MAX_FIELD_LENGTH),
    cost: cost?.dollars ? String(Math.round(cost.amount)) : "",
    days: formDays.map((day) =>
      Object.fromEntries(
        FIELDS.map((field) => {
          let length = 0;
          const kept = day[field].filter((text) => {
            length += text.length + 1;
            if (length <= MAX_FIELD_LENGTH) return true;
            leftovers.push(text);
            return false;
          });
          return [field, kept.join("\n")];
        })
      )
    ),
    foundDays,
    // Worth telling the person about:
    otherCurrency: !!cost && !cost.dollars,
    removed: [...removed],
    leftovers: leftovers.filter(Boolean),
  };
}
