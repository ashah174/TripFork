const mongoose = require("mongoose");
const { COST_CATEGORIES } = require("../utils/costs");

const daySchema = new mongoose.Schema({
  dayNumber: Number,
  activities: String,
  restaurants: String,
  transit: String,
  hotel: String,
  notes: String,

  // Photo URLs for this day (Cloudinary uploads or pasted links).
  photos: {
    type: [String],
    default: [],
  },

  // Places visited this day, in order. Coordinates come from geocoding when
  // the place is added in the editor.
  places: {
    type: [
      {
        _id: false,
        name: String,
        lat: Number,
        lng: Number,
      },
    ],
    default: [],
  },
});

// Optional amounts per category, for the whole trip.
const costBreakdownSchema = new mongoose.Schema(
  Object.fromEntries(COST_CATEGORIES.map((category) => [category, Number])),
  { _id: false }
);

const itinerarySchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
    },

    destination: {
      type: String,
      required: true,
    },

    duration: Number,

    // The trip's total. When there's a breakdown, this is always its sum.
    cost: Number,

    costBreakdown: costBreakdownSchema,

    image: String,

    description: String,

    isPublic: {
      type: Boolean,
      default: false,
    },

    // Set when an admin takes a public trip down. The trip becomes private and
    // only an admin can make it public again.
    hiddenByAdmin: {
      type: Boolean,
      default: false,
    },

    ownerUid: {
      type: String,
      required: true,
    },

    // Best-effort display value; not guaranteed to be present since some
    // Google sign-ins don't produce an email claim.
    ownerEmail: {
      type: String,
    },

    favoritedBy: {
      type: [String],
      default: [],
    },

    days: [daySchema],

    tags: {
      type: [String],
      default: [],
    },

    // Filled in by the server from the destination (OpenStreetMap geocoding).
    location: {
      lat: Number,
      lng: Number,
      label: String,
    },

    // Set when this itinerary was created with "Copy to my trips".
    copiedFrom: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Itinerary",
    },

    // How many times other users have copied this itinerary.
    copyCount: {
      type: Number,
      default: 0,
    },

    comments: [
      {
        username: {
          type: String,
          default: "Anonymous",
        },

        ownerUid: String,
        ownerEmail: String,

        rating: {
          type: Number,
          required: true,
          min: 1,
          max: 5,
        },

        text: {
          type: String,
          required: true,
        },

        date: {
          type: Date,
          default: Date.now,
        },
      },
    ],
  },
  { timestamps: true }
);

// Browsing and search over public trips (newest first, cheapest, most copied).
itinerarySchema.index({ isPublic: 1, createdAt: -1 });
itinerarySchema.index({ isPublic: 1, cost: 1, createdAt: -1 });
itinerarySchema.index({ isPublic: 1, copyCount: -1, createdAt: -1 });
// Tag pages and tag filters.
itinerarySchema.index({ isPublic: 1, tags: 1, createdAt: -1 });
// "My trips", public profiles and the following feed.
itinerarySchema.index({ ownerUid: 1, isPublic: 1, createdAt: -1 });
itinerarySchema.index({ ownerUid: 1, createdAt: -1 });
// "My favorites".
itinerarySchema.index({ favoritedBy: 1 });
// Keyword search. A collection can only have one text index; if you change
// the fields or weights, drop the old "trip_text_search" index first.
itinerarySchema.index(
  { title: "text", destination: "text", description: "text", tags: "text" },
  {
    name: "trip_text_search",
    weights: { destination: 10, title: 5, tags: 3, description: 1 },
    default_language: "english",
  }
);

module.exports = mongoose.model("Itinerary", itinerarySchema);