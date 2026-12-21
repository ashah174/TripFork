import { useRef, useState } from "react";
import { useAuth } from "../context/AuthContext";

function errorMessage(error) {
  switch (error.code) {
    case "auth/popup-closed-by-user":
    case "auth/cancelled-popup-request":
      return "Your account wasn't deleted, because the Google window was closed.";
    case "auth/popup-blocked":
      return "Your browser blocked the Google window. Allow pop-ups for this site and try again.";
    case "auth/user-mismatch":
      return "That's a different Google account. Choose the one you're signed in with.";
    default:
      return (
        error.response?.data?.message ||
        "Something went wrong, so your account may not be fully deleted. Please try again."
      );
  }
}

// Bottom of the Profile page. Calls onDeleted once everything is gone.
function DeleteAccount({ onDeleted }) {
  const { deleteAccount } = useAuth();
  const dialogRef = useRef(null);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  const handleDelete = async () => {
    setDeleting(true);
    setError("");

    try {
      await deleteAccount();
      onDeleted();
    } catch (deleteError) {
      console.error("Error deleting account:", deleteError);
      setError(errorMessage(deleteError));
      setDeleting(false);
    }
  };

  return (
    <section className="delete-account">
      <button
        type="button"
        className="delete-account-open"
        onClick={() => dialogRef.current?.showModal()}
      >
        Delete account
      </button>

      <dialog
        ref={dialogRef}
        className="report-dialog"
        aria-labelledby="delete-account-title"
        onCancel={(e) => deleting && e.preventDefault()}
        onClose={() => setError("")}
      >
        <h2 id="delete-account-title">Delete your account?</h2>
        <p>
          This permanently deletes your profile, trips, reviews, favorites and follows. It
          can&apos;t be undone.
        </p>
        <p>Copies other travelers made of your public trips will stay in their accounts.</p>
        <p>Google will ask you to sign in again to confirm it&apos;s you.</p>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <div className="report-actions">
          <button type="button" disabled={deleting} onClick={() => dialogRef.current?.close()}>
            Keep my account
          </button>
          <button
            type="button"
            className="delete-account-confirm"
            disabled={deleting}
            onClick={handleDelete}
          >
            {deleting ? "Deleting..." : "Delete for good"}
          </button>
        </div>
      </dialog>
    </section>
  );
}

export default DeleteAccount;
