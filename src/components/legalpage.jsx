import { LEGAL_UPDATED } from "../constants/legal";
import { useScrollToTop } from "../utils/useScrollToTop";

// Shared layout of the privacy and terms pages.
function LegalPage({ title, intro, children }) {
  useScrollToTop();

  return (
    <article className="page legal-page">
      <header className="page-head">
        <h1>{title}</h1>
        <p>{intro}</p>
        <p className="legal-updated">Last updated {LEGAL_UPDATED}</p>
      </header>

      {children}
    </article>
  );
}

export default LegalPage;
