const mongoose = require("mongoose");

const schema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    items: {
      type: [String],
      validate: [(v) => v.length === 3, "Exactly three grateful items are required"]
    },
    win: { type: String, required: true, maxlength: 1000 },
    intention: { type: String, required: true, maxlength: 1000 }
  },
  { timestamps: true }
);

module.exports = mongoose.model("GratitudeEntry", schema);
