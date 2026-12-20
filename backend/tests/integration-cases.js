const request = require("supertest");
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const app = require("../src/app");
const User = require("../src/models/User");
const WasteReport = require("../src/models/WasteReport");
const Notification = require("../src/models/Notification");
const { sendPasswordReset } = require("../src/services/emailService");
const { resetAdminPassword, TARGET_EMAIL } = require("../src/scripts/resetAdminPassword");

jest.setTimeout(30000);

let userToken;
let adminToken;
let reportId;

beforeAll(async () => {
  process.env.JWT_SECRET = "test-secret-that-is-long-enough";
  await mongoose.connect(process.env.TEST_MONGO_URI || "mongodb://127.0.0.1:27017/smart_waste_test", {
    serverSelectionTimeoutMS: 5000
  });
});

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

beforeEach(async () => {
  await Promise.all([User.deleteMany(), WasteReport.deleteMany(), Notification.deleteMany()]);
  const user = await request(app).post("/api/auth/register").send({
    name: "Test User", email: "user@example.com", password: "password123", confirmPassword: "password123"
  });
  userToken = user.body.data.token;
  const admin = await User.create({ name:"Admin", email:"admin@example.com", password:"password123", role:"ADMIN" });
  const login = await request(app).post("/api/auth/login").send({ email: admin.email, password:"password123" });
  adminToken = login.body.data.token;
});

test("registration creates a USER and rejects role escalation", async () => {
  const response = await request(app).post("/api/auth/register").send({
    name:"Other", email:"other@example.com", password:"password123", confirmPassword:"password123", role:"ADMIN"
  });
  expect(response.status).toBe(201);
  expect(response.body.data.user.role).toBe("USER");
});

test("login and JWT authentication work", async () => {
  const response = await request(app).get("/api/auth/me").set("Authorization", `Bearer ${userToken}`);
  expect(response.status).toBe(200);
  expect(response.body.success).toBe(true);
});

test("admin password reset updates only the existing target Admin", async () => {
  const originalPassword = process.env.ADMIN_PASSWORD;
  process.env.ADMIN_PASSWORD = "replacement-password-123";
  const target = await User.create({
    name: "Target Admin",
    email: TARGET_EMAIL,
    password: "old-password-123",
    role: "ADMIN"
  });
  const other = await User.create({
    name: "Other User",
    email: "other-user@example.com",
    password: "other-password-123",
    role: "USER"
  });

  await resetAdminPassword();

  const updatedTarget = await User.findOne({ email: TARGET_EMAIL }).select("+password");
  const unchangedOther = await User.findOne({ email: other.email }).select("+password");
  expect(await updatedTarget.comparePassword("replacement-password-123")).toBe(true);
  expect(await updatedTarget.comparePassword("old-password-123")).toBe(false);
  expect(await unchangedOther.comparePassword("other-password-123")).toBe(true);
  expect(updatedTarget._id.toString()).toBe(target._id.toString());

  if (originalPassword === undefined) delete process.env.ADMIN_PASSWORD;
  else process.env.ADMIN_PASSWORD = originalPassword;
});

test("admin password reset rejects a target account that is not an Admin", async () => {
  const originalPassword = process.env.ADMIN_PASSWORD;
  process.env.ADMIN_PASSWORD = "replacement-password-123";
  const target = await User.create({
    name: "Non Admin",
    email: TARGET_EMAIL,
    password: "old-password-123",
    role: "USER"
  });

  await expect(resetAdminPassword()).rejects.toThrow("is not an Admin");

  const unchanged = await User.findOne({ email: TARGET_EMAIL }).select("+password");
  expect(await unchanged.comparePassword("old-password-123")).toBe(true);
  expect(unchanged._id.toString()).toBe(target._id.toString());

  if (originalPassword === undefined) delete process.env.ADMIN_PASSWORD;
  else process.env.ADMIN_PASSWORD = originalPassword;
});

test("legacy lowercase admin role is normalized and can authenticate", async () => {
  await User.collection.insertOne({
    name:"Legacy Admin", email:"legacy-admin@example.com",
    password:await bcrypt.hash("password123", 12),
    role:"admin", createdAt:new Date(), updatedAt:new Date()
  });
  const login = await request(app).post("/api/auth/login").send({
    email:"legacy-admin@example.com", password:"password123"
  });
  expect(login.status).toBe(200);
  expect(login.body.data.user.role).toBe("ADMIN");
  const accounts = await request(app).get("/api/admin/accounts")
    .set("Authorization", `Bearer ${login.body.data.token}`);
  expect(accounts.status).toBe(200);
});

