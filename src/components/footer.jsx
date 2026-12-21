import { Link } from "react-router-dom";

function Footer() {
  return (
    <footer className="site-footer">
      <Link to="/" className="logo">
        TripFork
      </Link>
      <nav className="site-footer-links" aria-label="Footer">
        <Link to="/contact">Contact</Link>
        <Link to="/privacy">Privacy</Link>
        <Link to="/terms">Terms</Link>
      </nav>
      <p>Made for wanderers.</p>
    </footer>
  );
}

export default Footer;
