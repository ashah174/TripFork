// Serves /itinerary/:id (see vercel.json) as the normal app page, but with the
// trip's own title, description and photo in the <head>. Search engines and
// link-preview bots (iMessage, WhatsApp, Slack, Facebook, X) don't run the
// app's JavaScript, so without this every trip looks like a blank "TripFork".

import { API_URL, fetchWithTimeout, injectMeta, loadShell, tripMeta } from "./_lib/meta.js";

// Preview bots give up after a few seconds. If the backend is asleep, send the
// default tags rather than nothing.
const API_TIMEOUT_MS = 6000;
const VALID_ID = /^[a-f0-9]{24}$/i;

async function loadTrip(id) {
  try {
    const response = await fetchWithTimeout(
      `${API_URL}/itineraries/${encodeURIComponent(id)}`,
      API_TIMEOUT_MS,
      { headers: { Accept: "application/json" } }
    );
    if (response.status === 404) return { status: "missing" };
    if (!response.ok) return { status: "error" };
    return { status: "ok", trip: await response.json() };
  } catch {
    return { status: "error" };
  }
}

export default async function handler(req, res) {
  const id = String(req.query.id || "");
  let html;

  try {
    html = await loadShell(req);
  } catch (error) {
    console.error("trip-page: could not load the app page", error);
    res.status(500).send("TripFork is temporarily unavailable.");
    return;
  }

  const result = VALID_ID.test(id) ? await loadTrip(id) : { status: "missing" };

  res.setHeader("Content-Type", "text/html; charset=utf-8");

  if (result.status === "ok") {
    // Cached at Vercel's edge for an hour, then refreshed in the background.
    res.setHeader("Cache-Control", "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400");
    res.status(200).send(injectMeta(html, tripMeta(result.trip)));
    return;
  }

  if (result.status === "missing") {
    // Private or deleted. The app still loads, so an owner signed in to a
    // private trip sees it, but search engines are told not to list it.
    res.setHeader("Cache-Control", "public, max-age=0, s-maxage=60");
    res.status(404).send(injectMeta(html, { title: "Trip not found | TripFork", noindex: true }));
    return;
  }

  // Backend slow or down: default tags, cached briefly so the next visit retries.
  res.setHeader("Cache-Control", "public, max-age=0, s-maxage=30");
  res.status(200).send(html);
}
