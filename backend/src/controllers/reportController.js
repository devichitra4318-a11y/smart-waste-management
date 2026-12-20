const crypto = require("crypto");
const WasteReport = require("../models/WasteReport");
const Notification = require("../models/Notification");
const User = require("../models/User");
const { success, validationError, errorResponse } = require("../utils/api");

const statuses = ["Reported", "In Progress", "Collected"];
const wasteTypes = ["Household", "Plastic", "Construction", "Other"];

function parseQuery(query) {
  const page = Number(query.page || 1);
  const limit = Number(query.limit || 10);
  const details = [];
  if (!Number.isInteger(page) || page < 1) details.push({ field: "page", message: "Page must be a positive integer" });
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) details.push({ field: "limit", message: "Limit must be between 1 and 100" });
  if (query.status && !statuses.includes(query.status)) details.push({ field: "status", message: "Invalid status" });
  if (query.wasteType && !wasteTypes.includes(query.wasteType)) details.push({ field: "wasteType", message: "Invalid waste type" });
  if (query.order && !["asc", "desc"].includes(query.order)) details.push({ field: "order", message: "Order must be asc or desc" });
  const allowedSort = ["createdAt", "updatedAt", "status", "wasteType", "reportId"];
  if (query.sortBy && !allowedSort.includes(query.sortBy)) details.push({ field: "sortBy", message: "Invalid sort field" });
  if (details.length) return { details };
  return { page, limit, search: query.search?.trim(), status: query.status, wasteType: query.wasteType,
    sortBy: query.sortBy || "createdAt", order: query.order || "desc" };
}

function buildFilter(params, owner) {
  const filter = owner ? { reportedBy: owner } : {};
  if (params.search) {
    const escaped = params.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(escaped, "i");
    filter.$or = [{ reportId: regex }, { area: regex }, { landmark: regex }];
  }
  if (params.status) filter.status = params.status;
  if (params.wasteType) filter.wasteType = params.wasteType;
  return filter;
}

async function listReports(req, res, next) {
  try {
    const params = parseQuery(req.query);
    if (params.details) return validationError(res, params.details);
    const filter = buildFilter(params);
    const [items, totalItems] = await Promise.all([
      WasteReport.find(filter).populate("reportedBy", "name email role").sort({ [params.sortBy]: params.order === "asc" ? 1 : -1 })
        .skip((params.page - 1) * params.limit).limit(params.limit),
      WasteReport.countDocuments(filter)
    ]);
    const totalPages = Math.ceil(totalItems / params.limit);
    return success(res, 200, "Reports retrieved successfully", items, {
      page: params.page, limit: params.limit, totalItems, totalPages,
      hasNextPage: params.page < totalPages, hasPrevPage: params.page > 1
    });
  } catch (error) { next(error); }
}

async function listMyReports(req, res, next) {
  try {
    const params = parseQuery(req.query);
    if (params.details) return validationError(res, params.details);
    const filter = buildFilter(params, req.user._id);
    const [items, totalItems] = await Promise.all([
      WasteReport.find(filter).sort({ [params.sortBy]: params.order === "asc" ? 1 : -1 })
        .skip((params.page - 1) * params.limit).limit(params.limit),
      WasteReport.countDocuments(filter)
    ]);
    const totalPages = Math.ceil(totalItems / params.limit);
    return success(res, 200, "Reports retrieved successfully", items, {
      page: params.page, limit: params.limit, totalItems, totalPages,
      hasNextPage: params.page < totalPages, hasPrevPage: params.page > 1
    });
  } catch (error) { next(error); }
}

async function createReport(req, res, next) {
  try {
    const { area, landmark, description, wasteType } = req.body;
    const details = [];
    if (!area?.trim()) details.push({ field: "area", message: "Area is required" });
    if (!landmark?.trim()) details.push({ field: "landmark", message: "Landmark is required" });
    if (!description || description.trim().length < 10) details.push({ field: "description", message: "Description must contain at least 10 characters" });
    if (!wasteTypes.includes(wasteType)) details.push({ field: "wasteType", message: "Invalid waste type" });
    if (details.length) return validationError(res, details);
    const report = await WasteReport.create({
      reportId: `SWM-${Date.now()}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`,
      area, landmark, description, wasteType, reportedBy: req.user._id,
      statusHistory: [{ status: "Reported", changedBy: req.user._id }]
    });
    if (req.user.role === "USER") {
      const admins = await User.find({
        role: { $in: ["ADMIN", "admin"] },
        isActive: { $ne: false }
      }).select("_id");
      if (admins.length) {
        await Notification.insertMany(admins.map((admin) => ({
          user: admin._id,
          report: report._id,
          reportId: report.reportId,
          message: `A new garbage report ${report.reportId} was submitted by ${req.user.name}.`
        })));
      }
    }
    return success(res, 201, "Report created successfully", report);
  } catch (error) { next(error); }
}

