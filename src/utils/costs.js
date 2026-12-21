// The optional cost categories of a trip, in the order they're shown. The
// backend keeps the same list in backend/utils/costs.js.
export const COST_CATEGORIES = [
  { key: "activities", label: "Activities" },
  { key: "food", label: "Food" },
  { key: "hotel", label: "Hotel" },
  { key: "transportation", label: "Transportation" },
  { key: "other", label: "Other" },
];

function toCents(value) {
  const amount = Number(value);
  return Number.isFinite(amount) && amount > 0 ? Math.round(amount * 100) : 0;
}

// The filled-in categories: [{ key, label, amount, percent }], where percent is
// the share of their total. Empty when the trip only has an estimated cost.
export function getCostItems(breakdown) {
  const items = COST_CATEGORIES.map(({ key, label }) => ({
    key,
    label,
    cents: toCents(breakdown?.[key]),
  })).filter((item) => item.cents > 0);
  const total = items.reduce((sum, item) => sum + item.cents, 0);

  return items.map(({ key, label, cents }) => ({
    key,
    label,
    amount: cents / 100,
    percent: (cents / total) * 100,
  }));
}

// The categories added up, or 0 when none are filled in.
export function sumCosts(breakdown) {
  return getCostItems(breakdown).reduce((sum, item) => sum + toCents(item.amount), 0) / 100;
}

export function formatCost(amount) {
  return `$${Number(amount).toLocaleString()}`;
}
