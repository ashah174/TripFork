// Itineraries often carry details that shouldn't end up on a public trip:
// booking codes, passport numbers, phone numbers, door codes. removePrivate()
// strips the ones it recognizes. It can't catch everything, so the form also
// asks people to check before sharing.

const CODE_LABEL =
  "(?:(?:booking|confirmation|reservation|record locator|locator|pnr|e-?ticket|ticket|passport|policy|membership|member|frequent flyer|loyalty|account|card|visa|itinerary|order|conf)\\b\\.?" +
  "(?:\\s+(?:confirmation|reservation|booking|no\\.?|number|code|ref\\.?|reference|id)\\b\\.?)*)";

// A label followed by something that looks like a code (has a digit, or is a
// run of capitals). "Reservation required" and "ticket office" are left alone.
const LABELED_CODE = new RegExp(
  `[([]?\\b${CODE_LABEL}\\s*(?:is\\s+)?[:#–-]*\\s*#?\\s*((?=[A-Za-z0-9-]*\\d)[A-Za-z0-9-]{5,}(?:[ -]\\d{3,})*|[A-Za-z]{6})(?![A-Za-z0-9])[)\\]]?`,
  "gi"
);
const LABEL_ONLY = new RegExp(`^\\W*${CODE_LABEL}\\s*[:#–-]*\\s*$`, "i");
const CODE_ONLY = /^#?(?=[A-Z0-9-]*\d)[A-Z0-9-]{5,}$|^[A-Z]{6}$/;

const SECRET =
  /\b(?:(?:door|gate|access|entry|lock ?box|key ?box|key ?pad|building|alarm)\s*(?:code|pin)|pin code|(?:wi-?fi|wifi)(?:\s+(?:password|code|key|network))?|password|passcode)\s*(?:is\s+|[:#=]\s*)\S+(?:\s*\/\s*\S+)?/gi;
const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g;
const PHONE =
  /(?:\b(?:tel|phone|mobile|cell|whatsapp|call(?: me| us)?(?: at| on)?)\b\.?\s*(?:no\.?|number)?\s*:?\s*)?(?:\+\d[\d\s().-]{7,}\d|\(\d{3}\)\s*\d{3}[-.\s]\d{4}|\b\d{3}[-.]\d{3}[-.]\d{4}\b)|\b(?:tel|phone|mobile|cell|whatsapp)\b\.?\s*(?:no\.?|number)?\s*:\s*[\d\s().-]{6,}\d/gi;
const CARD_NUMBER = /\b(?:\d{4}[ -]){3}\d{4}\b/g;
const PERSON_LINE =
  /^\W*(?:passengers?|travell?ers?|guests?|guest names?|lead guest|booked by|prepared for|date of birth|dob|nationality|home address|emergency contact)(?:\s+names?)?\s*(?::|\s-\s)\s*(?!\d+\b(?!\d*[/-]))\S.*$/i;
// Booking links can open someone's reservation, so only the plain page is kept.
const URL_QUERY = /(https?:\/\/[^\s?#]+)[?#]\S*/gi;

const PATTERNS = [
  ["booking or document numbers", LABELED_CODE],
  ["door codes or passwords", SECRET],
  ["email addresses", EMAIL],
  ["card numbers", CARD_NUMBER],
  ["phone numbers", PHONE],
];

function tidy(text) {
  return text
    .replace(/\(\s*\)|\[\s*\]/g, "")
    .replace(/\s+([,.;)])/g, "$1")
    .replace(/([,;|•·])(?:\s*[,;|•·])+/g, "$1")
    .replace(/\s{2,}/g, " ")
    .replace(/^[\s,;|·]+|[\s,;|·([:–-]+$/g, "")
    .trim();
}

// Returns { text, kinds }: the cleaned text and what was removed from it.
export function removePrivate(text) {
  if (PERSON_LINE.test(text)) return { text: "", kinds: ["names or personal details"] };

  const kinds = [];
  let clean = text.replace(URL_QUERY, "$1");
  PATTERNS.forEach(([kind, pattern]) => {
    const next = clean.replace(pattern, (match, code) =>
      // Codes are in capitals; "ticket office" and "visa 90-day" aren't codes.
      pattern === LABELED_CODE && code !== code.toUpperCase() ? match : " "
    );
    if (next !== clean) kinds.push(kind);
    clean = next;
  });

  return { text: kinds.length ? tidy(clean) : clean, kinds };
}

export const isCodeLabel = (text) => LABEL_ONLY.test(text);
export const isCode = (text) => CODE_ONLY.test(text.trim());
