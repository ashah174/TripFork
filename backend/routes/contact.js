const express = require("express");
const router = express.Router();
const ContactMessage = require("../models/ContactMessage");

const DAY_MS = 24 * 60 * 60 * 1000;
// Across everyone, so a flood of spam can't fill the database.
const MAX_MESSAGES_PER_DAY = 200;
const EMAIL = /^[^\s@<>?&]+@[^\s@<>?&]+\.[^\s@<>?&]+$/;

const readText = (value) => (typeof value === "string" ? value.trim() : "");

// Returns { name, email, message } or { error } for a contact request body.
function parseMessage(body) {
  const name = readText(body?.name);
  const email = readText(body?.email);
  const message = readText(body?.message);

  if (!name || name.length > ContactMessage.MAX_NAME) {
    return { error: `Please enter your name, up to ${ContactMessage.MAX_NAME} characters.` };
  }
  if (!message || message.length > ContactMessage.MAX_MESSAGE) {
    return {
      error: `Please describe the issue, in up to ${ContactMessage.MAX_MESSAGE} characters.`,
    };
  }
  if (email && (email.length > ContactMessage.MAX_EMAIL || !EMAIL.test(email))) {
    return { error: "Please check the email address, or leave it empty." };
  }

  return { name, email: email || undefined, message };
}

// SEND a message to the admins. No account needed.
router.post("/", async (req, res) => {
  try {
    // People can't see this field, so only bots fill it in. They get the normal
    // answer, and nothing is saved.
    if (readText(req.body?.leaveBlank)) return res.status(201).json({ sent: true });

    const contact = parseMessage(req.body);
    if (contact.error) return res.status(400).json({ message: contact.error });

    const today = await ContactMessage.countDocuments({
      createdAt: { $gte: new Date(Date.now() - DAY_MS) },
    });
    if (today >= MAX_MESSAGES_PER_DAY) {
      return res.status(429).json({
        message: "We've had a lot of messages today. Please try again tomorrow.",
      });
    }

    await ContactMessage.create(contact);
    res.status(201).json({ sent: true });
  } catch (error) {
    console.error("Error saving contact message:", error);
    res.status(500).json({ message: "Error sending your message" });
  }
});

module.exports = router;
