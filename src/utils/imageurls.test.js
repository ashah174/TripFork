import assert from "node:assert/strict";
import { test } from "node:test";
import { injectMeta, tripMeta } from "../../api/_lib/meta.js";
import { toHeroTrip } from "./herotrip.js";
import { DEFAULT_TRIP_IMAGE, heroImageProps } from "./imageurls.js";

const COVER = "https://res.cloudinary.com/demo/image/upload/v1/cover.jpg";

test("hero photos come in several sizes when the host can resize them", () => {
  const { src, srcSet } = heroImageProps(COVER);
  assert.match(src, /c_limit,w_1920\/v1\/cover\.jpg$/);
  assert.match(srcSet, /w_640\/v1\/cover\.jpg 640w/);
});

test("hero photos from other sites are used as they are", () => {
  assert.deepEqual(heroImageProps("https://example.com/a.jpg"), { src: "https://example.com/a.jpg" });
});

test("a trip page preloads its cover, but not the stock photo", () => {
  const shell = "<head><title>TripFork</title></head>";
  const page = (image) => injectMeta(shell, tripMeta({ _id: "1", title: "Trip", image }));

  assert.match(page(COVER), /<link rel="preload" as="image"[^>]+imagesrcset="[^"]+640w/);
  assert.doesNotMatch(page(DEFAULT_TRIP_IMAGE), /rel="preload"/);
});

test("the hero's copy of a trip leaves out review text and day plans", () => {
  const trip = toHeroTrip({
    _id: "1",
    comments: [{ rating: 5, text: "Great", ownerUid: "u" }],
    days: [{ photos: [COVER], activities: "Museum" }, {}],
  });
  assert.deepEqual(trip.comments, [{ rating: 5 }]);
  assert.deepEqual(trip.days, [{ photos: [COVER] }, { photos: [] }]);
});
