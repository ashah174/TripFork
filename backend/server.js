const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
require("dotenv").config({ path: require("path").join(__dirname, ".env") });

const itineraryRoutes = require("./routes/itineraries");
const userRoutes = require("./routes/users");
const geocodeRoutes = require("./routes/geocode");
const adminRoutes = require("./routes/admin");
const contactRoutes = require("./routes/contact");
const {
  apiLimiter,
  writeLimiter,
  geocodeLimiter,
  contactLimiter,
} = require("./middleware/rateLimit");

const app = express();

// Render (and most hosts) put a proxy in front of the app. Trusting one hop
// lets rate limiting see each visitor's real IP instead of the proxy's.
// Set TRUST_PROXY to the number of proxies if that ever changes.
app.set("trust proxy", Number(process.env.TRUST_PROXY ?? 1));

const allowedOrigins = [
  "http://localhost:5173",
  "https://tripfork-nu.vercel.app",
  "https://tripfork-anoks.vercel.app",
  "https://tripfork-git-main-anoks.vercel.app",
  "https://travelez-nu.vercel.app",
  "https://travelez-anoks.vercel.app",
  "https://travelez-git-main-anoks.vercel.app",
];

if (process.env.FRONTEND_URL) {
  allowedOrigins.push(process.env.FRONTEND_URL);
}

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error("Not allowed by CORS"));
      }
    },
  })
);
app.use(express.json());

app.use("/api", apiLimiter, writeLimiter);
app.use("/api/itineraries", itineraryRoutes);
app.use("/api/users", userRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/geocode", geocodeLimiter, geocodeRoutes);
app.use("/api/contact", contactLimiter, contactRoutes);

app.get("/", (req, res) => {
  res.send("TripFork backend is running");
});

mongoose
  .connect(process.env.MONGO_URI)
  .then(() => {
    console.log("MongoDB connected");
    const port = process.env.PORT || 5001;
    // Render only finds the app if it listens on 0.0.0.0 (all IPv4 addresses).
    app.listen(port, "0.0.0.0", () => {
      console.log(`Server running on port ${port}`);
    });
  })
  .catch((error) => {
    console.error("MongoDB connection error:", error);
  });