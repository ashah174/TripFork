const express = require("express");
const mongoose = require("mongoose");
const router = express.Router();
const ContactMessage = require("../models/ContactMessage");
const Itinerary = require("../models/Itinerary");
const Report = require("../models/Report");
const User = require("../models/User");
const { requireAuth, requireAdmin } = require("../middleware/auth");
const { ADMIN_UIDS } = require("../config/admins");
const { presentItineraries } = require("../utils/present");

// Everything here is for admins only. Deleting a trip or a review uses the
// normal routes in itineraries.js, which also accept admins.
router.use(requireAuth, requireAdmin);

const PAGE_SIZE = 20;
const MAX_REPORTS_SHOWN = 10;
const MAX_SEARCH_LENGTH = 200;

const PUBLIC_TRIPS = { isPublic: true };
const HIDDEN_TRIPS = { isPublic: false, hiddenByAdmin: true };

function readPage(query) {
  const page = Math.floor(Number(query.page));
  return page >= 1 ? page : 1;
}

// A case-insensitive "contains" match for ?q=, or null when it's empty.
function readSearch(query) {
  const text = String(query.q || "").trim().slice(0, MAX_SEARCH_LENGTH);
  if (!text) return null;
  return { $regex: text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" };
}

function pageResponse(results, total, page) {
  return { results, total, page, pages: Math.max(Math.ceil(total / PAGE_SIZE), 1) };
}

// Wraps a handler so an unexpected error becomes a 500 with this message.
function handle(message, handler) {
  return async (req, res) => {
    try {
      await handler(req, res);
    } catch (error) {
      console.error(`${message}:`, error);
      res.status(500).json({ message });
    }
  };
}

// Pipeline start: one { trip, count, latest } per public trip with reports
// waiting. Trips that are private or hidden wait too, but nobody can see them.
const REPORTED_TRIPS = [
  { $match: { resolved: false } },
  { $group: { _id: "$trip", count: { $sum: 1 }, latest: { $max: "$createdAt" } } },
  {
    $lookup: {
      from: Itinerary.collection.name,
      localField: "_id",
      foreignField: "_id",
      as: "trip",
    },
  },
  { $unwind: "$trip" },
  { $match: { "trip.isPublic": true } },
];

function resolveReports(tripId) {
  return Report.updateMany({ trip: tripId, resolved: false }, { $set: { resolved: true } });
}

// GET totals for the top of the admin page
router.get(
  "/summary",
  handle("Error getting admin totals", async (req, res) => {
    const [
      publicTrips,
      hiddenTrips,
      people,
      blockedPeople,
      reviews,
      reported,
      messages,
    ] = await Promise.all([
      Itinerary.countDocuments(PUBLIC_TRIPS),
      Itinerary.countDocuments(HIDDEN_TRIPS),
      User.countDocuments(),
      User.countDocuments({ blocked: true }),
      Itinerary.aggregate([
        { $group: { _id: null, count: { $sum: { $size: { $ifNull: ["$comments", []] } } } } },
      ]),
      Report.aggregate([...REPORTED_TRIPS, { $count: "count" }]),
      ContactMessage.countDocuments(),
    ]);

    res.json({
      reportedTrips: reported[0]?.count || 0,
      messages,
      publicTrips,
      hiddenTrips,
      people,
      blockedPeople,
      reviews: reviews[0]?.count || 0,
    });
  })
);

// GET public or hidden trips, newest first. Query: status, q, page.
// Trips people keep private are left out: nobody else can see them.
router.get(
  "/trips",
  handle("Error getting trips", async (req, res) => {
    const page = readPage(req.query);
    const search = readSearch(req.query);
    const match = { ...(req.query.status === "hidden" ? HIDDEN_TRIPS : PUBLIC_TRIPS) };

    if (search) {
      const owners = await User.find({ name: search }).distinct("uid");
      match.$or = [
        { title: search },
        { destination: search },
        { description: search },
        { ownerUid: { $in: owners } },
      ];
    }

    const [trips, total] = await Promise.all([
      Itinerary.find(match)
        .sort({ createdAt: -1 })
        .skip((page - 1) * PAGE_SIZE)
        .limit(PAGE_SIZE)
        .lean(),
      Itinerary.countDocuments(match),
    ]);

    res.json(pageResponse(await presentItineraries(trips), total, page));
  })
);

async function setTripHidden(req, res, hidden) {
  const trip =
    mongoose.isValidObjectId(req.params.id) &&
    (await Itinerary.findOneAndUpdate(
      // Only move between public and hidden, never publish a private trip.
      { _id: req.params.id, ...(hidden ? PUBLIC_TRIPS : HIDDEN_TRIPS) },
      { $set: { isPublic: !hidden, hiddenByAdmin: hidden } }
    ));

  if (!trip) return res.status(404).json({ message: "Trip not found" });

  // Either way, an admin has now looked at this trip.
  await resolveReports(trip._id);
  res.json({ hidden });
}

// HIDE a public trip. Its owner keeps it but can't make it public again.
router.post(
  "/trips/:id/hide",
  handle("Error hiding trip", (req, res) => setTripHidden(req, res, true))
);

// RESTORE a hidden trip
router.post(
  "/trips/:id/restore",
  handle("Error restoring trip", (req, res) => setTripHidden(req, res, false))
);

// GET public trips with reports waiting, most reported first. Query: q, page.
// Each trip comes with its newest reports and who sent them.
router.get(
  "/reports",
  handle("Error getting reports", async (req, res) => {
    const page = readPage(req.query);
    const search = readSearch(req.query);

    const [found] = await Report.aggregate([
      ...REPORTED_TRIPS,
      ...(search
        ? [{ $match: { $or: [{ "trip.title": search }, { "trip.destination": search }] } }]
        : []),
      {
        $facet: {
          total: [{ $count: "count" }],
          results: [
            { $sort: { count: -1, latest: -1, _id: -1 } },
            { $skip: (page - 1) * PAGE_SIZE },
            { $limit: PAGE_SIZE },
          ],
        },
      },
    ]);

    const [trips, reports] = await Promise.all([
      presentItineraries(found.results.map((item) => item.trip)),
      Promise.all(
        found.results.map((item) =>
          Report.find({ trip: item._id, resolved: false })
            .sort({ createdAt: -1 })
            .limit(MAX_REPORTS_SHOWN)
            .lean()
        )
      ),
    ]);

    const reporters = await User.find(
      { uid: { $in: reports.flat().map((report) => report.reporterUid) } },
      "uid name"
    ).lean();
    const names = new Map(reporters.map((user) => [user.uid, user.name]));

    const results = trips.map((trip, index) => ({
      ...trip,
      reportCount: found.results[index].count,
      reports: reports[index].map((report) => ({
        _id: report._id,
        reason: report.reason,
        details: report.details || "",
        date: report.createdAt,
        reporterUid: report.reporterUid,
        reporterName: names.get(report.reporterUid) || "",
      })),
    }));

    res.json(pageResponse(results, found.total[0]?.count || 0, page));
  })
);

// KEEP a reported trip: it stays public and its reports are cleared
router.post(
  "/trips/:id/keep",
  handle("Error clearing reports", async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ message: "Trip not found" });
    }
    const { modifiedCount } = await resolveReports(req.params.id);
    res.json({ resolved: modifiedCount });
  })
);

