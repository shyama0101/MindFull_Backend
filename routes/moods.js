const router = require("express").Router();
const auth = require("../middleware/auth");
const c = require("../controllers/moodController");

router.use(auth);
router.route("/").post(c.create).get(c.list);
router.delete("/:id", c.remove);

module.exports = router;
