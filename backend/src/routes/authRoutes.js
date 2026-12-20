const router = require("express").Router();
const { register, login, me, updateProfile, forgotPassword, resetPassword } = require("../controllers/authController");
const { authenticate } = require("../middleware/authMiddleware");

router.post("/register", register);
router.post("/login", login);
router.post("/forgot-password", forgotPassword);
router.post("/reset-password/:token", resetPassword);
router.get("/me", authenticate, me);
router.put("/profile", authenticate, updateProfile);

module.exports = router;