test("current password is required before password change", async () => {
  const response = await request(app).put("/api/auth/profile").set("Authorization", `Bearer ${userToken}`).send({
    newPassword:"newpassword123", confirmPassword:"newpassword123"
  });

  test("forgot-password returns a generic response for an unknown email", async () => {
    const response = await request(app).post("/api/auth/forgot-password").send({ email:"unknown@example.com" });
    expect(response.status).toBe(200);
    expect(response.body.message).toContain("If an account exists");
  });

  test("password reset email service can deliver a message through a configured transport", async () => {
    let sent;
    await sendPasswordReset("user@example.com", "http://localhost:5176/reset-password/test", {
      sendMail: async (options) => {
        sent = options;
        return { accepted: [options.to] };
      }
    });
    expect(sent.to).toBe("user@example.com");
    expect(sent.subject.toLowerCase()).toContain("reset");
    expect(sent.text).toContain("15 minutes");
  });

  test("forgot-password returns a clear service error when SMTP is missing", async () => {
    const keys = ["SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASS"];
    const saved = {};
    keys.forEach((key) => { saved[key] = process.env[key]; delete process.env[key]; });
    const response = await request(app).post("/api/auth/forgot-password").send({ email:"user@example.com" });
    keys.forEach((key) => { if (saved[key] !== undefined) process.env[key] = saved[key]; });
    expect(response.status).toBe(503);
    expect(response.body.error.code).toBe("EMAIL_SERVICE_UNAVAILABLE");
    expect(response.body.message).toContain("SMTP_HOST");
    expect(response.body.message).toContain("backend environment");
  });

  test("invalid reset token is rejected", async () => {
    const response = await request(app).post("/api/auth/reset-password/not-a-valid-token").send({
      password:"newpassword123", confirmPassword:"newpassword123"
    });
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("INVALID_RESET_TOKEN");
  });

  test("reset-password accepts a valid secure token and invalidates it", async () => {
    const plainToken = "test-reset-token";
    const user = await User.findOne({ email:"user@example.com" }).select("+resetPasswordToken +resetPasswordExpires");
    user.resetPasswordToken = crypto.createHash("sha256").update(plainToken).digest("hex");
    user.resetPasswordExpires = new Date(Date.now() + 15 * 60 * 1000);
    await user.save();
    const response = await request(app).post(`/api/auth/reset-password/${plainToken}`).send({
      password:"newpassword123", confirmPassword:"newpassword123"
    });
    expect(response.status).toBe(200);
    const reused = await request(app).post(`/api/auth/reset-password/${plainToken}`).send({
      password:"anotherpassword123", confirmPassword:"anotherpassword123"
    });
    expect(reused.status).toBe(400);
    const login = await request(app).post("/api/auth/login").send({
      email:"user@example.com", password:"newpassword123"
    });
    expect(login.status).toBe(200);
  });
  expect(response.status).toBe(422);
  expect(response.body.error.code).toBe("VALIDATION_ERROR");
});

test("user can create, list, update and delete an eligible report", async () => {
  const created = await request(app).post("/api/reports").set("Authorization", `Bearer ${userToken}`).send({
    area:"Central", landmark:"Market", description:"Garbage pile near the market", wasteType:"Plastic"
  });
  expect(created.status).toBe(201);
  reportId = created.body.data._id;
  const listed = await request(app).get("/api/reports/my?page=1&limit=10").set("Authorization", `Bearer ${userToken}`);
  expect(listed.body.data).toHaveLength(1);
  expect(listed.body.pagination.totalItems).toBe(1);
  const updated = await request(app).put(`/api/reports/${reportId}`).set("Authorization", `Bearer ${userToken}`).send({ area:"New Central" });
  expect(updated.status).toBe(200);
  const deleted = await request(app).delete(`/api/reports/${reportId}`).set("Authorization", `Bearer ${userToken}`);
  expect(deleted.status).toBe(200);
});

