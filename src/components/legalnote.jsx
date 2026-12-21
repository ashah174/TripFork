import { Link } from "react-router-dom";

// Shown next to sign-in prompts.
function LegalNote() {
  return (
    <p className="legal-note">
      By signing in, you agree to the <Link to="/terms">Terms</Link> and confirm you&apos;ve read
      the <Link to="/privacy">Privacy Policy</Link>.
    </p>
  );
}

export default LegalNote;