async function getReport(req, res, next) {
  try {
    const report = await WasteReport.findById(req.params.id).populate("reportedBy", "name email role");
    if (!report) return errorResponse(res, 404, "Report not found", "NOT_FOUND");
    if (req.user.role !== "ADMIN" && report.reportedBy._id.toString() !== req.user._id.toString()) {
      return errorResponse(res, 403, "Permission denied", "FORBIDDEN");
    }
    return success(res, 200, "Report retrieved successfully", report);
  } catch (error) { next(error); }
}

async function updateReport(req, res, next) {
  try {
    const report = await WasteReport.findById(req.params.id);
    if (!report) return errorResponse(res, 404, "Report not found", "NOT_FOUND");
    if (report.reportedBy.toString() !== req.user._id.toString()) return errorResponse(res, 403, "Permission denied", "FORBIDDEN");
    if (report.status !== "Reported") return errorResponse(res, 409, "Reported reports can no longer be edited", "CONFLICT");
    const allowed = ["area", "landmark", "description", "wasteType"];
    for (const field of allowed) if (req.body[field] !== undefined) report[field] = req.body[field];
    await report.save();
    return success(res, 200, "Report updated successfully", report);
  } catch (error) { next(error); }
}

async function deleteReport(req, res, next) {
  try {
    const report = await WasteReport.findById(req.params.id);
    if (!report) return errorResponse(res, 404, "Report not found", "NOT_FOUND");
    if (req.user.role !== "ADMIN" && report.reportedBy.toString() !== req.user._id.toString()) return errorResponse(res, 403, "Permission denied", "FORBIDDEN");
    if (req.user.role !== "ADMIN" && report.status !== "Reported") return errorResponse(res, 409, "Reported reports can no longer be deleted", "CONFLICT");
    await Notification.updateMany({ report: report._id }, { $set: { report: null, message: `The associated report ${report.reportId} was deleted.` } });
    await report.deleteOne();
    return success(res, 200, "Report deleted successfully", {});
  } catch (error) { next(error); }
}

async function updateStatus(req, res, next) {
  try {
    const report = await WasteReport.findById(req.params.id);
    if (!report) return errorResponse(res, 404, "Report not found", "NOT_FOUND");
    const current = statuses.indexOf(report.status);
    const nextStatus = statuses.indexOf(req.body.status);
    if (nextStatus !== current + 1) return errorResponse(res, 409, "Invalid status transition", "INVALID_STATUS_TRANSITION");
    report.status = req.body.status;
    report.statusHistory.push({ status: req.body.status, changedBy: req.user._id });
    await report.save();
    await Notification.create({
      user: report.reportedBy, report: report._id, reportId: report.reportId,
      message: `Your report ${report.reportId} is now ${report.status}.`
    });
    return success(res, 200, "Report status updated successfully", report);
  } catch (error) { next(error); }
}

async function stats(req, res, next) {
  try {
    const [total, reported, inProgress, collected, wasteTypesData] = await Promise.all([
      WasteReport.countDocuments(), WasteReport.countDocuments({ status: "Reported" }),
      WasteReport.countDocuments({ status: "In Progress" }), WasteReport.countDocuments({ status: "Collected" }),
      WasteReport.aggregate([{ $group: { _id: "$wasteType", count: { $sum: 1 } } }])
    ]);
    return success(res, 200, "Dashboard statistics retrieved successfully",
      { total, reported, inProgress, collected, wasteTypes: wasteTypesData });
  } catch (error) { next(error); }
}

module.exports = { listReports, listMyReports, createReport, getReport, updateReport, deleteReport, updateStatus, stats };
