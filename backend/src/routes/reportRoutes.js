const router = require("express").Router();
const { authenticate, authorize } = require("../middleware/authMiddleware");
const report = require("../controllers/reportController");

router.use(authenticate);
router.get("/stats", authorize("ADMIN"), report.stats);
router.get("/my", report.listMyReports);
router.post("/", report.createReport);
router.get("/", authorize("ADMIN"), report.listReports);
router.get("/:id", report.getReport);
router.put("/:id", authorize("USER"), report.updateReport);
router.delete("/:id", report.deleteReport);
router.patch("/:id/status", authorize("ADMIN"), report.updateStatus);

module.exports = router;
