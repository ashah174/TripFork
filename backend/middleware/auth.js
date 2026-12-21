const jwt = require("jsonwebtoken");
const jwksClient = require("jwks-rsa");
const { isAdminUser } = require("../config/admins");
const User = require("../models/User");

const FIREBASE_PROJECT_ID = process.env.FIREBASE_PROJECT_ID || "travelez-9c5ba";

const client = jwksClient({
  jwksUri:
    "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com",
  cache: true,
  rateLimit: true,
});

function getSigningKey(header, callback) {
  client.getSigningKey(header.kid, (error, key) => {
    if (error) return callback(error);
    callback(null, key.getPublicKey());
  });
}

function verifyIdToken(token) {
  return new Promise((resolve, reject) => {
    jwt.verify(
      token,
      getSigningKey,
      {
        algorithms: ["RS256"],
        audience: FIREBASE_PROJECT_ID,
        issuer: `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`,
      },
      (error, decoded) => {
        if (error) return reject(error);
        resolve(decoded);
      }
    );
  });
}

function toRequestUser(decoded) {
  return {
    uid: decoded.sub,
    email: decoded.email || null,
    emailVerified: decoded.email_verified === true,
    name: decoded.name,
    picture: decoded.picture,
    // When they last signed in with Google, in seconds.
    signedInAt: decoded.auth_time || 0,
  };
}

async function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : null;

  if (!token) {
    return res.status(401).json({ message: "Missing or invalid Authorization header" });
  }

  try {
    const decoded = await verifyIdToken(token);

    req.user = toRequestUser(decoded);

    next();
  } catch {
    res.status(401).json({ message: "Invalid or expired token" });
  }
}

async function optionalAuth(req, res, next) {
  const authHeader = req.headers.authorization || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : null;

  if (!token) {
    req.user = null;
    return next();
  }

  try {
    const decoded = await verifyIdToken(token);

    req.user = decoded.sub ? toRequestUser(decoded) : null;
  } catch {
    req.user = null;
  }

  next();
}

function requireAdmin(req, res, next) {
  if (!isAdminUser(req.user)) {
    return res.status(403).json({ message: "Admin access required" });
  }

  next();
}

// Stops accounts an admin has blocked from posting or changing anything.
// Use after requireAuth.
async function requireNotBlocked(req, res, next) {
  try {
    const blocked = await User.exists({ uid: req.user.uid, blocked: true });

    if (blocked && !isAdminUser(req.user)) {
      return res.status(403).json({
        message: "Your account has been blocked from posting on TripFork.",
      });
    }

    next();
  } catch (error) {
    console.error("Error checking account status:", error);
    res.status(500).json({ message: "Error checking your account" });
  }
}

module.exports = { requireAuth, optionalAuth, requireAdmin, requireNotBlocked };
