// Helpers shared by the server functions that give crawlers and link-preview
// bots real page titles, descriptions and images. Files under api/_lib are
// not deployed as endpoints themselves.

import { readFile } from "node:fs/promises";
import path from "node:path";
import { DEFAULT_TRIP_IMAGE, heroImageProps } from "../../src/utils/imageurls.js";

export const SITE_NAME = "TripFork";
export const SITE_URL = (process.env.SITE_URL || "https://tripfork-nu.vercel.app").replace(/\/+$/, "");
export const API_URL = (
  process.env.API_URL ||
  process.env.VITE_API_URL ||
  "https://travelez-8rz7.onrender.com/api"
).replace(/\/+$/, "");

export const DEFAULT_TITLE = "TripFork | Copy real trips from real travelers";
export const DEFAULT_DESCRIPTION =
  "Find day-by-day trip plans from people who have actually been there, copy one to your account, and make it yours.";
export const DEFAULT_IMAGE =
  "https://images.unsplash.com/photo-1476514525535-07fb3b4ae5f1?auto=format&fit=crop&q=75&w=1200&h=630";

// The built page keeps its default tags between these two comments, so they
// can be swapped for a page's own tags.
const META_BLOCK = /<!-- page-meta:start -->[\s\S]*?<!-- page-meta:end -->/;

export function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function escapeXml(value) {
  return escapeHtml(value);
}

// Collapses whitespace and cuts text to a length that search results and
// previews show in full.
export function summarize(text, max = 160) {
  const clean = String(text ?? "").replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).replace(/[\s,.;:-]+$/, "")}…`;
}

// Returns an absolute https image sized for link previews (1200x630) when the
// host can resize it, otherwise the URL as given.
export function previewImageUrl(url) {
  if (!url || typeof url !== "string" || !/^https?:\/\//i.test(url)) return DEFAULT_IMAGE;

  if (url.includes("res.cloudinary.com/") && url.includes("/image/upload/")) {
    return url.replace("/image/upload/", "/image/upload/f_jpg,q_auto,c_fill,g_auto,w_1200,h_630/");
  }

  if (url.startsWith("https://images.unsplash.com/") && !url.includes("?")) {
    return `${url}?auto=format&fit=crop&q=75&w=1200&h=630`;
  }

  return url;
}

export function renderMetaTags({
  title = DEFAULT_TITLE,
  description = DEFAULT_DESCRIPTION,
  image = DEFAULT_IMAGE,
  url = `${SITE_URL}/`,
  type = "website",
  noindex = false,
  jsonLd = null,
  heroImage = null,
}) {
  const tags = [
    `<title>${escapeHtml(title)}</title>`,
    `<meta name="description" content="${escapeHtml(description)}" />`,
    `<link rel="canonical" href="${escapeHtml(url)}" />`,
    `<meta property="og:site_name" content="${SITE_NAME}" />`,
    `<meta property="og:type" content="${escapeHtml(type)}" />`,
    `<meta property="og:title" content="${escapeHtml(title)}" />`,
    `<meta property="og:description" content="${escapeHtml(description)}" />`,
    `<meta property="og:url" content="${escapeHtml(url)}" />`,
    `<meta property="og:image" content="${escapeHtml(image)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escapeHtml(title)}" />`,
    `<meta name="twitter:description" content="${escapeHtml(description)}" />`,
    `<meta name="twitter:image" content="${escapeHtml(image)}" />`,
  ];

  if (noindex) tags.push(`<meta name="robots" content="noindex" />`);

  // Starts the page's main photo before the app has loaded. The attributes must
  // match the <img> on the trip page, or the browser downloads it twice.
  if (heroImage) {
    const { src, srcSet, sizes } = heroImageProps(heroImage);
    const responsive = srcSet
      ? ` imagesrcset="${escapeHtml(srcSet)}" imagesizes="${escapeHtml(sizes)}"`
      : "";
    tags.push(
      `<link rel="preload" as="image" href="${escapeHtml(src)}"${responsive} fetchpriority="high" />`
    );
  }

  if (jsonLd) {
    // "<" is escaped so trip text can never close the script tag early.
    const json = JSON.stringify(jsonLd).replace(/</g, "\\u003c");
    tags.push(`<script type="application/ld+json">${json}</script>`);
  }

  return `<!-- page-meta:start -->\n    ${tags.join("\n    ")}\n    <!-- page-meta:end -->`;
}

export function injectMeta(html, meta) {
  const block = renderMetaTags(meta);
  if (META_BLOCK.test(html)) return html.replace(META_BLOCK, () => block);
  // Fallback for a page built without the markers.
  return html.replace(/<title>[\s\S]*?<\/title>/, () => block);
}

// Title, description, image and structured data for one public trip.
export function tripMeta(trip) {
  const url = `${SITE_URL}/itinerary/${encodeURIComponent(trip._id)}`;
  const days = Number(trip.duration) > 0 ? Math.round(Number(trip.duration)) : null;
  const where = trip.destination ? ` in ${trip.destination}` : "";
  const length = days ? `${days}-day ` : "";
  const author = trip.author?.name;

  const title = `${trip.title || "Trip"}${trip.destination && !String(trip.title || "").includes(trip.destination) ? ` · ${trip.destination}` : ""} | TripFork`;

  const lead = trip.description
    ? summarize(trip.description, 150)
    : `A ${length}trip plan${where}${author ? ` by ${author}` : ""}, day by day.`;
  const description = summarize(
    `${lead}${trip.description && days ? ` ${days} days${where}.` : ""} Copy it to your account on TripFork.`,
    200
  );

  const image = previewImageUrl(trip.image || trip.days?.find((day) => day.photos?.length)?.photos[0]);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Trip",
    name: trip.title,
    description: trip.description ? summarize(trip.description, 300) : lead,
    url,
    image,
    ...(trip.tags?.length ? { keywords: trip.tags.join(", ") } : {}),
    ...(author ? { provider: { "@type": "Person", name: author } } : {}),
    ...(trip.destination
      ? { itinerary: { "@type": "Place", name: trip.destination } }
      : {}),
  };

  const heroImage = trip.image && trip.image !== DEFAULT_TRIP_IMAGE ? trip.image : null;

  return { title, description, image, url, type: "article", jsonLd, heroImage };
}

// fetch with a time limit, so a slow backend can't make a crawler give up.
export async function fetchWithTimeout(url, ms, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

let cachedShell = null;

// Returns the built index.html. It is bundled with the function (see
// vercel.json); if that copy is missing, it is fetched from this deployment.
export async function loadShell(req) {
  if (cachedShell) return cachedShell;

  for (const candidate of [
    path.join(process.cwd(), "dist", "index.html"),
    path.join(process.cwd(), "index.html"),
  ]) {
    try {
      const html = await readFile(candidate, "utf8");
      // The source index.html points at /src/main.jsx; only a built page works.
      if (!html.includes("/src/main.jsx")) {
        cachedShell = html;
        return html;
      }
    } catch {
      // Try the next location.
    }
  }

  const host = req.headers["x-forwarded-host"] || req.headers.host;
  const response = await fetchWithTimeout(`https://${host}/index.html`, 3000);
  if (!response.ok) throw new Error(`Could not load index.html (${response.status})`);
  cachedShell = await response.text();
  return cachedShell;
}
