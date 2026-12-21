const { rateLimit } = require("express-rate-limit");

// Per-IP request limits. Counts are kept in this server's memory, so they
// reset on restart and are per instance; move to a shared store (e.g. Redis)
// if the backend ever runs on more than one instance.
//
// Each limit can be tuned without a deploy through environment variables.

const WINDOW_MS = 15 * 60 * 1000; // 15 minutes

function envNumber(name, fallback) {
  const value = Number(process.env[name]);
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

function limiter({ windowMs, limit, message, skip, skipFailedRequests }) {
  return rateLimit({
    windowMs,
    limit,
    skip,
    skipFailedRequests,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { message },
  });
}

const isRead = (req) => req.method === "GET" || req.method === "HEAD" || req.method === "OPTIONS";

// Every API request: browsing, searching, opening trips.
const apiLimiter = limiter({
  windowMs: WINDOW_MS,
  limit: envNumber("RATE_LIMIT_API", 600),
  message: "Too many requests. Please wait a few minutes and try again.",
  skip: (req) => req.method === "OPTIONS",
});

// Creating, editing, deleting, favoriting, reviewing, following.
const writeLimiter = limiter({
  windowMs: WINDOW_MS,
  limit: envNumber("RATE_LIMIT_WRITES", 120),
  message: "You're making changes too quickly. Please wait a few minutes and try again.",
  skip: isRead,
});

// Place lookups share one 1-request-per-second OpenStreetMap queue for the
// whole server, so a single client shouldn't be able to fill it.
const geocodeLimiter = limiter({
  windowMs: 60 * 1000,
  limit: envNumber("RATE_LIMIT_GEOCODE", 20),
  message: "Too many place lookups. Please wait a minute and try again.",
});

// The contact form works without an account, so it gets a tight limit. Messages
// that weren't accepted (e.g. a mistyped email) don't count.
const contactLimiter = limiter({
  windowMs: 60 * 60 * 1000,
  limit: envNumber("RATE_LIMIT_CONTACT", 5),
  message: "You've sent several messages already. Please try again in an hour.",
  skipFailedRequests: true,
});

module.exports = { apiLimiter, writeLimiter, geocodeLimiter, contactLimiter };
