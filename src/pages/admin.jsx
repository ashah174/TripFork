import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Ban, Check, EyeOff, Flag, Mail, RotateCcw, Search, Star, Trash2, UserCheck } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useItineraries } from "../context/ItineraryContext";
import {
  blockPerson,
  deleteAdminMessage,
  deleteCommentFromItinerary,
  getAdminMessages,
  getAdminPeople,
  getAdminReports,
  getAdminReviews,
  getAdminSummary,
  getAdminTrips,
  hideTrip,
  keepTrip,
  restoreTrip,
  unblockPerson,
} from "../services/api";
import { reportReasonLabel } from "../constants/reports";
import { optimizedImageUrl } from "../utils/images";
import { usePageMeta } from "../utils/usePageMeta";

const TABS = [
  {
    key: "reported",
    label: "Reported",
    count: "reportedTrips",
    search: "Search by title or place",
    empty: "No reported trips. Nothing needs your attention.",
    load: getAdminReports,
  },
  {
    key: "messages",
    label: "Messages",
    count: "messages",
    search: "Search by name, email or words",
    empty: "No messages found.",
    load: getAdminMessages,
  },
  {
    key: "public",
    label: "Public trips",
    count: "publicTrips",
    search: "Search by title, place or traveler",
    empty: "No public trips found.",
    load: (params) => getAdminTrips({ ...params, status: "public" }),
  },
  {
    key: "hidden",
    label: "Hidden trips",
    count: "hiddenTrips",
    search: "Search by title, place or traveler",
    empty: "No hidden trips.",
    load: (params) => getAdminTrips({ ...params, status: "hidden" }),
  },
  {
    key: "reviews",
    label: "Reviews",
    count: "reviews",
    search: "Search by words or reviewer",
    empty: "No reviews found.",
    load: getAdminReviews,
  },
  {
    key: "people",
    label: "People",
    count: "people",
    search: "Search by name",
    empty: "No people found.",
    load: getAdminPeople,
  },
];

const EMPTY_PAGE = { results: [], total: 0, pages: 1 };

function formatDate(value) {
  return value ? new Date(value).toLocaleDateString() : "";
}

function AdminRow({ image, title, meta, children, actions }) {
  return (
    <li className="admin-row">
      {image && (
        <img
          className="admin-row-image"
          src={optimizedImageUrl(image, 160)}
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
        />
      )}
      <div className="admin-row-body">
        <p className="admin-row-title">{title}</p>
        <p className="admin-row-meta">{meta}</p>
        {children}
      </div>
      <div className="admin-row-actions">{actions}</div>
    </li>
  );
}

