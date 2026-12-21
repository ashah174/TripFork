// The parts of a trip the Home hero shows, so it loads and saves less.
export function toHeroTrip(trip) {
  return {
    _id: trip._id,
    title: trip.title,
    image: trip.image,
    isPublic: trip.isPublic,
    author: trip.author && { uid: trip.author.uid, name: trip.author.name },
    comments: (trip.comments || []).map(({ rating }) => ({ rating })),
    days: (trip.days || []).map(({ photos }) => ({ photos: photos || [] })),
  };
}

const TRIP_KEY = "tripfork:hero-trip";
const PHOTO_KEY = "tripfork:hero-photo:";

// Storage can be full or turned off. The hero then just loads as if it were
// the first visit.
function read(key) {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null;
  }
}

function write(key, value) {
  try {
    if (value) localStorage.setItem(key, JSON.stringify(value));
    else localStorage.removeItem(key);
  } catch {
    // Nothing to do.
  }
}

// The featured trip from the last visit, shown while the current one loads.
export function savedHeroTrip(id) {
  const trip = read(TRIP_KEY);
  return trip?._id === id ? trip : null;
}

export function saveHeroTrip(trip) {
  write(TRIP_KEY, trip && toHeroTrip(trip));
}

// The photo picked for a trip last time, if it still has the same photos.
export function savedHeroPhoto(tripId, photosKey) {
  const saved = read(PHOTO_KEY + tripId);
  return saved?.photosKey === photosKey ? saved.url : null;
}

export function saveHeroPhoto(tripId, photosKey, url) {
  write(PHOTO_KEY + tripId, { photosKey, url });
}
