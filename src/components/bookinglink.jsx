import { ExternalLink } from "lucide-react";
import { trackBookingClick } from "../utils/booking";

// Outbound partner link. rel="sponsored" tells search engines it is a
// commercial link; noopener keeps the partner page from controlling this tab.
function BookingLink({ href, partner, kind, destination, className = "booking-link", children }) {
  return (
    <a
      className={className}
      href={href}
      target="_blank"
      rel="sponsored noopener noreferrer"
      onClick={() => trackBookingClick(partner, kind, destination)}
    >
      {children}
      <ExternalLink size={14} aria-hidden="true" />
    </a>
  );
}

export default BookingLink;
