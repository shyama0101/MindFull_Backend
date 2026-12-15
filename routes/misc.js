const router = require("express").Router();
const auth = require("../middleware/auth");
const stats = require("../controllers/statsController");
const affirmations = require("../data/affirmations.json");

router.get("/affirmations/random", (req, res) => {
  res.json({ affirmation: affirmations[Math.floor(Math.random() * affirmations.length)] });
});
router.get("/stats/dashboard", auth, stats.dashboard);
router.get("/history", auth, stats.history);

module.exports = router;
