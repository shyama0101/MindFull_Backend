const router = require("express").Router();
const rateLimit = require("express-rate-limit");
const auth = require("../middleware/auth");
const c = require("../controllers/authController");

const limiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 30, standardHeaders: true, legacyHeaders: false });

router.post("/register", limiter, c.register);
router.post("/login", limiter, c.login);
router.get("/me", auth, c.me);
router.put("/change-password", auth, c.changePassword);

module.exports = router;
