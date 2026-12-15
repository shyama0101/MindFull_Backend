const mongoose = require("mongoose");

const MOODS = ["Happy", "Calm", "Neutral", "Sad", "Angry", "Anxious", "Tired"];

const moodSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    dateKey: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ }, // YYYY-MM-DD
    mood: { type: String, enum: MOODS, required: true },
    rating: { type: Number, min: 1, max: 5, required: true },
    stress: { type: String, enum: ["Low", "Medium", "High"], required: true },
    note: { type: String, default: "", maxlength: 1000 }
  },
  { timestamps: true }
);

// One mood entry per user per day
moodSchema.index({ user: 1, dateKey: 1 }, { unique: true });

module.exports = mongoose.model("MoodEntry", moodSchema);
module.exports.MOODS = MOODS;
