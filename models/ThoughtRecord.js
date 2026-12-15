const mongoose = require("mongoose");

const schema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    situation: { type: String, required: true, maxlength: 1500 },
    thought: { type: String, required: true, maxlength: 1500 },
    emotion: { type: String, default: "", maxlength: 200 },
    evidenceFor: { type: String, default: "", maxlength: 1500 },
    evidenceAgainst: { type: String, default: "", maxlength: 1500 },
    balanced: { type: String, required: true, maxlength: 1500 },
    action: { type: String, default: "", maxlength: 1500 }
  },
  { timestamps: true }
);

module.exports = mongoose.model("ThoughtRecord", schema);
