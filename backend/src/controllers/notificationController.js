const Notification = require("../models/Notification");
const { success, errorResponse } = require("../utils/api");

async function listNotifications(req, res, next) {
  try {
    const notifications = await Notification.find({ user: req.user._id }).sort({ createdAt: -1 });
    return success(res, 200, "Notifications retrieved successfully", notifications);
  } catch (error) { next(error); }
}

async function markRead(req, res, next) {
  try {
    const notification = await Notification.findOneAndUpdate(
      { _id: req.params.id, user: req.user._id }, { isRead: true }, { new: true }
    );
    if (!notification) return errorResponse(res, 404, "Notification not found", "NOT_FOUND");
    return success(res, 200, "Notification marked as read", notification);
  } catch (error) { next(error); }
}

async function markAllRead(req, res, next) {
  try {
    await Notification.updateMany({ user: req.user._id, isRead: false }, { isRead: true });
    return success(res, 200, "All notifications marked as read", {});
  } catch (error) { next(error); }
}

module.exports = { listNotifications, markRead, markAllRead };
