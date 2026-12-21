// Serves /sitemap.xml (see vercel.json): the site's main pages, every tag
// page, every public trip, and the profile of everyone with a public trip.

import { API_URL, SITE_URL, escapeXml, fetchWithTimeout } from "./_lib/meta.js";
import { TRIP_TAGS, tagPath } from "../src/constants/tags.js";

const PAGE_SIZE = 50; // the most the search endpoint returns at once
const MAX_PAGES = 200; // 10,000 trips; a sitemap file holds at most 50,000 URLs

async function fetchPublicTrips() {
  const trips = [];

  for (let page = 1; page <= MAX_PAGES; page += 1) {
    // The first call may wake a sleeping backend, so it gets longer.
    const response = await fetchWithTimeout(
      `${API_URL}/itineraries/search?sort=recent&limit=${PAGE_SIZE}&page=${page}`,
      page === 1 ? 20000 : 8000,
      { headers: { Accept: "application/json" } }
    );
    if (!response.ok) throw new Error(`Search returned ${response.status}`);

    const data = await response.json();
    trips.push(...(data.results || []));
    if (page >= (data.pages || 1)) break;
  }

  return trips;
}

function urlEntry(loc, lastmod) {
  const date = lastmod ? new Date(lastmod) : null;
  const lastmodTag =
    date && !Number.isNaN(date.getTime())
      ? `<lastmod>${date.toISOString().slice(0, 10)}</lastmod>`
      : "";
  return `  <url><loc>${escapeXml(loc)}</loc>${lastmodTag}</url>`;
}

export default async function handler(req, res) {
  let trips;
  try {
    trips = await fetchPublicTrips();
  } catch (error) {
    // A 503 tells search engines to come back later instead of dropping pages.
    console.error("sitemap: could not load trips", error);
    res.setHeader("Retry-After", "600");
    res.setHeader("Cache-Control", "no-store");
    res.status(503).send("Sitemap temporarily unavailable.");
    return;
  }

  const entries = [
    urlEntry(`${SITE_URL}/`),
    urlEntry(`${SITE_URL}/results`),
    urlEntry(`${SITE_URL}/tags`),
    urlEntry(`${SITE_URL}/contact`),
    urlEntry(`${SITE_URL}/privacy`),
    urlEntry(`${SITE_URL}/terms`),
    ...TRIP_TAGS.map((tag) => urlEntry(`${SITE_URL}${tagPath(tag)}`)),
  ];

  const latestByAuthor = new Map();
  for (const trip of trips) {
    if (!trip?._id) continue;
    const updated = trip.updatedAt || trip.createdAt;
    entries.push(urlEntry(`${SITE_URL}/itinerary/${encodeURIComponent(trip._id)}`, updated));

    const uid = trip.author?.uid || trip.ownerUid;
    if (uid && (!latestByAuthor.has(uid) || new Date(updated) > new Date(latestByAuthor.get(uid)))) {
      latestByAuthor.set(uid, updated);
    }
  }

  for (const [uid, updated] of latestByAuthor) {
    entries.push(urlEntry(`${SITE_URL}/u/${encodeURIComponent(uid)}`, updated));
  }

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries.join("\n")}
</urlset>
`;

  res.setHeader("Content-Type", "application/xml; charset=utf-8");
  res.setHeader("Cache-Control", "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400");
  res.status(200).send(xml);
}
