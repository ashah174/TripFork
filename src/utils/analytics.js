// Privacy-friendly analytics through Umami (https://umami.is): no cookies, no
// personal data, and visitors with Do Not Track turned on are not counted.
//
// Turned off unless VITE_UMAMI_WEBSITE_ID is set, so local development and
// forks send nothing. VITE_UMAMI_SCRIPT_URL points at a self-hosted Umami
// instead of Umami Cloud.
//
// Never pass names, emails, user ids or free text in event data. Trip ids are
// fine: they are already in public URLs.

const WEBSITE_ID = import.meta.env.VITE_UMAMI_WEBSITE_ID;
const SCRIPT_URL =
  import.meta.env.VITE_UMAMI_SCRIPT_URL || "https://cloud.umami.is/script.js";

// Events fired before the script has loaded are held here and sent once it has.
let pending = [];

export function initAnalytics() {
  if (!WEBSITE_ID || typeof document === "undefined") return;
  if (document.querySelector("script[data-website-id]")) return;

  const script = document.createElement("script");
  script.defer = true;
  script.src = SCRIPT_URL;
  script.dataset.websiteId = WEBSITE_ID;
  script.dataset.doNotTrack = "true";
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
  if (!WEBSITE_ID) return;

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
  TRIP_PUBLISHED: "trip_published",
  TRIP_SHARED: "trip_shared",
  LINK_COPIED: "link_copied",
  TRIP_COPIED: "trip_copied",
};
