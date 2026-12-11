// Booking links shown on trip pages. Partner IDs come from Vercel environment
// variables; without them the links still work, they just earn no commission.
const BOOKING_AID = import.meta.env.VITE_BOOKING_AID || "";
const GYG_PARTNER_ID = import.meta.env.VITE_GETYOURGUIDE_PARTNER_ID || "";

export const hasAffiliatePartners = Boolean(BOOKING_AID || GYG_PARTNER_ID);

const clean = (value) => String(value || "").replace(/\s+/g, " ").trim();

// Hotel search on Booking.com. A specific hotel name is searched together
// with the destination so "Hotel Central" lands in the right city.
export function hotelSearchUrl(destination, hotel = "") {
  const query = [clean(hotel), clean(destination)].filter(Boolean).join(", ");
  const params = new URLSearchParams({ ss: query });
  if (BOOKING_AID) params.set("aid", BOOKING_AID);
  return `https://www.booking.com/searchresults.html?${params}`;
}

// Tours, tickets and activities search on GetYourGuide.
export function activitiesSearchUrl(destination) {
  const params = new URLSearchParams({ q: clean(destination) });
  if (GYG_PARTNER_ID) params.set("partner_id", GYG_PARTNER_ID);
  return `https://www.getyourguide.com/s/?${params}`;
}

// Hotel names are free text; only treat short single-line entries as a name
// worth searching for. Longer text ("stayed with friends, then ...") falls
// back to a plain search of the destination.
export function hotelNameFrom(text) {
  const value = clean(text);
  if (!value || value.length > 60) return "";
  if (/^(n\/a|none|-|airbnb|friends?|family|home|camping)$/i.test(value)) return "";
  return value;
}

// Counts booking clicks in Umami when analytics is switched on.
export function trackBookingClick(partner, kind, destination) {
  try {
    window.umami?.track?.("booking_click", { partner, kind, destination: clean(destination) });
  } catch {
    // Analytics must never break a link.
  }
}
