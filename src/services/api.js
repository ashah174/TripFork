import axios from "axios";
import { auth } from "../firebase";

const API = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "https://travelez-8rz7.onrender.com/api",
});

API.interceptors.request.use(async (config) => {
  if (auth.currentUser) {
    const token = await auth.currentUser.getIdToken();
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

export const getItineraries = () => API.get("/itineraries");
export const getMyItineraries = () => API.get("/itineraries/mine");
export const getFavoriteItineraries = () => API.get("/itineraries/favorites");
// params: { q, tags, minCost, maxCost, minDays, maxDays, sort, page, limit }
// Resolves with { results, total, page, pages }.
export const searchItineraries = (params) =>
  API.get("/itineraries/search", { params });
export const copyItinerary = (id) => API.post(`/itineraries/${id}/copy`);
export const getItineraryById = (id) => API.get(`/itineraries/${id}`);
// The Home hero's trip, or null if it's private or deleted. Asks the site's own
// cached copy first (api/featured.js), which is quick even when the backend
// isn't. That copy doesn't exist in local development, so use the backend then.
export async function getFeaturedTrip(id) {
  try {
    const response = await fetch("/api/featured");
    if (response.status === 404) return null;
    const trip = response.ok ? await response.json() : null;
    if (trip?._id === id) return trip;
  } catch {
    // Not available; use the backend.
  }

  try {
    return (await getItineraryById(id)).data;
  } catch (error) {
    if (error.response?.status === 404) return null;
    throw error;
  }
}
export const createItinerary = (data) => API.post("/itineraries", data);
export const updateItinerary = (id, data) => API.put(`/itineraries/${id}`, data);
export const deleteItinerary = (id) => API.delete(`/itineraries/${id}`);
export const favoriteItinerary = (id) => API.post(`/itineraries/${id}/favorite`);
export const unfavoriteItinerary = (id) => API.delete(`/itineraries/${id}/favorite`);
export const addCommentToItinerary = (id, data) =>
  API.post(`/itineraries/${id}/comments`, data);
export const updateCommentOnItinerary = (id, commentId, data) =>
  API.put(`/itineraries/${id}/comments/${commentId}`, data);
export const deleteCommentFromItinerary = (id, commentId) =>
  API.delete(`/itineraries/${id}/comments/${commentId}`);
export const updateItineraryPrivacy = (id, isPublic) =>
  API.put(`/itineraries/${id}`, { isPublic });

// data: { reason, details }. Only admins see reports.
export const reportItinerary = (id, data) => API.post(`/itineraries/${id}/report`, data);

export const getMyProfile = () => API.get("/users/me");
export const updateMyProfile = (data) => API.put("/users/me", data);
export const deleteMyAccount = () => API.delete("/users/me");
export const syncMyProfile = () => API.post("/users/me/sync");
export const getUserProfile = (uid) => API.get(`/users/${encodeURIComponent(uid)}`);
export const followUser = (uid) => API.post(`/users/${encodeURIComponent(uid)}/follow`);
export const unfollowUser = (uid) =>
  API.delete(`/users/${encodeURIComponent(uid)}/follow`);
export const getFollowing = () => API.get("/users/me/following");
export const getFeed = (limit = 6) => API.get("/itineraries/feed", { params: { limit } });
export const getTagCounts = () => API.get("/itineraries/tags");
// Resolves with { lat, lng, label }; 404 when the place can't be found.
export const geocodePlace = (q, near) => API.get("/geocode", { params: { q, near } });

// data: { name, email, message, leaveBlank }. Works signed out.
export const sendContactMessage = (data) => API.post("/contact", data);

// Admin only. params: { q, page } plus { status: "public" | "hidden" } for trips.
export const getAdminSummary = () => API.get("/admin/summary");
export const getAdminTrips = (params) => API.get("/admin/trips", { params });
export const getAdminReports = (params) => API.get("/admin/reports", { params });
export const getAdminMessages = (params) => API.get("/admin/messages", { params });
export const deleteAdminMessage = (id) => API.delete(`/admin/messages/${id}`);
export const getAdminReviews = (params) => API.get("/admin/reviews", { params });
export const getAdminPeople = (params) => API.get("/admin/people", { params });
export const hideTrip = (id) => API.post(`/admin/trips/${id}/hide`);
export const keepTrip = (id) => API.post(`/admin/trips/${id}/keep`);
export const restoreTrip = (id) => API.post(`/admin/trips/${id}/restore`);
export const blockPerson = (uid) =>
  API.post(`/admin/people/${encodeURIComponent(uid)}/block`);
export const unblockPerson = (uid) =>
  API.post(`/admin/people/${encodeURIComponent(uid)}/unblock`);

export default API;
