// Reads a comma-separated environment variable, so an admin can be added on the
// server without putting their details in this public repository.
function envList(name) {
  return (process.env[name] || "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
}

// This repository is public, so list admins by Firebase UID (the last part of
// their public profile link, /u/<uid>) and keep email addresses out of it.
const ADMIN_UIDS = [
  "TojXdbSulsb9HsC1mwBMUGzKbK33", // Site owner
  ...envList("ADMIN_UIDS"),
];

const ADMIN_EMAILS = envList("ADMIN_EMAILS");

function isAdminEmail(email) {
  return !!email && ADMIN_EMAILS.includes(email);
}

function isAdminUser(user) {
  if (!user) return false;
  // An email only counts once Google has verified it belongs to this account.
  return (
    (user.emailVerified === true && isAdminEmail(user.email)) ||
    (!!user.uid && ADMIN_UIDS.includes(user.uid))
  );
}

module.exports = { ADMIN_EMAILS, ADMIN_UIDS, isAdminEmail, isAdminUser };
