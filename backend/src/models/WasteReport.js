const mongoose = require("mongoose");

const statusHistorySchema = new mongoose.Schema({
  status: { type: String, enum: ["Reported", "In Progress", "Collected"], required: true },
  changedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  changedAt: { type: Date, default: Date.now }
}, { _id: false });

const wasteReportSchema = new mongoose.Schema({
  reportId: { type: String, required: true, unique: true, index: true },
  area: { type: String, required: true, trim: true, maxlength: 150 },
  landmark: { type: String, required: true, trim: true, maxlength: 150 },
  description: { type: String, required: true, trim: true, minlength: 10, maxlength: 1000 },
  wasteType: { type: String, enum: ["Household", "Plastic", "Construction", "Other"], required: true },
  status: { type: String, enum: ["Reported", "In Progress", "Collected"], default: "Reported" },
  reportedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  statusHistory: { type: [statusHistorySchema], default: [] }
}, { timestamps: true });

wasteReportSchema.index({ area: "text", landmark: "text", reportId: "text" });

module.exports = mongoose.model("WasteReport", wasteReportSchema);
