// Image addresses only, with no browser or build settings, so the server
// functions in api/ can use the same ones as the pages.

export const DEFAULT_TRIP_IMAGE =
  "https://images.unsplash.com/photo-1476514525535-07fb3b4ae5f1";

// Returns a smaller, auto-format version of Cloudinary or Unsplash images for
// display. Other URLs are returned unchanged.
export function optimizedImageUrl(url, width) {
  if (!url) return url;

  if (url.includes("res.cloudinary.com/") && url.includes("/image/upload/")) {
    return url.replace("/image/upload/", `/image/upload/f_auto,q_auto,c_limit,w_${width}/`);
  }

  if (url.startsWith("https://images.unsplash.com/") && !url.includes("?")) {
    return `${url}?auto=format&fit=crop&q=75&w=${width}`;
  }

  return url;
}

const HERO_WIDTHS = [640, 960, 1280, 1920];
// The hero is about as wide as the screen. On taller windows the photo is
// scaled up to fill the height, so it needs more pixels than the width alone.
const HERO_SIZES = "(max-width: 700px) 100vw, max(100vw, min(132vh, 1140px))";

// <img> attributes for a full-width photo, letting the browser pick a size that
// fits the screen. Photos we can't resize only get a src.
export function heroImageProps(url) {
  const src = optimizedImageUrl(url, 1920);
  if (src === url) return { src };

  return {
    srcSet: HERO_WIDTHS.map((width) => `${optimizedImageUrl(url, width)} ${width}w`).join(", "),
    sizes: HERO_SIZES,
    src,
  };
}
