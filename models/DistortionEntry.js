const mongoose = require("mongoose");

const PATTERNS = [
  "All-or-Nothing Thinking",
  "Overgeneralization",
  "Catastrophizing",
  "Mind Reading",
  "Personalization",
  "Emotional Reasoning",
  "Fortune Telling"
];

const schema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    pattern: { type: String, enum: PATTERNS, required: true },
    ownAlt: { type: String, default: "", maxlength: 1500 }
  },
  { timestamps: true }
);

module.exports = mongoose.model("DistortionEntry", schema);
module.exports.PATTERNS = PATTERNS;