// GET messages from the contact form, newest first. Query: q, page.
router.get(
  "/messages",
  handle("Error getting messages", async (req, res) => {
    const page = readPage(req.query);
    const search = readSearch(req.query);
    const match = search ? { $or: [{ name: search }, { email: search }, { message: search }] } : {};

    const [messages, total] = await Promise.all([
      ContactMessage.find(match)
        .sort({ createdAt: -1, _id: -1 })
        .skip((page - 1) * PAGE_SIZE)
        .limit(PAGE_SIZE)
        .lean(),
      ContactMessage.countDocuments(match),
    ]);

    const results = messages.map((item) => ({
      _id: item._id,
      name: item.name,
      email: item.email || "",
      message: item.message,
      date: item.createdAt,
    }));

    res.json(pageResponse(results, total, page));
  })
);

// DELETE a message once it's dealt with
router.delete(
  "/messages/:id",
  handle("Error deleting message", async (req, res) => {
    const deleted =
      mongoose.isValidObjectId(req.params.id) &&
      (await ContactMessage.findByIdAndDelete(req.params.id));

    if (!deleted) return res.status(404).json({ message: "Message not found" });
    res.json({ deleted: true });
  })
);

// GET reviews across all trips, newest first. Query: q, page.
router.get(
  "/reviews",
  handle("Error getting reviews", async (req, res) => {
    const page = readPage(req.query);
    const search = readSearch(req.query);

    const [found] = await Itinerary.aggregate([
      { $match: { "comments.0": { $exists: true } } },
      { $project: { title: 1, comments: 1 } },
      { $unwind: "$comments" },
      ...(search
        ? [{ $match: { $or: [{ "comments.text": search }, { "comments.username": search }] } }]
        : []),
      {
        $facet: {
          total: [{ $count: "count" }],
          results: [
            { $sort: { "comments.date": -1, "comments._id": -1 } },
            { $skip: (page - 1) * PAGE_SIZE },
            { $limit: PAGE_SIZE },
            {
              $project: {
                _id: "$comments._id",
                tripId: "$_id",
                tripTitle: "$title",
                username: "$comments.username",
                ownerUid: "$comments.ownerUid",
                rating: "$comments.rating",
                text: "$comments.text",
                date: "$comments.date",
              },
            },
          ],
        },
      },
    ]);

    res.json(pageResponse(found.results, found.total[0]?.count || 0, page));
  })
);

