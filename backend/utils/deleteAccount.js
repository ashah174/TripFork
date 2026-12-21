const Follow = require("../models/Follow");
const Itinerary = require("../models/Itinerary");
const Report = require("../models/Report");
const User = require("../models/User");

// Permanently removes a person's trips, reviews, favorites, follows, reports
// and profile. Safe to run again if it stops partway: the profile goes last.
//
// Copies other travelers made of their trips stay, and so do photo files on
// Cloudinary, which those copies may still use.
//
// A blocked person's account ID stays marked as blocked, without their name or
// photo, so deleting an account isn't a way around a block. Resolves with
// { blocked }.
async function deleteAccount(uid) {
  const tripIds = await Itinerary.find({ ownerUid: uid }).distinct("_id");
  await Report.deleteMany({ $or: [{ reporterUid: uid }, { trip: { $in: tripIds } }] });
  await Itinerary.deleteMany({ ownerUid: uid });

  // timestamps: false, so other people's trips don't look freshly edited.
  await Itinerary.updateMany(
    { "comments.ownerUid": uid },
    { $pull: { comments: { ownerUid: uid } } },
    { timestamps: false }
  );
  await Itinerary.updateMany(
    { favoritedBy: uid },
    { $pull: { favoritedBy: uid } },
    { timestamps: false }
  );
  await Follow.deleteMany({ $or: [{ follower: uid }, { followee: uid }] });

  const blockedUser = await User.findOneAndUpdate(
    { uid, blocked: true },
    { $unset: { name: "", image: "", preferences: "" } }
  );
  if (!blockedUser) await User.deleteOne({ uid });

  return { blocked: !!blockedUser };
}

module.exports = { deleteAccount };
