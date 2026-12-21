const express = require("express");
const mongoose = require("mongoose");
const router = express.Router();
const Itinerary = require("../models/Itinerary");
const {
  requireAuth,
  optionalAuth,
  requireAdmin,
  requireNotBlocked,
} = require("../middleware/auth");
const { isAdminUser } = require("../config/admins");
const { TRIP_TAGS, sanitizeTags } = require("../config/tags");
const { geocodeDestination } = require("../utils/geocode");
const { presentItineraries, presentItinerary } = require("../utils/present");
const { sanitizeDays } = require("../utils/days");
const { sanitizeCostBreakdown, sumCostBreakdown } = require("../utils/costs");
const Follow = require("../models/Follow");
const Report = require("../models/Report");

const UPDATABLE_FIELDS = [
  "title",
  "destination",
  "duration",
  "cost",
  "costBreakdown",
  "image",
  "description",
  "isPublic",
  "days",
  "tags",
];

const SORTS = {
  recent: { createdAt: -1 },
  rating: { avgRating: -1, reviewCount: -1, createdAt: -1 },
  cost: { cost: 1, createdAt: -1 },
  popular: { favoriteCount: -1, createdAt: -1 },
  copied: { copyCount: -1, createdAt: -1 },
};

// Sorts on values that aren't stored on the trip and must be computed.
const COMPUTED_SORTS = new Set(["rating", "popular"]);

const DEFAULT_PAGE_SIZE = 12;
const MAX_PAGE_SIZE = 50;
const MAX_SEARCH_LENGTH = 200;
// MongoDB error code for "text index required for $text query".
const TEXT_INDEX_MISSING = 27;

function canViewItinerary(itinerary, user) {
  if (itinerary.isPublic) return true;
  return !!user && (itinerary.ownerUid === user.uid || isAdminUser(user));
}

function escapeRegex(text) {
  return String(text).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function parseNumber(value) {
  if (value === undefined || value === "") return undefined;
  const number = Number(value);
  return Number.isFinite(number) ? number : undefined;
}

// Reads ?page= and ?limit= into safe numbers.
function parsePaging(query) {
  const limit = Math.min(
    Math.max(Math.floor(parseNumber(query.limit) || DEFAULT_PAGE_SIZE), 1),
    MAX_PAGE_SIZE
  );
  const page = Math.max(Math.floor(parseNumber(query.page) || 1), 1);
  return { page, limit };
}

async function pageResponse(itineraries, total, page, limit) {
  return {
    results: await presentItineraries(itineraries),
    total,
    page,
    pages: Math.max(Math.ceil(total / limit), 1),
  };
}

function applyUpdatableFields(itinerary, body) {
  UPDATABLE_FIELDS.forEach((field) => {
    if (body[field] !== undefined) {
      if (field === "tags") itinerary.tags = sanitizeTags(body.tags);
      else if (field === "days") itinerary.days = sanitizeDays(body.days);
      else if (field === "costBreakdown") {
        itinerary.costBreakdown = sanitizeCostBreakdown(body.costBreakdown);
      } else itinerary[field] = body[field];
    }
  });

  if (itinerary.costBreakdown) {
    const total = sumCostBreakdown(itinerary.costBreakdown);
    // An app version from before breakdowns only sends the total. If it changed,
    // the old breakdown no longer adds up to it.
    if (body.costBreakdown === undefined && body.cost !== undefined && Number(body.cost) !== total) {
      itinerary.costBreakdown = undefined;
    } else {
      itinerary.cost = total;
    }
  }
}

async function updateLocation(itinerary) {
  itinerary.location = (await geocodeDestination(itinerary.destination)) || undefined;
}

const MAX_REVIEW_LENGTH = 2000;

// Returns { rating, text } or { error } for a review request body.
function parseReview(body) {
  const rating = Number(body?.rating);
  const text = typeof body?.text === "string" ? body.text.trim() : "";

  if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
    return { error: "Rating must be between 1 and 5." };
  }
  if (!text) {
    return { error: "Please write a comment with your rating." };
  }
  if (text.length > MAX_REVIEW_LENGTH) {
    return { error: `Reviews can be at most ${MAX_REVIEW_LENGTH} characters.` };
  }

  return { rating: Math.round(rating * 10) / 10, text };
}