test("admin can transition status and notification is created", async () => {
  const created = await request(app).post("/api/reports").set("Authorization", `Bearer ${userToken}`).send({
    area:"East", landmark:"School", description:"Overflowing household waste", wasteType:"Household"
  });

  test("public report submission creates an administrator notification", async () => {
    const second = await request(app).post("/api/admin/accounts").set("Authorization", `Bearer ${adminToken}`).send({
      name:"Second Admin", email:"second-admin@example.com",
      temporaryPassword:"temporary123", confirmPassword:"temporary123"
    });
    const admins = await User.find({ role: { $in:["ADMIN","admin"] } });
    const created = await request(app).post("/api/reports").set("Authorization", `Bearer ${userToken}`).send({
      area:"Central", landmark:"Library", description:"Garbage near the public library", wasteType:"Other"
    });

    test("existing admin can create another admin and public user cannot", async () => {
      const created = await request(app).post("/api/admin/accounts").set("Authorization", `Bearer ${adminToken}`).send({
        name:"Second Admin", email:"second-admin@example.com",
        temporaryPassword:"temporary123", confirmPassword:"temporary123"
      });
      expect(created.status).toBe(201);
      expect(created.body.data.admin.role).toBe("ADMIN");
      expect(created.body.data.admin.password).toBeUndefined();
      const listed = await request(app).get("/api/admin/accounts").set("Authorization", `Bearer ${adminToken}`);
      expect(listed.status).toBe(200);
      expect(listed.body.data.some(admin => admin.email === "second-admin@example.com")).toBe(true);
      expect(listed.body.data.every(admin => admin.password === undefined)).toBe(true);
      const duplicate = await request(app).post("/api/admin/accounts").set("Authorization", `Bearer ${adminToken}`).send({
        name:"Duplicate", email:"second-admin@example.com",
        temporaryPassword:"temporary123", confirmPassword:"temporary123"
      });
      expect(duplicate.status).toBe(409);
      const forbidden = await request(app).post("/api/admin/accounts").set("Authorization", `Bearer ${userToken}`).send({
        name:"Unauthorized", email:"unauthorized@example.com",
        temporaryPassword:"temporary123", confirmPassword:"temporary123"
      });
      expect(forbidden.status).toBe(403);
    });

    test("admins can deactivate and reactivate independent admin accounts", async () => {
      const created = await request(app).post("/api/admin/accounts").set("Authorization", `Bearer ${adminToken}`).send({
        name:"Second Admin", email:"second-admin@example.com",
        temporaryPassword:"temporary123", confirmPassword:"temporary123"
      });

      test("inactive administrators do not receive report notifications", async () => {
        const created = await request(app).post("/api/admin/accounts").set("Authorization", `Bearer ${adminToken}`).send({
          name:"Second Admin", email:"second-admin@example.com",
          temporaryPassword:"temporary123", confirmPassword:"temporary123"
        });
        await request(app).patch(`/api/admin/accounts/${created.body.data.admin.id}/status`).set("Authorization", `Bearer ${adminToken}`).send({ isActive:false });
        const report = await request(app).post("/api/reports").set("Authorization", `Bearer ${userToken}`).send({
          area:"Central", landmark:"Library", description:"Garbage near the public library", wasteType:"Other"
        });
        const secondAdmin = await User.findOne({ email:"second-admin@example.com" });
        const notification = await Notification.findOne({ user: secondAdmin._id, report: report.body.data._id });
        expect(notification).toBeNull();
      });
      const id = created.body.data.admin.id;
      const deactivated = await request(app).patch(`/api/admin/accounts/${id}/status`).set("Authorization", `Bearer ${adminToken}`).send({ isActive:false });
      expect(deactivated.status).toBe(200);
      const loginDenied = await request(app).post("/api/auth/login").send({
        email:"second-admin@example.com", password:"temporary123"
      });
      expect(loginDenied.status).toBe(403);
      const reactivated = await request(app).patch(`/api/admin/accounts/${id}/status`).set("Authorization", `Bearer ${adminToken}`).send({ isActive:true });
      expect(reactivated.status).toBe(200);
      const loginAllowed = await request(app).post("/api/auth/login").send({
        email:"second-admin@example.com", password:"temporary123"
      });
      expect(loginAllowed.status).toBe(200);
    });

    test("the last active administrator cannot be deactivated", async () => {
      const created = await request(app).post("/api/admin/accounts").set("Authorization", `Bearer ${adminToken}`).send({
        name:"Second Admin", email:"second-admin@example.com",
        temporaryPassword:"temporary123", confirmPassword:"temporary123"
      });
      const secondId = created.body.data.admin.id;
      await request(app).patch(`/api/admin/accounts/${secondId}/status`).set("Authorization", `Bearer ${adminToken}`).send({ isActive:false });
      const mainAdmin = await User.findOne({ email:"admin@example.com" });
      const blocked = await request(app).patch(`/api/admin/accounts/${mainAdmin._id}/status`).set("Authorization", `Bearer ${adminToken}`).send({ isActive:false });
      expect(blocked.status).toBe(409);
      expect(blocked.body.error.code).toBe("LAST_ACTIVE_ADMIN");
    });
    expect(created.status).toBe(201);
    const notifications = await Notification.find({ report: created.body.data._id });
    expect(notifications).toHaveLength(2);
    expect(notifications.map(item => item.user.toString()).sort()).toEqual(admins.map(item => item._id.toString()).sort());
    expect(notifications.every(item => item.message.includes("submitted"))).toBe(true);
    expect(second.status).toBe(201);
  });

  test("administrator can submit a report and it appears in all reports", async () => {
    const created = await request(app).post("/api/reports").set("Authorization", `Bearer ${adminToken}`).send({
      area:"Municipal", landmark:"Office", description:"Waste near the municipal office", wasteType:"Construction"
    });
    expect(created.status).toBe(201);
    const listed = await request(app).get("/api/reports").set("Authorization", `Bearer ${adminToken}`);
    expect(listed.body.data.some(report => report._id === created.body.data._id)).toBe(true);
    expect(listed.body.data.find(report => report._id === created.body.data._id).reportedBy.role).toBe("ADMIN");
  });
  reportId = created.body.data._id;
  const status = await request(app).patch(`/api/reports/${reportId}/status`).set("Authorization", `Bearer ${adminToken}`).send({ status:"In Progress" });
  expect(status.status).toBe(200);
  const notifications = await request(app).get("/api/notifications").set("Authorization", `Bearer ${userToken}`);
  expect(notifications.body.data).toHaveLength(1);
});

