const MoodEntry = require("../models/MoodEntry");

function localDateKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

exports.create = async (req, res, next) => {
  try {
    const { mood, rating, stress, note, date } = req.body;
    // The client may send its own local date (YYYY-MM-DD) so timezones match the user's day.
    const dateKey = /^\d{4}-\d{2}-\d{2}$/.test(date || "") ? date : localDateKey();

    const exists = await MoodEntry.findOne({ user: req.user._id, dateKey });
    if (exists) return res.status(409).json({ message: "You've already logged a mood for this date" });

    const entry = await MoodEntry.create({
      user: req.user._id, dateKey, mood, rating: Number(rating), stress, note: note || ""
    });
    res.status(201).json(entry);
  } catch (err) { next(err); }
};

exports.list = async (req, res, next) => {
  try {
    const q = { user: req.user._id };
    if (req.query.date) q.dateKey = req.query.date;
    if (req.query.mood) q.mood = req.query.mood;
    const entries = await MoodEntry.find(q).sort({ dateKey: -1 });
    res.json(entries);
  } catch (err) { next(err); }
};

exports.remove = async (req, res, next) => {
  try {
    const deleted = await MoodEntry.findOneAndDelete({ _id: req.params.id, user: req.user._id });
    if (!deleted) return res.status(404).json({ message: "Entry not found" });
    res.json({ message: "Deleted" });
  } catch (err) { next(err); }
};
