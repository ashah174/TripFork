// Serves /api/featured: the trip in the Home hero. Kept at Vercel's edge so the
// photo can load right away, even while the backend is waking up.

import { API_URL, fetchWithTimeout } from "./_lib/meta.js";
import { FEATURED_TRIP_ID } from "../src/constants/featured.js";
import { toHeroTrip } from "../src/utils/herotrip.js";

const API_TIMEOUT_MS = 50000; // a sleeping backend can take most of a minute

export default async function handler(req, res) {
  if (!FEATURED_TRIP_ID) {
    res.status(404).json({ message: "No featured trip" });
    return;
  }

  try {
    const response = await fetchWithTimeout(
      `${API_URL}/itineraries/${encodeURIComponent(FEATURED_TRIP_ID)}`,
      API_TIMEOUT_MS,
      { headers: { Accept: "application/json" } }
    );

    // Private or deleted.
    if (response.status === 404) {
      res.setHeader("Cache-Control", "public, max-age=0, s-maxage=60");
      res.status(404).json({ message: "Trip not found" });
      return;
    }
    if (!response.ok) throw new Error(`Backend returned ${response.status}`);

    const trip = toHeroTrip(await response.json());
    // Reused for five minutes, then refreshed in the background.
    res.setHeader("Cache-Control", "public, max-age=0, s-maxage=300, stale-while-revalidate=86400");
    res.status(200).json(trip);
  } catch (error) {
    console.error("featured: could not load the trip", error);
    res.setHeader("Cache-Control", "no-store");
    res.status(503).json({ message: "Trip unavailable" });
  }
}
