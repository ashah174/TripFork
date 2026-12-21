import { useState } from "react";
import { Link } from "react-router-dom";
import { sendContactMessage } from "../services/api";
import { useScrollToTop } from "../utils/useScrollToTop";
import { usePageMeta } from "../utils/usePageMeta";

const INTRO = "Ask a question, report a problem, or make a request about your information.";
// These match the limits in backend/models/ContactMessage.js.
const MAX_NAME = 100;
const MAX_EMAIL = 254;
const MAX_MESSAGE = 2000;

const EMPTY_FORM = { name: "", email: "", message: "", leaveBlank: "" };

function Contact() {
  const [form, setForm] = useState(EMPTY_FORM);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  usePageMeta("Contact | TripFork", INTRO);
  useScrollToTop();

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((current) => ({ ...current, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSending(true);
    setError("");

    try {
      await sendContactMessage(form);
      setForm(EMPTY_FORM);
      setSent(true);
    } catch (sendError) {
      console.error("Error sending message:", sendError);
      setError(
        sendError.response?.data?.message ||
          "Couldn't send your message. It's still here, so please try again."
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="page contact-page">
      <header className="page-head">
        <h1>Contact</h1>
        <p>{INTRO}</p>
      </header>

      {sent ? (
        <div className="itinerary-form" role="status">
          <h2>Thanks, we got your message</h2>
          <p>If you left an email address, we may reply there.</p>
        </div>
      ) : (
        <form className="itinerary-form" onSubmit={handleSubmit}>
          <label>
            Name
            <input
              type="text"
              name="name"
              autoComplete="name"
              maxLength={MAX_NAME}
              value={form.name}
              onChange={handleChange}
              required
            />
          </label>

          <label>
            Email (optional, if you want a reply)
            <input
              type="email"
              name="email"
              autoComplete="email"
              maxLength={MAX_EMAIL}
              value={form.email}
              onChange={handleChange}
            />
          </label>

          <label>
            What&apos;s the issue?
            <textarea
              name="message"
              rows="6"
              maxLength={MAX_MESSAGE}
              placeholder="If it's about a trip or review, include a link to the page."
              value={form.message}
              onChange={handleChange}
              required
            />
          </label>

          {/* Hidden from people. Bots fill it in, and their message is dropped. */}
          <input
            type="text"
            name="leaveBlank"
            className="contact-trap"
            tabIndex={-1}
            autoComplete="off"
            aria-hidden="true"
            value={form.leaveBlank}
            onChange={handleChange}
          />

          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}

          <button type="submit" className="contact-submit" disabled={sending}>
            {sending ? "Sending..." : "Send"}
          </button>

          <p className="legal-note">
            The <Link to="/privacy">Privacy Policy</Link> explains how we handle your message.
          </p>
        </form>
      )}
    </div>
  );
}

export default Contact;
