import { Link } from "react-router-dom";
import LegalPage from "../components/legalpage";
import { MINIMUM_AGE } from "../constants/legal";
import { usePageMeta } from "../utils/usePageMeta";

const INTRO = "What TripFork collects, who can see it, and how to change or remove it.";

// This page describes what the code actually does. When you add a service or
// start storing something new, update it here and change LEGAL_UPDATED.
function Privacy() {
  usePageMeta("Privacy Policy | TripFork", INTRO);

  return (
    <LegalPage title="Privacy Policy" intro={INTRO}>
      <p>
        This policy covers the TripFork website. &quot;We&quot; on this page means TripFork. For any
        question or request about your information, use the <Link to="/contact">contact form</Link>.
      </p>

      <h2>The short version</h2>
      <ul>
        <li>You can browse public trips without an account.</li>
        <li>New trips are private until you make them public.</li>
        <li>Your profile page is public, but your email address isn&apos;t shown on it.</li>
        <li>You can delete your account yourself, at any time.</li>
        <li>We don&apos;t sell your personal information, and we don&apos;t show ads.</li>
      </ul>

      <h2>What we collect</h2>

      <h3>When you sign in</h3>
      <p>
        You sign in with Google, through a Google service called Firebase. We receive your name,
        email address and profile photo, plus an account ID. We never see your Google password. We
        use these to create your account, show your name and photo, and keep your trips yours.
      </p>

      <h3>What you add</h3>
      <ul>
        <li>
          <strong>Your profile:</strong> your name, photo and travel preferences.
        </li>
        <li>
          <strong>Your trips:</strong> titles, destinations, notes, costs, hotels,
          places, tags and photos.
        </li>
        <li>
          <strong>Your activity:</strong> your ratings and reviews, the trips you favorite or copy,
          and the people you follow.
        </li>
      </ul>
      <p>We also save your email address with the trips and reviews you post. It isn&apos;t shown.</p>

      <h3>When you report a trip</h3>
      <p>
        We save which trip you reported, your account ID, the reason you chose, any details you add,
        and when you sent it.
      </p>

      <h3>When you contact us</h3>
      <p>
        We save the name and message you send with the contact form, and your email address if you
        give one. Only TripFork admins can see them. We use them to deal with your message and keep
        them until we delete them.
      </p>

      <h3>Photos and PDFs</h3>
      <p>
        Photos you upload are made smaller in your browser first, which also removes hidden details
        such as where the photo was taken. If you start a trip from a PDF, the file is read on your
        device and isn&apos;t uploaded. Only the trip you save is sent to us.
      </p>

      <h3>When you visit</h3>
      <p>
        We count visits with Umami, an analytics tool that doesn&apos;t use cookies. It records the
        pages you open (including words you search for, because they are part of the page address),
        the site you came from, your browser and device type, and your approximate location. It also
        counts actions such as creating, sharing or copying a trip and clicking a booking link. We
        don&apos;t send it your name or email address. Page addresses can include the ID of a trip
        or a profile. If your browser&apos;s Do Not Track setting is on, Umami doesn&apos;t count
        you.
      </p>
      <p>
        Our servers also see your IP address, as every website does. We use it to limit how many
        requests one visitor can make, and our hosting companies may keep it in their logs.
      </p>

      <h2>What other people can see</h2>
      <ul>
        <li>
          <strong>Public trips</strong> can be seen by anyone, including people without an account,
          and can appear in search engines.
        </li>
        <li>
          <strong>Your profile page</strong> shows your name, photo, travel preferences, public trips
          and follower counts to anyone who opens it.
        </li>
        <li>
          <strong>Reviews</strong> show your name, rating and comment to anyone who can see the trip.
        </li>
        <li>
          <strong>Private trips</strong> aren&apos;t shown to other travelers. The person who runs
          TripFork can access them, for example to fix a problem.
        </li>
        <li>
          <strong>Reports</strong> can only be seen by TripFork admins, along with your profile name.
          The traveler isn&apos;t told who reported their trip.
        </li>
        <li>
          <strong>Uploaded photos</strong> have their own web address. Anyone who has that address can
          open the photo, even if the trip is private.
        </li>
      </ul>
      <p>
        Before you make a trip public, check it for things like booking codes, phone numbers, your
        home address, or dates that show when you&apos;ll be away.
      </p>

      <h2>Services we use</h2>
      <p>These companies handle information for TripFork or receive it when you use the site:</p>
      <ul>
        <li>
          <strong>Google (Firebase)</strong> handles sign-in. It also records your IP address and
          browser to prevent abuse. See{" "}
          <a href="https://firebase.google.com/support/privacy" target="_blank" rel="noopener noreferrer">
            Firebase&apos;s privacy information
          </a>
          .
        </li>
        <li>
          <strong>MongoDB Atlas</strong> stores the database of profiles, trips and reviews.
        </li>
        <li>
          <strong>Cloudinary</strong> stores uploaded photos.
        </li>
        <li>
          <strong>Vercel and Render</strong> host the website and its server.
        </li>
        <li>
          <strong>Umami</strong> counts visits, as described above.
        </li>
        <li>
          <strong>OpenStreetMap</strong> provides the maps. Our server sends it the destinations and
          places you enter, on private trips too, to find them on the map. It isn&apos;t told who you
          are. When you view a map, your browser loads the map images from OpenStreetMap directly.
        </li>
        <li>
          <strong>Google Fonts and Unsplash</strong> supply fonts and stock photos.
        </li>
      </ul>
      <p>
        When your browser loads something directly from another company, that company sees your IP
        address and basic browser details. This includes maps, fonts, photos, and any image a
        traveler added by pasting a link. These companies may handle information in countries other
        than yours.
      </p>

      <h3>Booking links</h3>
      <p>
        Trip pages link to Booking.com and GetYourGuide. If you click one, the link includes the
        destination, and sometimes the hotel name, so the right search opens. It doesn&apos;t include
        your name or email address. Those sites have their own privacy policies and may use cookies.
      </p>

      <h2>Cookies and browser storage</h2>
      <p>
        TripFork doesn&apos;t set advertising or tracking cookies. Firebase keeps you signed in by
        saving your sign-in details in your browser&apos;s storage, and Google may use its own cookies
        in the sign-in window. Your browser also saves a copy of the site&apos;s files so it opens
        faster.
      </p>

      <h2>Changing or deleting your information</h2>
      <ul>
        <li>
          <strong>Profile:</strong> edit your name, photo and preferences on your{" "}
          <Link to="/profile">Profile page</Link>.
        </li>
        <li>
          <strong>Trips:</strong> edit, delete or make them private in{" "}
          <Link to="/my-itineraries">My Trips</Link>.
        </li>
        <li>
          <strong>Reviews, favorites and follows:</strong> edit or delete your reviews, remove
          favorites and unfollow people at any time.
        </li>
        <li>
          <strong>Your account:</strong> choose &quot;Delete account&quot; at the bottom of your{" "}
          <Link to="/profile">Profile page</Link>. This permanently deletes your profile, trips,
          reviews, favorites, follows, the reports you sent, and your TripFork sign-in record.
        </li>
        <li>
          <strong>Anything else:</strong> use the <Link to="/contact">contact form</Link> to ask for a copy of your information or to have
          something removed. We may need to check that it&apos;s yours first.
        </li>
      </ul>
      <p>A few things to know about deleting:</p>
      <ul>
        <li>
          If someone already copied your public trip, their copy stays in their account, including
          its photos.
        </li>
        <li>
          Deleting a trip or your account doesn&apos;t delete uploaded photos from Cloudinary. Use the{" "}
          <Link to="/contact">contact form</Link> if you want a photo removed.
        </li>
        <li>
          If your account was blocked for breaking the rules, we keep its ID and sign-in record after
          you delete it, so that the block still works.
        </li>
        <li>
          Messages you sent with the contact form aren&apos;t linked to your account, so ask us if you
          want one deleted.
        </li>
        <li>
          Reports you send are kept until the reported trip or your account is deleted.
        </li>
        <li>
          Search engines and saved copies of a page can take a while to catch up after you delete a
          trip or make it private.
        </li>
      </ul>
      <p>
        Otherwise, we keep your information until you delete it or ask us to. Depending on where you
        live, the law may give you other rights over your information. You can use the same form to ask
        about them.
      </p>

      <h2>Children</h2>
      <p>
        You must be at least {MINIMUM_AGE} to have a TripFork account. If you think a younger child
        has signed up, tell us with the <Link to="/contact">contact form</Link>.
      </p>

      <h2>Changes to this policy</h2>
      <p>
        If this policy changes, we&apos;ll post the new version here and update the date at the top.
        See also our <Link to="/terms">Terms of Use</Link>.
      </p>
    </LegalPage>
  );
}

export default Privacy;
