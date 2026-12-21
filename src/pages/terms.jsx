import { Link } from "react-router-dom";
import LegalPage from "../components/legalpage";
import { MINIMUM_AGE } from "../constants/legal";
import { usePageMeta } from "../utils/usePageMeta";

const INTRO = "The rules for using TripFork and sharing trips on it.";

function Terms() {
  usePageMeta("Terms of Use | TripFork", INTRO);

  return (
    <LegalPage title="Terms of Use" intro={INTRO}>
      <p>
        These terms cover the TripFork website. &quot;We&quot; on this page means TripFork. By using
        the site, you agree to these terms. If you don&apos;t agree with them, please don&apos;t use it.
        Our <Link to="/privacy">Privacy Policy</Link> explains how we handle your information.
      </p>

      <h2>Your account</h2>
      <p>
        You need a Google account to sign in, and you must be at least {MINIMUM_AGE}. You&apos;re
        responsible for what is posted from your account.
      </p>

      <h2>What you post</h2>
      <p>
        Your trips, photos and reviews stay yours. By posting them, you allow TripFork to store them,
        resize photos, and show them on the site and in link previews. This lasts until you delete
        them, apart from copies other travelers have already made.
      </p>
      <p>
        <strong>Public trips are meant to be copied.</strong> When you make a trip public, you allow
        other travelers to copy it into their own accounts, including its photos, then change their
        copy and share it. Their copies stay even if you later delete your trip or make it private.
      </p>
      <p>Only post things you have the right to share. Photos should be yours, or used with permission.</p>

      <h2>What isn&apos;t allowed</h2>
      <ul>
        <li>Spam, scams, or trips and reviews you know are fake</li>
        <li>Harassment, hate, threats, or sexual content</li>
        <li>Anything illegal, or that helps someone break the law</li>
        <li>Other people&apos;s private information, or photos and writing you don&apos;t have the right to use</li>
        <li>Pretending to be someone else</li>
        <li>Breaking or overloading the site, or trying to get into accounts or trips that aren&apos;t yours</li>
      </ul>
      <p>
        We may hide or delete trips, delete reviews, or block accounts that break these rules. Blocking
        an account also hides its public trips.
      </p>

      <h2>Reporting a problem</h2>
      <p>
        To report a public trip, sign in and use &quot;Report this trip&quot; on its page. To report a
        review or person, use the <Link to="/contact">contact form</Link> and include a link to the page. If someone posted your
        photo or writing without permission, use the same form to tell us what it is, where it appears and
        how to reach you.
      </p>

      <h2>Check before you travel</h2>
      <p>
        Trips are written by travelers, and we don&apos;t check them. Prices, opening hours, routes,
        visa rules and safety conditions change, and map pins can be wrong. Confirm important details
        with official sources before you book or go. You&apos;re responsible for your own travel
        decisions.
      </p>

      <h2>Booking links</h2>
      <p>
        Trip pages link to other sites, such as Booking.com and GetYourGuide. TripFork may earn a
        commission if you book through a link. Your booking is with that company, under its own terms,
        so contact them about payments, changes or refunds.
      </p>

      <h2>The site itself</h2>
      <p>
        TripFork is provided as it is. We don&apos;t promise that it will always be available, free of
        errors, or that saved trips will never be lost, so keep your own copy of anything important.
        Features may change or stop.
      </p>
      <p>
        As far as the law allows, TripFork and the person who runs it aren&apos;t liable for losses
        that come from using the site, relying on a trip posted here, or using a site we link to.
        Nothing in these terms takes away rights that the law says can&apos;t be waived.
      </p>

      <h2>Ending your use</h2>
      <p>
        You can stop using TripFork at any time and delete your trips in{" "}
        <Link to="/my-itineraries">My Trips</Link>, or your whole account at the bottom of your{" "}
        <Link to="/profile">Profile page</Link>.
      </p>

      <h2>Changes to these terms</h2>
      <p>
        If these terms change, we&apos;ll post the new version here and update the date at the top. If
        you keep using TripFork after that, the new terms apply.
      </p>
    </LegalPage>
  );
}

export default Terms;