const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_REPORTS_PER_DAY = 10;
// MongoDB error code for breaking a unique index.
const DUPLICATE_KEY = 11000;

// Returns { reason, details } or { error } for a report request body.
function parseReport(body) {
  const details = typeof body?.details === "string" ? body.details.trim() : "";

  if (!Report.REPORT_REASONS.includes(body?.reason)) {
    return { error: "Please choose a reason for your report." };
  }
  if (details.length > Report.MAX_REPORT_DETAILS) {
    return { error: `Details can be at most ${Report.MAX_REPORT_DETAILS} characters.` };
  }

  return { reason: body.reason, details };
}

async function sendItinerary(res, itinerary, status = 200) {
  res.status(status).json(await presentItinerary(itinerary));
}

// GET all itineraries (admin only)
router.get("/", requireAuth, requireAdmin, async (req, res) => {
  try {
    const itineraries = await Itinerary.find().sort({ createdAt: -1 });
    res.json(await presentItineraries(itineraries));
  } catch (error) {
    console.error("Error getting itineraries:", error);
    res.status(500).json({ message: "Error getting itineraries" });
  }
});

// GET public itineraries, newest first, one page at a time
//
// Query params: page (default 1), limit (default 12, max 50).
// Responds with { results, total, page, pages }.
router.get("/public", async (req, res) => {
  try {
    const { page, limit } = parsePaging(req.query);
    const match = { isPublic: true };

    const [itineraries, total] = await Promise.all([
      Itinerary.find(match)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Itinerary.countDocuments(match),
    ]);

    res.json(await pageResponse(itineraries, total, page, limit));
  } catch (error) {
    console.error("Error fetching public itineraries:", error);
    res.status(500).json({ message: "Error fetching public itineraries" });
  }
});

// GET search results (public itineraries only)
//
// Query params (all optional):
//   q          words matched against title, destination, description and tags
//              (`destination` is accepted as an alias)
//   tags       comma-separated; trips must have all of them
//   minCost, maxCost, minDays, maxDays
//   sort       recent | rating | cost | popular | copied   (default: recent)
//   page, limit
//
// Keyword search uses the text index, which matches whole words ("paris",
// "beaches" finds "beach"). Only when that finds nothing does it fall back to
// a slower partial match, so typing "par" still finds "Paris".
//
// Responds with { results, total, page, pages }.
router.get("/search", async (req, res) => {
  try {
    const text = String(req.query.q ?? req.query.destination ?? "")
      .trim()
      .slice(0, MAX_SEARCH_LENGTH);
    const tags = sanitizeTags(String(req.query.tags || "").split(","));
    const minCost = parseNumber(req.query.minCost);
    const maxCost = parseNumber(req.query.maxCost);
    const minDays = parseNumber(req.query.minDays);
    const maxDays = parseNumber(req.query.maxDays);
    const sortKey = SORTS[req.query.sort] ? req.query.sort : "recent";
    const { page, limit } = parsePaging(req.query);

    const filters = { isPublic: true };

    if (tags.length) filters.tags = { $all: tags };

    if (minCost !== undefined || maxCost !== undefined) {
      filters.cost = {};
      if (minCost !== undefined) filters.cost.$gte = minCost;
      if (maxCost !== undefined) filters.cost.$lte = maxCost;
    }

    if (minDays !== undefined || maxDays !== undefined) {
      filters.duration = {};
      if (minDays !== undefined) filters.duration.$gte = minDays;
      if (maxDays !== undefined) filters.duration.$lte = maxDays;
    }

    let match = filters;
    let total;

    if (text) {
      match = { ...filters, $text: { $search: text } };
      total = await Itinerary.countDocuments(match).catch((error) => {
        // The text index may still be building right after a deploy.
        if (error?.code === TEXT_INDEX_MISSING) return 0;
        throw error;
      });

      if (total === 0) {
        const pattern = { $regex: escapeRegex(text), $options: "i" };
        match = {
          ...filters,
          $or: [{ title: pattern }, { destination: pattern }, { description: pattern }],
        };
        total = undefined;
      }
    }

    const skip = (page - 1) * limit;
    let itineraries;

    if (COMPUTED_SORTS.has(sortKey)) {
      // Ratings and favorite counts aren't stored, so these sorts compute them.
      [itineraries, total] = await Promise.all([
        Itinerary.aggregate([
          { $match: match },
          {
            $addFields: {
              avgRating: { $avg: "$comments.rating" },
              reviewCount: { $size: { $ifNull: ["$comments", []] } },
              favoriteCount: { $size: { $ifNull: ["$favoritedBy", []] } },
            },
          },
          { $sort: SORTS[sortKey] },
          { $skip: skip },
          { $limit: limit },
        ]),
        total ?? Itinerary.countDocuments(match),
      ]);
    } else {
      [itineraries, total] = await Promise.all([
        Itinerary.find(match).sort(SORTS[sortKey]).skip(skip).limit(limit).lean(),
        total ?? Itinerary.countDocuments(match),
      ]);
    }

    res.json(await pageResponse(itineraries, total, page, limit));
  } catch (error) {
    console.error("Error searching itineraries:", error);
    res.status(500).json({ message: "Error searching itineraries" });
  }
});

