const router = require("express").Router();
const mongoose = require("mongoose");
const { success, errorResponse } = require("../utils/api");

router.get("/", (req, res) => {
  if (mongoose.connection.readyState !== 1) {
    return errorResponse(res, 503, "Server is unhealthy", "DATABASE_UNAVAILABLE");
  }
  return success(res, 200, "Server is healthy", { status: "ok", database: "connected" });
});

module.exports = router;
