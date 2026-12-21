const COST_CATEGORIES = ["activities", "food", "hotel", "transportation", "other"];

function toCents(value) {
  const amount = Number(value);
  return Number.isFinite(amount) && amount > 0 ? Math.round(amount * 100) : 0;
}

// Keeps only known categories with an amount above zero. Returns undefined when
// nothing is filled in, so the trip just has its estimated cost.
function sanitizeCostBreakdown(breakdown) {
  const clean = {};
  COST_CATEGORIES.forEach((category) => {
    const cents = toCents(breakdown?.[category]);
    if (cents > 0) clean[category] = cents / 100;
  });
  return Object.keys(clean).length ? clean : undefined;
}

function sumCostBreakdown(breakdown) {
  return (
    COST_CATEGORIES.reduce((sum, category) => sum + toCents(breakdown?.[category]), 0) / 100
  );
}

module.exports = { COST_CATEGORIES, sanitizeCostBreakdown, sumCostBreakdown };
