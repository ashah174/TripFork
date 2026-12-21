// Privacy-friendly analytics through Umami (https://umami.is): no cookies, no
// personal data, and visitors with Do Not Track turned on are not counted.
//
// Only counts visits on the live site (TRACKED_DOMAINS), so local development
// and Vercel previews send nothing. The website id is public: it appears in
// every page's source. VITE_UMAMI_WEBSITE_ID, VITE_UMAMI_DOMAINS and
// VITE_UMAMI_SCRIPT_URL override the defaults, for example for a self-hosted
// Umami or a new custom domain.
//
// Never pass names, emails, user ids or free text in event data. Trip ids are
// fine: they are already in public URLs.

const WEBSITE_ID =
  import.meta.env.VITE_UMAMI_WEBSITE_ID || "709b9895-12e9-415e-92c3-f995b2304ce9";
const TRACKED_DOMAINS = (
  import.meta.env.VITE_UMAMI_DOMAINS || "tripfork-nu.vercel.app"
)
  .split(",")
  .map((domain) => domain.trim())
  .filter(Boolean);
const ENABLED =
  typeof window !== "undefined" && TRACKED_DOMAINS.includes(window.location.hostname);
const SCRIPT_URL =
  import.meta.env.VITE_UMAMI_SCRIPT_URL || "https://cloud.umami.is/script.js";

// Events fired before the script has loaded are held here and sent once it has.
let pending = [];

export function initAnalytics() {
  if (!ENABLED) return;
  if (document.querySelector("script[data-website-id]")) return;

  const script = document.createElement("script");
  script.defer = true;
  script.src = SCRIPT_URL;
  script.dataset.websiteId = WEBSITE_ID;
  script.dataset.doNotTrack = "true";
  script.dataset.domains = TRACKED_DOMAINS.join(",");
  script.addEventListener("load", flush);
  document.head.appendChild(script);
}

function flush() {
  if (!window.umami) return;
  const queued = pending;
  pending = [];
  queued.forEach(([name, data]) => window.umami.track(name, data));
}

export function track(name, data) {
  if (!ENABLED) return;

  try {
    if (window.umami) {
      window.umami.track(name, data);
    } else if (pending.length < 50) {
      pending.push([name, data]);
    }
  } catch {
    // Analytics must never break the page.
  }
}

// Event names, kept in one place so the dashboard stays consistent.
export const EVENTS = {
  SIGNUP: "signup",
  TRIP_CREATED: "trip_created",
  PDF_IMPORTED: "pdf_imported",
  TRIP_PUBLISHED: "trip_published",
  TRIP_SHARED: "trip_shared",
  LINK_COPIED: "link_copied",
  TRIP_COPIED: "trip_copied",
};
