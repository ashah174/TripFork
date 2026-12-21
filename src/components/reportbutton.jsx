import { useRef, useState } from "react";
import { Flag } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { reportItinerary } from "../services/api";
import { MAX_REPORT_DETAILS, REPORT_REASONS } from "../constants/reports";

function ReportButton({ tripId }) {
  const { user, signInWithGoogle } = useAuth();
  const dialogRef = useRef(null);

  const [reason, setReason] = useState("");
  const [details, setDetails] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  const close = () => dialogRef.current?.close();

  const handleSignIn = async () => {
    setError("");
    try {
      await signInWithGoogle();
    } catch (signInError) {
      console.error("Error signing in:", signInError);
      setError("You're not signed in yet. Please try again.");
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSending(true);
    setError("");

    try {
      await reportItinerary(tripId, { reason, details: details.trim() });
      setSent(true);
    } catch (sendError) {
      console.error("Error reporting trip:", sendError);
      setError(
        sendError.response?.data?.message || "Couldn't send your report. Please try again."
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <button
        type="button"
        className="report-open-btn"
        onClick={() => dialogRef.current?.showModal()}
      >
        <Flag size={15} aria-hidden="true" /> Report this trip
      </button>

      <dialog
        ref={dialogRef}
        className="report-dialog"
        aria-labelledby="report-title"
        onClose={() => setError("")}
      >
        {sent ? (
          <div role="status">
            <h2 id="report-title">Thanks for the report</h2>
            <p>We'll take a look at this trip.</p>
            <div className="report-actions">
              <button type="button" className="report-primary" onClick={close}>
                Done
              </button>
            </div>
          </div>
        ) : !user ? (
          <>
            <h2 id="report-title">Report this trip</h2>
            <p>Sign in to report a trip. The traveler won't see who reported it.</p>
            {error && <p className="form-error" role="alert">{error}</p>}
            <div className="report-actions">
              <button type="button" onClick={close}>
                Cancel
              </button>
              <button type="button" className="report-primary" onClick={handleSignIn}>
                Sign in with Google
              </button>
            </div>
          </>
        ) : (
          <form onSubmit={handleSubmit}>
            <h2 id="report-title">Report this trip</h2>
            <p>The traveler won't see who reported it.</p>

            <fieldset>
              <legend>What's wrong with it?</legend>
              {REPORT_REASONS.map((item) => (
                <label key={item.key} className="report-reason">
                  <input
                    type="radio"
                    name="reason"
                    value={item.key}
                    checked={reason === item.key}
                    onChange={() => setReason(item.key)}
                    required
                  />
                  {item.label}
                </label>
              ))}
            </fieldset>

            <label className="report-details">
              Details (optional)
              <textarea
                rows="3"
                maxLength={MAX_REPORT_DETAILS}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
              />
            </label>

            {error && <p className="form-error" role="alert">{error}</p>}

            <div className="report-actions">
              <button type="button" onClick={close}>
                Cancel
              </button>
              <button type="submit" className="report-primary" disabled={sending || !reason}>
                {sending ? "Sending..." : "Send report"}
              </button>
            </div>
          </form>
        )}
      </dialog>
    </>
  );
}

export default ReportButton;
