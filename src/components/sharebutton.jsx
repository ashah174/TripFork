import { useEffect, useRef, useState } from "react";
import { Check, Link as LinkIcon, Share2 } from "lucide-react";
import { EVENTS, track } from "../utils/analytics";

async function copyText(text) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }

  // Older browsers and non-secure pages have no Clipboard API.
  const field = document.createElement("textarea");
  field.value = text;
  field.setAttribute("readonly", "");
  field.style.position = "fixed";
  field.style.opacity = "0";
  document.body.appendChild(field);
  field.select();
  const ok = document.execCommand("copy");
  field.remove();
  if (!ok) throw new Error("Copy failed");
}

// "Share" opens the phone's or browser's own share sheet where there is one;
// "Copy link" works everywhere.
function ShareButton({ tripId, title, destination }) {
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  const resetTimer = useRef(null);

  useEffect(() => () => clearTimeout(resetTimer.current), []);

  const url = `${window.location.origin}/itinerary/${tripId}`;
  const canShare = typeof navigator.share === "function";
  const text = destination
    ? `${title}: a ${destination} trip on TripFork`
    : `${title} on TripFork`;

  const handleShare = async () => {
    try {
      await navigator.share({ title, text, url });
      track(EVENTS.TRIP_SHARED, { tripId, method: "native" });
    } catch (error) {
      // AbortError means the person closed the share sheet.
      if (error?.name !== "AbortError") handleCopy();
    }
  };

  const handleCopy = async () => {
    clearTimeout(resetTimer.current);
    try {
      await copyText(url);
      setCopied(true);
      setCopyFailed(false);
      track(EVENTS.LINK_COPIED, { tripId });
    } catch {
      setCopyFailed(true);
    }
    resetTimer.current = setTimeout(() => {
      setCopied(false);
      setCopyFailed(false);
    }, 2500);
  };

  return (
    <div className="trip-share">
      {canShare && (
        <button type="button" className="trip-share-btn" onClick={handleShare}>
          <Share2 size={16} /> Share
        </button>
      )}
      <button type="button" className="trip-share-btn" onClick={handleCopy}>
        {copied ? <Check size={16} /> : <LinkIcon size={16} />}
        {copied ? "Link copied" : "Copy link"}
      </button>
      <span className="visually-hidden" role="status" aria-live="polite">
        {copied ? "Link copied to clipboard" : ""}
      </span>
      {copyFailed && <p className="form-error">Couldn't copy. The link is {url}</p>}
    </div>
  );
}

export default ShareButton;