function AdminPanel({ viewerUid }) {
  const { deleteItinerary } = useItineraries();

  const [tabKey, setTabKey] = useState("reported");
  const [draft, setDraft] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  // Bumped after every change so the list and totals load again.
  const [version, setVersion] = useState(0);

  const [summary, setSummary] = useState(null);
  const [data, setData] = useState(EMPTY_PAGE);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [denied, setDenied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");

  const tab = TABS.find((item) => item.key === tabKey);

  useEffect(() => {
    let ignore = false;

    getAdminSummary()
      .then((response) => {
        if (!ignore) setSummary(response.data);
      })
      .catch((summaryError) => console.error("Error loading totals:", summaryError));

    return () => {
      ignore = true;
    };
  }, [version]);

  useEffect(() => {
    let ignore = false;
    const { load } = TABS.find((item) => item.key === tabKey);

    const loadPage = async () => {
      setLoading(true);
      setError("");

      try {
        const response = await load({ q: q || undefined, page });
        if (ignore) return;
        // Deleting the last item on the last page leaves that page empty.
        if (page > response.data.pages) setPage(response.data.pages);
        else setData(response.data);
      } catch (loadError) {
        console.error("Error loading admin list:", loadError);
        if (ignore) return;
        setData(EMPTY_PAGE);
        if (loadError.response?.status === 403) setDenied(true);
        else setError("Couldn't load this list. Please try again.");
      } finally {
        if (!ignore) setLoading(false);
      }
    };

    loadPage();

    return () => {
      ignore = true;
    };
  }, [tabKey, q, page, version]);

  const openTab = (key) => {
    if (key === tabKey) return;
    setTabKey(key);
    setData(EMPTY_PAGE);
    setLoading(true);
    setDraft("");
    setQ("");
    setPage(1);
    setActionError("");
  };

  const handleSearch = (e) => {
    e.preventDefault();
    setQ(draft.trim());
    setPage(1);
  };

  const run = async (question, action) => {
    if (question && !window.confirm(question)) return;

    setBusy(true);
    setActionError("");

    try {
      await action();
    } catch (runError) {
      console.error("Admin action failed:", runError);
      setActionError(
        runError.response?.data?.message || "That didn't work. Please try again."
      );
    } finally {
      setBusy(false);
      setVersion((current) => current + 1);
    }
  };

  const removeTrip = async (id) => {
    if (!(await deleteItinerary(id))) throw new Error("Trip was not deleted");
  };

  const renderTrip = (trip) => {
    const name = trip.author?.name || "TripFork traveler";
    return (
      <AdminRow
        key={trip._id}
        image={trip.image}
        title={<Link to={`/itinerary/${trip._id}`}>{trip.title}</Link>}
        meta={
          <>
            {trip.destination} · by <Link to={`/u/${trip.ownerUid}`}>{name}</Link> ·{" "}
            {formatDate(trip.createdAt)}
          </>
        }
        actions={
          <>
            {tabKey === "reported" && (
              <button type="button" disabled={busy} onClick={() => run("", () => keepTrip(trip._id))}>
                <Check size={14} /> Keep
              </button>
            )}
            {tabKey === "hidden" ? (
              <button type="button" disabled={busy} onClick={() => run("", () => restoreTrip(trip._id))}>
                <RotateCcw size={14} /> Restore
              </button>
            ) : (
              <button type="button" disabled={busy} onClick={() => run("", () => hideTrip(trip._id))}>
                <EyeOff size={14} /> Hide
              </button>
            )}
            <button
              type="button"
              className="admin-danger"
              disabled={busy}
              onClick={() =>
                run(`Delete "${trip.title}" for good? This can't be undone.`, () =>
                  removeTrip(trip._id)
                )
              }
            >
              <Trash2 size={14} /> Delete
            </button>
          </>
        }
      >
        {trip.reports && (
          <>
            <p className="admin-report-count">
              <Flag size={13} aria-hidden="true" /> {trip.reportCount} report
              {trip.reportCount !== 1 ? "s" : ""}
              {trip.reportCount > trip.reports.length && ` (newest ${trip.reports.length} shown)`}
            </p>
            <ul className="admin-reports">
              {trip.reports.map((report) => (
                <li key={report._id}>
                  <strong>{reportReasonLabel(report.reason)}</strong>
                  {report.details && <p className="admin-row-text">{report.details}</p>}
                  <p className="admin-row-meta">
                    from{" "}
                    <Link to={`/u/${report.reporterUid}`}>
                      {report.reporterName || "TripFork traveler"}
                    </Link>{" "}
                    · {formatDate(report.date)}
                  </p>
                </li>
              ))}
            </ul>
          </>
        )}
      </AdminRow>
    );
  };

  const renderMessage = (item) => (
    <AdminRow
      key={item._id}
      title={item.name}
      meta={
        <>
          {item.email || "No email left"} · {formatDate(item.date)}
        </>
      }
      actions={
        <>
          {item.email && (
            <a href={`mailto:${item.email}?subject=${encodeURIComponent("Your message to TripFork")}`}>
              <Mail size={14} /> Reply
            </a>
          )}
          <button
            type="button"
            className="admin-danger"
            disabled={busy}
            onClick={() =>
              run("Delete this message for good? This can't be undone.", () =>
                deleteAdminMessage(item._id)
              )
            }
          >
            <Trash2 size={14} /> Delete
          </button>
        </>
      }
    >
      <p className="admin-row-text">{item.message}</p>
    </AdminRow>
  );

  const renderReview = (review) => (
    <AdminRow
      key={review._id}
      title={review.username || "Anonymous"}
      meta={
        <>
          <Star size={13} className="star-icon" fill="var(--star)" />{" "}
          {Number(review.rating).toFixed(1)} on{" "}
          <Link to={`/itinerary/${review.tripId}`}>{review.tripTitle}</Link> ·{" "}
          {formatDate(review.date)}
        </>
      }
      actions={
        <button
          type="button"
          className="admin-danger"
          disabled={busy}
          onClick={() =>
            run("Delete this review for good? This can't be undone.", () =>
              deleteCommentFromItinerary(review.tripId, review._id)
            )
          }
        >
          <Trash2 size={14} /> Delete
        </button>
      }
    >
      <p className="admin-row-text">{review.text}</p>
    </AdminRow>
  );

  const renderPerson = (person) => {
    const name = person.name || "TripFork traveler";
    return (
      <AdminRow
        key={person.uid}
        image={person.image}
        title={<Link to={`/u/${person.uid}`}>{name}</Link>}
        meta={
          <>
            {person.blocked && <strong className="admin-blocked">Blocked · </strong>}
            {person.publicTrips} public trip{person.publicTrips !== 1 ? "s" : ""} · joined{" "}
            {formatDate(person.joined)}
          </>
        }
        actions={
          person.uid === viewerUid ? (
            <span className="admin-row-meta">You</span>
          ) : person.blocked ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => run("", () => unblockPerson(person.uid))}
            >
              <UserCheck size={14} /> Unblock
            </button>
          ) : (
            <button
              type="button"
              className="admin-danger"
              disabled={busy}
              onClick={() =>
                run(
                  `Block ${name}? They won't be able to post, and their public trips will be hidden. Their reviews stay up until you delete them.`,
                  () => blockPerson(person.uid)
                )
              }
            >
              <Ban size={14} /> Block
            </button>
          )
        }
      />
    );
  };

  const renderItem =
    { messages: renderMessage, reviews: renderReview, people: renderPerson }[tabKey] || renderTrip;

  if (denied) {
    return <p className="public-hint">This page is only for TripFork admins.</p>;
  }

  return (
    <>
      <div className="filters admin-tabs">
        {TABS.map((item) => (
          <button
            key={item.key}
            type="button"
            className={item.key === tabKey ? "filter-active" : ""}
            aria-pressed={item.key === tabKey}
            onClick={() => openTab(item.key)}
          >
            {item.label}
            {summary?.[item.count] != null && ` (${summary[item.count].toLocaleString()})`}
          </button>
        ))}
      </div>

      <form className="search-panel-row admin-search" onSubmit={handleSearch}>
        <label className="search-panel-input">
          <Search size={18} />
          <input
            type="search"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={tab.search}
            aria-label={tab.search}
          />
        </label>
        <button type="submit" className="search-panel-submit">
          Search
        </button>
      </form>

      {actionError && <p className="form-error">{actionError}</p>}
      {error && <p className="form-error">{error}</p>}

      {data.results.length > 0 ? (
        <ul className="admin-list" aria-busy={loading}>
          {data.results.map(renderItem)}
        </ul>
      ) : loading ? (
        <p>Loading...</p>
      ) : (
        !error && <p className="public-hint">{tab.empty}</p>
      )}

      {data.pages > 1 && (
        <div className="pagination">
          <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)}>
            Previous
          </button>
          <span>
            Page {page} of {data.pages}
          </span>
          <button type="button" disabled={page >= data.pages} onClick={() => setPage(page + 1)}>
            Next
          </button>
        </div>
      )}
    </>
  );
}

function Admin() {
  const { user, authReady, signInWithGoogle } = useAuth();

  usePageMeta("Admin | TripFork");

  return (
    <div className="page">
      <header className="page-head">
        <h1>Admin</h1>
        <p>Check reported trips and messages, hide or delete trips and reviews, and block people who misuse TripFork.</p>
      </header>

      {!authReady ? null : user ? (
        <AdminPanel key={user.uid} viewerUid={user.uid} />
      ) : (
        <button type="button" className="btn-signin" onClick={signInWithGoogle}>
          Sign in with Google
        </button>
      )}
    </div>
  );
}

export default Admin;