// GET itineraries owned by the current user
router.get("/mine", requireAuth, async (req, res) => {
  try {
    const itineraries = await Itinerary.find({
      ownerUid: req.user.uid,
    }).sort({ createdAt: -1 });

    res.json(await presentItineraries(itineraries));
  } catch (error) {
    console.error("Error getting your itineraries:", error);
    res.status(500).json({ message: "Error getting your itineraries" });
  }
});

// GET itineraries favorited by the current user
router.get("/favorites", requireAuth, async (req, res) => {
  try {
    // A favorited trip may since have been made private; only return it if
    // the requester can still see it.
    const itineraries = await Itinerary.find({
      favoritedBy: req.user.uid,
      $or: [{ isPublic: true }, { ownerUid: req.user.uid }],
    }).sort({ createdAt: -1 });

    res.json(await presentItineraries(itineraries));
  } catch (error) {
    console.error("Error getting favorite itineraries:", error);
    res.status(500).json({ message: "Error getting favorite itineraries" });
  }
});

// GET public itineraries from people the current user follows
router.get("/feed", requireAuth, async (req, res) => {
  try {
    const followees = await Follow.find({ follower: req.user.uid }).distinct("followee");

    if (followees.length === 0) {
      return res.json({ followingCount: 0, results: [] });
    }

    const limit = Math.min(Math.max(Math.floor(parseNumber(req.query.limit) || 6), 1), 24);
    const itineraries = await Itinerary.find({
      ownerUid: { $in: followees },
      isPublic: true,
    })
      .sort({ createdAt: -1 })
      .limit(limit);

    res.json({
      followingCount: followees.length,
      results: await presentItineraries(itineraries),
    });
  } catch (error) {
    console.error("Error getting feed:", error);
    res.status(500).json({ message: "Error getting feed" });
  }
});

// GET how many public itineraries use each tag
router.get("/tags", async (req, res) => {
  try {
    const counts = await Itinerary.aggregate([
      { $match: { isPublic: true } },
      { $unwind: "$tags" },
      { $group: { _id: "$tags", count: { $sum: 1 } } },
    ]);

    const byTag = new Map(counts.map((item) => [item._id, item.count]));
    res.json(TRIP_TAGS.map((tag) => ({ tag, count: byTag.get(tag) || 0 })));
  } catch (error) {
    console.error("Error counting tags:", error);
    res.status(500).json({ message: "Error counting tags" });
  }
});

