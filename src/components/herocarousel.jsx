import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Star } from "lucide-react";
import { saveHeroPhoto, savedHeroPhoto } from "../utils/herotrip";
import { heroImageProps } from "../utils/images";
import { formatRating, getAverageRating } from "../utils/rating";
import { getTripPhotos, pickMostStrikingPhoto } from "../utils/pickPhoto";

const SLIDE_MS = 6000;
const SWIPE_PX = 40;

// Shows a trip's first photo (or the one picked last time) straight away. Only
// after that does it compare the trip's other photos, and if one is clearly more
// striking, fades it in and remembers it for the next visit.
function HeroPhotos({ tripId, photos, photosKey, hasCover, first }) {
  const [initial] = useState(() => savedHeroPhoto(tripId, photosKey));
  const [settled, setSettled] = useState(false);
  const [better, setBetter] = useState(null);
  const shown = initial || photos[0];
  const needsPick = settled && !initial && photos.length > 1;

  useEffect(() => {
    if (!needsPick) return;

    let ignore = false;

    pickMostStrikingPhoto(JSON.parse(photosKey), hasCover).then((url) => {
      saveHeroPhoto(tripId, photosKey, url);
      if (!ignore) setBetter(url);
    });

    return () => {
      ignore = true;
    };
  }, [needsPick, tripId, photosKey, hasCover]);

  return (
    <>
      <HeroPhoto url={shown} priority={first ? "high" : "auto"} onSettled={() => setSettled(true)} />
      {better && better !== shown && <HeroPhoto url={better} priority="auto" />}
    </>
  );
}

function HeroPhoto({ url, priority, onSettled }) {
  const [loaded, setLoaded] = useState(false);

  return (
    <img
      className={`home-hero-photo ${loaded ? "home-hero-photo--loaded" : ""}`}
      alt=""
      fetchPriority={priority}
      onLoad={() => {
        setLoaded(true);
        onSettled?.();
      }}
      onError={onSettled}
      {...heroImageProps(url)}
    />
  );
}

function HeroSlide({ trip, first }) {
  const photos = getTripPhotos(trip);
  const photosKey = JSON.stringify(photos);

  return (
    <div className="home-hero-slide">
      {photos.length > 0 && (
        <HeroPhotos
          key={photosKey}
          tripId={trip._id}
          photos={photos}
          photosKey={photosKey}
          hasCover={photos[0] === trip.image}
          first={first}
        />
      )}
    </div>
  );
}

// The Home hero: trip photos slide behind content that stays in place, with a
// credit for whichever trip is showing. It advances by itself until the visitor
// uses the dots or swipes, and not at all if they've asked for reduced motion.
function HeroCarousel({ trips, children }) {
  const [index, setIndex] = useState(0);
  const [stopped, setStopped] = useState(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
  const [paused, setPaused] = useState(false);
  const touchStartX = useRef(null);

  const count = trips.length;
  const active = Math.min(index, Math.max(count - 1, 0));
  const trip = trips[active];
  const rating = trip && formatRating(getAverageRating(trip));

  useEffect(() => {
    if (count < 2 || stopped || paused) return;

    const timer = setTimeout(() => setIndex((active + 1) % count), SLIDE_MS);
    return () => clearTimeout(timer);
  }, [active, count, stopped, paused]);

  const showSlide = (next) => {
    setStopped(true);
    setIndex((next + count) % count);
  };

  const handleTouchEnd = (e) => {
    if (touchStartX.current === null || count < 2) return;

    const distance = e.changedTouches[0].clientX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(distance) >= SWIPE_PX) showSlide(active + (distance < 0 ? 1 : -1));
  };

  return (
    <section
      className="home-hero"
      onTouchStart={(e) => {
        touchStartX.current = e.touches[0].clientX;
      }}
      onTouchEnd={handleTouchEnd}
    >
      <div className="home-hero-track" style={{ transform: `translateX(-${active * 100}%)` }}>
        {trips.map((slide, slideIndex) => (
          <HeroSlide key={slide._id} trip={slide} first={slideIndex === 0} />
        ))}
      </div>

      {children}

      {trip && (
        <div
          className="home-hero-meta"
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          onFocus={() => setPaused(true)}
          onBlur={() => setPaused(false)}
        >
          <p className="home-hero-credit">
            {rating && (
              <span className="home-hero-rating">
                <Star size={13} fill="currentColor" /> {rating}
              </span>
            )}
            <span>
              <Link to={`/itinerary/${trip._id}`}>{trip.title}</Link>
              {trip.author?.uid && (
                <>
                  {" "}
                  by{" "}
                  <Link to={`/u/${trip.author.uid}`}>
                    {trip.author.name || "TripFork traveler"}
                  </Link>
                </>
              )}
            </span>
          </p>

          {count > 1 && (
            <div className="home-hero-dots">
              {trips.map((slide, slideIndex) => (
                <button
                  key={slide._id}
                  type="button"
                  className={`home-hero-dot ${slideIndex === active ? "home-hero-dot--active" : ""}`}
                  onClick={() => showSlide(slideIndex)}
                  aria-label={`Show ${slide.title}`}
                  aria-current={slideIndex === active ? "true" : undefined}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}

export default HeroCarousel;
