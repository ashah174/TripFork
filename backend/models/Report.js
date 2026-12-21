const mongoose = require("mongoose");

const REPORT_REASONS = ["spam", "inappropriate", "misleading", "private", "other"];
const MAX_REPORT_DETAILS = 500;

// One person's report of a public trip. Only admins can see these.
const reportSchema = new mongoose.Schema(
  {
    trip: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Itinerary",
      required: true,
    },

    reporterUid: { type: String, required: true },

    reason: { type: String, enum: REPORT_REASONS, required: true },

    details: { type: String, trim: true, maxlength: MAX_REPORT_DETAILS },

    // Resolved once an admin has kept, hidden or restored the trip.
    resolved: { type: Boolean, default: false },
  },
  { timestamps: true }
);

// Each person can report a trip once, even after an admin resolves it.
reportSchema.index({ trip: 1, reporterUid: 1 }, { unique: true });
// The admin list.
reportSchema.index({ resolved: 1, trip: 1 });
// The daily limit per person.
reportSchema.index({ reporterUid: 1, createdAt: -1 });

module.exports = mongoose.model("Report", reportSchema);
module.exports.REPORT_REASONS = REPORT_REASONS;
module.exports.MAX_REPORT_DETAILS = MAX_REPORT_DETAILS;
