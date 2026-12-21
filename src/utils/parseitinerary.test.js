import assert from "node:assert/strict";
import test from "node:test";
import { linesFromText, parseItinerary } from "./parseitinerary.js";
import { linesFromItems } from "./pdflines.js";
import { removePrivate } from "./privatedetails.js";

const parse = (text) => parseItinerary(linesFromText(text));

test("fills in the trip details and sorts each day into fields", () => {
  const trip = parse(`5 Days in Tokyo, Japan
Total budget: $1,450

Day 1: Arrival
• Flight UA837 to Narita
• Check in at Nui Hostel
• Dinner at Ichiran Ramen
Day 2
• Visit Senso-ji temple
Hotel: Nui Hostel
Notes: Buy a Suica card`);

  assert.equal(trip.title, "5 Days in Tokyo, Japan");
  assert.equal(trip.destination, "Tokyo, Japan");
  assert.equal(trip.cost, "1450");
  assert.deepEqual(trip.days, [
    {
      activities: "Arrival",
      restaurants: "Dinner at Ichiran Ramen",
      transit: "Flight UA837 to Narita",
      hotel: "Check in at Nui Hostel",
      other: "",
    },
    {
      activities: "Visit Senso-ji temple",
      restaurants: "",
      transit: "",
      hotel: "Nui Hostel",
      other: "Buy a Suica card",
    },
  ]);
});

test("uses dates as days, but not date ranges", () => {
  const trip = parse(`Lisbon Trip
May 4 - May 7, 2026
Monday, May 4
9:00 AM Tram 28 ride
Tuesday, May 5
Belem Tower
4 May 2026
Castle at sunset`);

  assert.equal(trip.days.length, 2);
  assert.match(trip.days[0].activities, /Castle at sunset/);
  assert.equal(trip.days[1].activities, "Belem Tower");
});

test("covers day ranges and keeps gaps in the numbering", () => {
  const trip = parse("Day 1\nLouvre\nDays 3-4: Nice\nBeach");
  assert.equal(trip.days.length, 4);
  assert.equal(trip.days[1].activities, "");
  assert.equal(trip.days[2].activities, "Nice\nBeach");
  assert.equal(trip.days[3].activities, "Nice");
});

test("keeps text after the last day out of the plan", () => {
  const trip = parse("Day 1\nLouvre\nPacking list\nUmbrella");
  assert.equal(trip.days[0].activities, "Louvre");
  assert.deepEqual(trip.leftovers, ["Packing list", "Umbrella"]);
});

test("puts everything in one day when there are no day headings", () => {
  const trip = parse("Peru\nMachu Picchu at sunrise\nBus to Cusco");
  assert.equal(trip.foundDays, false);
  assert.equal(trip.days.length, 1);
  assert.equal(trip.days[0].transit, "Bus to Cusco");
});

test("leaves the cost blank when it isn't in dollars", () => {
  const trip = parse("Rome Trip\nTotal cost: €1,800\nDay 1\nColosseum");
  assert.equal(trip.cost, "");
  assert.equal(trip.otherCurrency, true);
});

test("reads a table with a column per field", () => {
  const item = (str, x, y, width = str.length * 5) => ({ str, width, transform: [10, 0, 0, 10, x, y] });
  const lines = linesFromItems(
    [
      item("Day", 50, 700), item("Activities", 100, 700), item("Food", 300, 700), item("Confirmation", 420, 700),
      item("1", 50, 670), item("Colosseum and a long walk past the", 100, 676), item("Da Enzo", 300, 676), item("QX81ZZ", 420, 676),
      item("Trevi Fountain", 100, 664),
      item("2", 50, 640), item("Vatican Museums", 100, 640), item("Pizzarium", 300, 640),
    ],
    1
  );
  const trip = parseItinerary(lines);
  assert.equal(trip.days.length, 2);
  assert.equal(trip.days[0].activities, "Colosseum and a long walk past the Trevi Fountain");
  assert.equal(trip.days[0].restaurants, "Da Enzo");
  assert.equal(trip.days[1].restaurants, "Pizzarium");
  assert.doesNotMatch(JSON.stringify(trip), /QX81ZZ/);
});

test("removes private details", () => {
  const cases = [
    ["Flight UA837, Confirmation: K7Q2ZP", "Flight UA837"],
    ["Booking reference ABCDEF", ""],
    ["Passport number: 561234987", ""],
    ["Nui Hostel, door code: 4482", "Nui Hostel"],
    ["WiFi password: sunny123", ""],
    ["Hostel +81 3 6240 9854", "Hostel"],
    ["Write to jane@example.com", "Write to"],
    ["Passenger: Jane Smith", ""],
    ["https://www.airbnb.com/trips/1?code=SECRET", "https://www.airbnb.com/trips/1"],
  ];
  cases.forEach(([before, after]) => assert.equal(removePrivate(before).text, after));
});

test("leaves ordinary text alone", () => {
  [
    "Reservation required at the museum",
    "Book tickets online",
    "Ticket office opens at 9:00",
    "Hotel Artemide, Via Nazionale 22, 00184 Rome",
    "2026-05-04 10:00 Train to Porto",
    "Reservation at Sukiyabashi for 7 PM",
    "Ticket prices are around 2500 yen",
    "Guests: 2",
    "Visa 90-day limit",
  ].forEach((text) => assert.equal(removePrivate(text).text, text));
});