test("ordinary user cannot access admin report list", async () => {
  const response = await request(app).get("/api/reports").set("Authorization", `Bearer ${userToken}`);
  expect(response.status).toBe(403);
});

test("user cannot access another user's report", async () => {
  const other = await request(app).post("/api/auth/register").send({
    name:"Other", email:"other@example.com", password:"password123", confirmPassword:"password123"
  });
  const created = await request(app).post("/api/reports").set("Authorization", `Bearer ${other.body.data.token}`).send({
    area:"North", landmark:"Library", description:"Waste outside the library", wasteType:"Other"
  });
  const response = await request(app).get(`/api/reports/${created.body.data._id}`).set("Authorization", `Bearer ${userToken}`);
  expect(response.status).toBe(403);
});

test("status transitions cannot skip or revert", async () => {
  const created = await request(app).post("/api/reports").set("Authorization", `Bearer ${userToken}`).send({
    area:"West", landmark:"Park", description:"Waste beside the park", wasteType:"Plastic"
  });
  const first = await request(app).patch(`/api/reports/${created.body.data._id}/status`).set("Authorization", `Bearer ${adminToken}`).send({ status:"In Progress" });
  const invalid = await request(app).patch(`/api/reports/${created.body.data._id}/status`).set("Authorization", `Bearer ${adminToken}`).send({ status:"Reported" });
  expect(first.status).toBe(200);
  expect(invalid.status).toBe(409);
});

test("deleting a report preserves a notification snapshot", async () => {
  const created = await request(app).post("/api/reports").set("Authorization", `Bearer ${userToken}`).send({
    area:"South", landmark:"Station", description:"Waste near the station", wasteType:"Household"
  });
  await request(app).patch(`/api/reports/${created.body.data._id}/status`).set("Authorization", `Bearer ${adminToken}`).send({ status:"In Progress" });
  await request(app).delete(`/api/reports/${created.body.data._id}`).set("Authorization", `Bearer ${adminToken}`);
  const notifications = await request(app).get("/api/notifications").set("Authorization", `Bearer ${userToken}`);
  expect(notifications.body.data[0].report).toBeNull();
  expect(notifications.body.data[0].reportId).toBe(created.body.data.reportId);
  expect(notifications.body.data[0].message).toContain("deleted");
});

test("report search and pagination metadata work", async () => {
  for (const area of ["Chennai Central", "Mumbai"]) {
    await request(app).post("/api/reports").set("Authorization", `Bearer ${userToken}`).send({
      area, landmark:"Main", description:"Waste at a test location", wasteType:"Plastic"
    });
  }
  const response = await request(app).get("/api/reports/my?search=Chennai&page=1&limit=1").set("Authorization", `Bearer ${userToken}`);
  expect(response.status).toBe(200);
  expect(response.body.data).toHaveLength(1);
  expect(response.body.pagination.totalItems).toBe(1);
});

test("health endpoint returns 503 when database is unavailable", async () => {
  await mongoose.disconnect();
  const response = await request(app).get("/api/health");
  expect(response.status).toBe(503);
  await mongoose.connect(process.env.TEST_MONGO_URI || "mongodb://127.0.0.1:27017/smart_waste_test", {
    serverSelectionTimeoutMS: 5000
  });

  test("CORS allows the configured local frontend origin", async () => {
    const response = await request(app)
      .get("/api/health")
      .set("Origin", "http://localhost:5176");
    expect(response.status).toBe(200);
    expect(response.headers["access-control-allow-origin"]).toBe("http://localhost:5176");
  });
});