// GET people with an account, newest first. Query: q, page.
router.get(
  "/people",
  handle("Error getting people", async (req, res) => {
    const page = readPage(req.query);
    const search = readSearch(req.query);
    const match = search ? { name: search } : {};

    const [users, total] = await Promise.all([
      User.find(match)
        .sort({ createdAt: -1, _id: -1 })
        .skip((page - 1) * PAGE_SIZE)
        .limit(PAGE_SIZE)
        .lean(),
      User.countDocuments(match),
    ]);

    const counts = await Itinerary.aggregate([
      { $match: { ...PUBLIC_TRIPS, ownerUid: { $in: users.map((user) => user.uid) } } },
      { $group: { _id: "$ownerUid", count: { $sum: 1 } } },
    ]);
    const tripCounts = new Map(counts.map((item) => [item._id, item.count]));

    const results = users.map((user) => ({
      uid: user.uid,
      name: user.name || "",
      image: user.image || "",
      blocked: !!user.blocked,
      joined: user.createdAt,
      publicTrips: tripCounts.get(user.uid) || 0,
    }));

    res.json(pageResponse(results, total, page));
  })
);

// BLOCK a person: they can't post, and their public trips are hidden
router.post(
  "/people/:uid/block",
  handle("Error blocking person", async (req, res) => {
    const { uid } = req.params;

    if (uid === req.user.uid || ADMIN_UIDS.includes(uid)) {
      return res.status(400).json({ message: "You can't block an admin." });
    }

    const user = await User.findOneAndUpdate({ uid }, { $set: { blocked: true } });
    if (!user) return res.status(404).json({ message: "Person not found" });

    const { modifiedCount } = await Itinerary.updateMany(
      { ownerUid: uid, ...PUBLIC_TRIPS },
      { $set: { isPublic: false, hiddenByAdmin: true } }
    );

    res.json({ blocked: true, hiddenTrips: modifiedCount });
  })
);

// UNBLOCK a person. Their hidden trips stay hidden until restored one by one.
router.post(
  "/people/:uid/unblock",
  handle("Error unblocking person", async (req, res) => {
    const user = await User.findOneAndUpdate(
      { uid: req.params.uid },
      { $set: { blocked: false } }
    );
    if (!user) return res.status(404).json({ message: "Person not found" });
    res.json({ blocked: false });
  })
);

module.exports = router;