// GET one itinerary
router.get("/:id", optionalAuth, async (req, res) => {
  try {
    const itinerary = await Itinerary.findById(req.params.id);

    if (!itinerary || !canViewItinerary(itinerary, req.user)) {
      return res.status(404).json({ message: "Itinerary not found" });
    }

    const presented = await presentItinerary(itinerary);

    // Credit the original when this is a copy, if the viewer can see it.
    if (itinerary.copiedFrom) {
      const source = await Itinerary.findById(itinerary.copiedFrom);
      if (source && canViewItinerary(source, req.user)) {
        const presentedSource = await presentItinerary(source);
        presented.inspiredBy = {
          _id: presentedSource._id,
          title: presentedSource.title,
          author: presentedSource.author,
        };
      }
    }

    res.json(presented);
  } catch (error) {
    console.error("Error getting itinerary:", error);
    res.status(500).json({ message: "Error getting itinerary" });
  }
});

// CREATE itinerary
router.post("/", requireAuth, requireNotBlocked, async (req, res) => {
  try {
    const newItinerary = new Itinerary({
      ownerUid: req.user.uid,
      ownerEmail: req.user.email || undefined,
      favoritedBy: [],
    });

    applyUpdatableFields(newItinerary, req.body);
    await updateLocation(newItinerary);

    const savedItinerary = await newItinerary.save();
    await sendItinerary(res, savedItinerary, 201);
  } catch (error) {
    console.error("Error creating itinerary:", error);
    res.status(400).json({ message: "Error creating itinerary" });
  }
});

// COPY a visible itinerary into the current user's trips as a private draft
router.post("/:id/copy", requireAuth, requireNotBlocked, async (req, res) => {
  try {
    const source = await Itinerary.findById(req.params.id);

    if (!source || !canViewItinerary(source, req.user)) {
      return res.status(404).json({ message: "Itinerary not found" });
    }

    const copy = new Itinerary({
      title: source.title,
      destination: source.destination,
      duration: source.duration,
      cost: source.cost,
      costBreakdown: sanitizeCostBreakdown(source.costBreakdown),
      image: source.image,
      description: source.description,
      tags: source.tags,
      location: source.location?.lat != null ? source.location : undefined,
      days: sanitizeDays(source.days.map((day) => day.toObject())),
      isPublic: false,
      ownerUid: req.user.uid,
      ownerEmail: req.user.email || undefined,
      favoritedBy: [],
      comments: [],
      copiedFrom: source._id,
    });

    const savedCopy = await copy.save();

    if (source.ownerUid !== req.user.uid) {
      await Itinerary.updateOne({ _id: source._id }, { $inc: { copyCount: 1 } });
    }

    await sendItinerary(res, savedCopy, 201);
  } catch (error) {
    console.error("Error copying itinerary:", error);
    res.status(500).json({ message: "Error copying itinerary" });
  }
});

// CLAIM itinerary (only if it has no owner yet)
router.post("/:id/claim", requireAuth, requireNotBlocked, async (req, res) => {
  try {
    const itinerary = await Itinerary.findById(req.params.id);

    if (!itinerary) {
      return res.status(404).json({ message: "Itinerary not found" });
    }

    if (itinerary.ownerUid) {
      return res.status(409).json({ message: "Itinerary already has an owner" });
    }

    itinerary.ownerUid = req.user.uid;
    if (req.user.email) itinerary.ownerEmail = req.user.email;
    const claimedItinerary = await itinerary.save();

    await sendItinerary(res, claimedItinerary);
  } catch (error) {
    console.error("Error claiming itinerary:", error);
    res.status(500).json({ message: "Error claiming itinerary" });
  }
});

