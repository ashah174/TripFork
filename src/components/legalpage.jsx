import { useEffect } from "react";
import { CONTACT_EMAIL, LEGAL_UPDATED, MINIMUM_AGE, OWNER_NAME } from "../constants/legal";

function Placeholder({ children }) {
  return <mark className="legal-placeholder">[{children}]</mark>;
}

export function OwnerName() {
  return OWNER_NAME || <Placeholder>owner&apos;s name to be added</Placeholder>;
}

export function ContactEmail() {
  if (!CONTACT_EMAIL) return <Placeholder>contact email to be added</Placeholder>;
  return <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>;
}

export function MinimumAge() {
  return MINIMUM_AGE || <Placeholder>minimum age to be added</Placeholder>;
}

// Shared layout of the privacy and terms pages.
function LegalPage({ title, intro, children }) {
  // These pages are opened from the footer, so start them at the top.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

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
