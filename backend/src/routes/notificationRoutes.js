const router = require("express").Router();
const { authenticate } = require("../middleware/authMiddleware");
const notification = require("../controllers/notificationController");

router.use(authenticate);
router.get("/", notification.listNotifications);
router.patch("/read-all", notification.markAllRead);
router.patch("/:id/read", notification.markRead);

module.exports = router;