// UPDATE itinerary (owner or admin only)
router.put("/:id", requireAuth, requireNotBlocked, async (req, res) => {
  try {
    const itinerary = await Itinerary.findById(req.params.id);

    if (!itinerary) {
      return res.status(404).json({ message: "Itinerary not found" });
    }

    if (itinerary.ownerUid !== req.user.uid && !isAdminUser(req.user)) {
      return res.status(403).json({ message: "Not authorized to update this itinerary" });
    }

    const previousDestination = itinerary.destination;
    applyUpdatableFields(itinerary, req.body);

    if (itinerary.isPublic && itinerary.hiddenByAdmin) {
      if (!isAdminUser(req.user)) {
        return res.status(403).json({
          message: "A TripFork admin hid this trip, so it can't be made public.",
        });
      }
      itinerary.hiddenByAdmin = false;
    }

    if (itinerary.destination !== previousDestination || itinerary.location?.lat == null) {
      await updateLocation(itinerary);
    }

    const updatedItinerary = await itinerary.save();
    await sendItinerary(res, updatedItinerary);
  } catch (error) {
    console.error("Error updating itinerary:", error);
    res.status(500).json({ message: "Error updating itinerary" });
  }
});

// DELETE itinerary (owner or admin only)
router.delete("/:id", requireAuth, async (req, res) => {
  try {
    const itinerary = await Itinerary.findById(req.params.id);

    if (!itinerary) {
      return res.status(404).json({ message: "Itinerary not found" });
    }

    if (itinerary.ownerUid !== req.user.uid && !isAdminUser(req.user)) {
      return res.status(403).json({ message: "Not authorized to delete this itinerary" });
    }

    await itinerary.deleteOne();
    await Report.deleteMany({ trip: itinerary._id });
    res.json({ message: "Itinerary deleted" });
  } catch (error) {
    console.error("Error deleting itinerary:", error);
    res.status(500).json({ message: "Error deleting itinerary" });
  }
});

// REPORT a public itinerary to the admins. This never changes the trip itself.
router.post("/:id/report", requireAuth, requireNotBlocked, async (req, res) => {
  try {
    const report = parseReport(req.body);
    if (report.error) {
      return res.status(400).json({ message: report.error });
    }

    const itinerary =
      mongoose.isValidObjectId(req.params.id) &&
      (await Itinerary.findOne({ _id: req.params.id, isPublic: true }, "ownerUid").lean());

    if (!itinerary) {
      return res.status(404).json({ message: "Itinerary not found" });
    }

    const reporterUid = req.user.uid;

    if (itinerary.ownerUid === reporterUid) {
      return res.status(403).json({ message: "You can't report your own trip." });
    }

    const alreadyReported = { message: "You've already reported this trip." };

    if (await Report.exists({ trip: itinerary._id, reporterUid })) {
      return res.status(409).json(alreadyReported);
    }

    const today = await Report.countDocuments({
      reporterUid,
      createdAt: { $gte: new Date(Date.now() - DAY_MS) },
    });

    if (today >= MAX_REPORTS_PER_DAY) {
      return res.status(429).json({
        message: "You've sent a lot of reports today. Please try again tomorrow.",
      });
    }

    try {
      await Report.create({ trip: itinerary._id, reporterUid, ...report });
    } catch (error) {
      // Two clicks at once: the unique index lets only the first one in.
      if (error?.code === DUPLICATE_KEY) return res.status(409).json(alreadyReported);
      throw error;
    }

    res.status(201).json({ reported: true });
  } catch (error) {
    console.error("Error reporting itinerary:", error);
    res.status(500).json({ message: "Error reporting itinerary" });
  }
});

// FAVORITE itinerary
router.post("/:id/favorite", requireAuth, async (req, res) => {
  try {
    const itinerary = await Itinerary.findById(req.params.id);

    if (!itinerary || !canViewItinerary(itinerary, req.user)) {
      return res.status(404).json({ message: "Itinerary not found" });
    }

    if (!itinerary.favoritedBy.includes(req.user.uid)) {
      itinerary.favoritedBy.push(req.user.uid);
      await itinerary.save();
    }

    await sendItinerary(res, itinerary);
  } catch (error) {
    console.error("Error favoriting itinerary:", error);
    res.status(500).json({ message: "Error favoriting itinerary" });
  }
});

