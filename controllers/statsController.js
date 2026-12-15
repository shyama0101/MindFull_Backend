const MoodEntry = require("../models/MoodEntry");
const ThoughtRecord = require("../models/ThoughtRecord");
const GratitudeEntry = require("../models/GratitudeEntry");
const DistortionEntry = require("../models/DistortionEntry");
const { MOODS } = MoodEntry;

function key(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

exports.dashboard = async (req, res, next) => {
  try {
    const uid = req.user._id;
    const [moods, thoughts, gratitude, distortions] = await Promise.all([
      MoodEntry.find({ user: uid }).sort({ dateKey: -1 }),
      ThoughtRecord.countDocuments({ user: uid }),
      GratitudeEntry.countDocuments({ user: uid }),
      DistortionEntry.countDocuments({ user: uid })
    ]);

    const days = new Set(moods.map((m) => m.dateKey));
    const today = new Date();

    // current streak (counts from today, or yesterday if today isn't logged yet)
    let streak = 0;
    const cursor = new Date(today);
    if (!days.has(key(cursor))) cursor.setDate(cursor.getDate() - 1);
    while (days.has(key(cursor))) { streak++; cursor.setDate(cursor.getDate() - 1); }

    let week = 0, month = 0;
    for (let i = 0; i < 30; i++) {
      const d = new Date(today); d.setDate(d.getDate() - i);
      if (days.has(key(d))) { month++; if (i < 7) week++; }
    }

    const distribution = Object.fromEntries(MOODS.map((m) => [m, 0]));
    moods.forEach((m) => { distribution[m.mood]++; });

    const todayEntry = moods.find((m) => m.dateKey === key(today)) || null;
    const calendar = moods.map((m) => ({ date: m.dateKey, mood: m.mood, rating: m.rating }));

    res.json({
      todayMood: todayEntry ? todayEntry.mood : null,
      streak,
      totalSessions: moods.length + thoughts + gratitude + distortions,
      weekDays: week,
      monthDays: month,
      distribution,
      calendar,
      counts: { mood: moods.length, thought: thoughts, gratitude, distortion: distortions }
    });
  } catch (err) { next(err); }
};

// Combined, searchable history across all entry types
exports.history = async (req, res, next) => {
  try {
    const uid = req.user._id;
    const { type = "all", mood, search = "" } = req.query;
    const want = (t) => type === "all" || type === t;
    const out = [];

    if (want("mood")) {
      const q = { user: uid }; if (mood) q.mood = mood;
      (await MoodEntry.find(q)).forEach((e) => out.push({
        id: e._id, type: "mood", date: e.createdAt,
        title: `Mood check-in - ${e.mood}`, detail: e.note || `Stress: ${e.stress}`
      }));
    }
    if (!mood) {
      if (want("thought")) (await ThoughtRecord.find({ user: uid })).forEach((e) => out.push({
        id: e._id, type: "thought", date: e.createdAt, title: "Thought record", detail: e.situation
      }));
      if (want("gratitude")) (await GratitudeEntry.find({ user: uid })).forEach((e) => out.push({
        id: e._id, type: "gratitude", date: e.createdAt, title: "Gratitude journal", detail: e.items.join(", ")
      }));
      if (want("distortion")) (await DistortionEntry.find({ user: uid })).forEach((e) => out.push({
        id: e._id, type: "distortion", date: e.createdAt,
        title: `Distortion checked - ${e.pattern}`, detail: e.ownAlt || "No alternative written."
      }));
    }

    const s = String(search).toLowerCase();
    const result = out
      .filter((e) => !s || `${e.title} ${e.detail}`.toLowerCase().includes(s))
      .sort((a, b) => new Date(b.date) - new Date(a.date));
    res.json(result);
  } catch (err) { next(err); }
};
