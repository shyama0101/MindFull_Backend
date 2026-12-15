const express = require("express");
const auth = require("../middleware/auth");
const crud = require("../controllers/crudFactory");
const ThoughtRecord = require("../models/ThoughtRecord");
const GratitudeEntry = require("../models/GratitudeEntry");
const DistortionEntry = require("../models/DistortionEntry");

function build(Model, fields) {
  const r = express.Router();
  const c = crud(Model, fields);
  r.use(auth);
  r.route("/").post(c.create).get(c.list);
  r.delete("/:id", c.remove);
  return r;
}

module.exports = {
  thoughts: build(ThoughtRecord, ["situation", "thought", "emotion", "evidenceFor", "evidenceAgainst", "balanced", "action"]),
  gratitude: build(GratitudeEntry, ["items", "win", "intention"]),
  distortions: build(DistortionEntry, ["pattern", "ownAlt"])
};
