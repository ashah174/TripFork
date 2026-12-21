const mongoose = require("mongoose");

const MAX_NAME = 100;
const MAX_EMAIL = 254;
const MAX_MESSAGE = 2000;

// Sent from the contact form, with or without an account. Only admins can see
// these, and they stay until an admin deletes them.
const contactMessageSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: MAX_NAME },
    // Optional, and not checked: anyone can type any address.
    email: { type: String, trim: true, maxlength: MAX_EMAIL },
    message: { type: String, required: true, trim: true, maxlength: MAX_MESSAGE },
  },
  { timestamps: true }
);

contactMessageSchema.index({ createdAt: -1 });

module.exports = mongoose.model("ContactMessage", contactMessageSchema);
module.exports.MAX_NAME = MAX_NAME;
module.exports.MAX_EMAIL = MAX_EMAIL;
module.exports.MAX_MESSAGE = MAX_MESSAGE;
