import { useEffect } from "react";

// The <head> tags a page can set. index.html (and the server for trip pages)
// already contains each of them, so they are updated in place and restored
// when the page goes away, never duplicated.
const TAGS = [
  ["name", "description", "description"],
  ["property", "og:title", "title"],
  ["property", "og:description", "description"],
  ["name", "twitter:title", "title"],
  ["name", "twitter:description", "description"],
];

// Sets the browser title and meta description while a page is showing, so a
// shared link or search result describes the page rather than the whole site.
// Pass a falsy title to leave the tags alone (e.g. while a page is loading).
export function usePageMeta(title, description) {
  useEffect(() => {
    if (!title) return undefined;

    const previousTitle = document.title;
    document.title = title;

    const values = { title, description };
    const restores = TAGS.filter(([, , key]) => values[key]).map(([attr, name, key]) => {
      let meta = document.head.querySelector(`meta[${attr}="${name}"]`);
      const created = !meta;
      if (created) {
        meta = document.createElement("meta");
        meta.setAttribute(attr, name);
        document.head.appendChild(meta);
      }
      const previous = meta.getAttribute("content");
      meta.setAttribute("content", values[key]);
      return () => (created ? meta.remove() : meta.setAttribute("content", previous));
    });

    return () => {
      document.title = previousTitle;
      restores.forEach((restore) => restore());
    };
  }, [title, description]);
}