// UNFAVORITE itinerary
router.delete("/:id/favorite", requireAuth, async (req, res) => {
  try {
    const itinerary = await Itinerary.findById(req.params.id);

    if (!itinerary) {
      return res.status(404).json({ message: "Itinerary not found" });
    }

    itinerary.favoritedBy = itinerary.favoritedBy.filter(
      (uid) => uid !== req.user.uid
    );

    await itinerary.save();
    res.json({ message: "Removed from favorites" });
  } catch (error) {
    console.error("Error unfavoriting itinerary:", error);
    res.status(500).json({ message: "Error unfavoriting itinerary" });
  }
});

// ADD comment
router.post("/:id/comments", requireAuth, requireNotBlocked, async (req, res) => {
  try {
    const review = parseReview(req.body);
    if (review.error) {
      return res.status(400).json({ message: review.error });
    }

    const itinerary = await Itinerary.findById(req.params.id);

    if (!itinerary || !canViewItinerary(itinerary, req.user)) {
      return res.status(404).json({ message: "Itinerary not found" });
    }

    if (itinerary.ownerUid === req.user.uid) {
      return res.status(403).json({ message: "You can't review your own itinerary." });
    }

    if (itinerary.comments.some((comment) => comment.ownerUid === req.user.uid)) {
      return res.status(409).json({
        message: "You've already reviewed this itinerary. Edit your review instead.",
      });
    }

    const { rating, text } = review;
    const username =
      typeof req.body.username === "string" ? req.body.username.trim().slice(0, 100) : "";

    itinerary.comments.push({
      username: username || req.user.name || "Anonymous",
      ownerUid: req.user.uid,
      ownerEmail: req.user.email || undefined,
      rating,
      text,
      date: new Date(),
    });

    await itinerary.save();
    await sendItinerary(res, itinerary);
  } catch (error) {
    console.error("Error adding comment:", error);
    res.status(500).json({ message: "Error adding comment" });
  }
});

// UPDATE comment (author or admin only)
router.put("/:id/comments/:commentId", requireAuth, requireNotBlocked, async (req, res) => {
  try {
    const review = parseReview(req.body);
    if (review.error) {
      return res.status(400).json({ message: review.error });
    }
    const { rating, text } = review;

    const itinerary = await Itinerary.findById(req.params.id);
    if (!itinerary) {
      return res.status(404).json({ message: "Itinerary not found" });
    }

    const comment = itinerary.comments.id(req.params.commentId);
    if (!comment) {
      return res.status(404).json({ message: "Comment not found" });
    }

    if (comment.ownerUid !== req.user.uid && !isAdminUser(req.user)) {
      return res.status(403).json({ message: "Not authorized to update this comment" });
    }

    comment.rating = rating;
    comment.text = text;

    await itinerary.save();
    await sendItinerary(res, itinerary);
  } catch (error) {
    console.error("Error updating comment:", error);
    res.status(500).json({ message: "Error updating comment" });
  }
});

// DELETE comment (author or admin only)
router.delete("/:id/comments/:commentId", requireAuth, async (req, res) => {
  try {
    const itinerary = await Itinerary.findById(req.params.id);
    if (!itinerary) {
      return res.status(404).json({ message: "Itinerary not found" });
    }

    const comment = itinerary.comments.id(req.params.commentId);
    if (!comment) {
      return res.status(404).json({ message: "Comment not found" });
    }

    if (comment.ownerUid !== req.user.uid && !isAdminUser(req.user)) {
      return res.status(403).json({ message: "Not authorized to delete this comment" });
    }

    itinerary.comments.pull(req.params.commentId);

    await itinerary.save();
    await sendItinerary(res, itinerary);
  } catch (error) {
    console.error("Error deleting comment:", error);
    res.status(500).json({ message: "Error deleting comment" });
  }
});

module.exports = router;
