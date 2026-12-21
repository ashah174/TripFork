// Keep the keys and the length limit in sync with backend/models/Report.js.
export const REPORT_REASONS = [
  { key: "spam", label: "Spam or advertising" },
  { key: "inappropriate", label: "Inappropriate or offensive" },
  { key: "misleading", label: "Fake or misleading" },
  { key: "private", label: "Shares someone's private information" },
  { key: "other", label: "Something else" },
];

export const MAX_REPORT_DETAILS = 500;

export function reportReasonLabel(key) {
  return REPORT_REASONS.find((reason) => reason.key === key)?.label || "Something else";
}
