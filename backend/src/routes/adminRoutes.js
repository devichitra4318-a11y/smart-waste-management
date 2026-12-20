const router = require("express").Router();
const { authenticate, authorize } = require("../middleware/authMiddleware");
const admin = require("../controllers/adminController");

router.use(authenticate, authorize("ADMIN"));
router.get("/accounts", admin.listAdmins);
router.post("/accounts", admin.createAdmin);
router.patch("/accounts/:id/status", admin.updateAdminStatus);

module.exports = router;
