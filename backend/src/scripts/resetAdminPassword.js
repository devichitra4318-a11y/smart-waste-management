require("dotenv").config({ quiet: true });
const mongoose = require("mongoose");
const User = require("../models/User");

const TARGET_EMAIL = "thendral@gmail.com";

async function resetAdminPassword() {
  const password = process.env.ADMIN_PASSWORD;
  if (!password) {
    throw new Error("ADMIN_PASSWORD is required in backend/.env");
  }

  const admin = await User.findOne({ email: TARGET_EMAIL });
  if (!admin) {
    throw new Error(`No account exists for ${TARGET_EMAIL}`);
  }
  if (admin.role.toUpperCase() !== "ADMIN") {
    throw new Error(`The account for ${TARGET_EMAIL} is not an Admin`);
  }

  admin.password = password;
  await admin.save();
}

async function run() {
  try {
    if (!process.env.MONGO_URI) {
      throw new Error("MONGO_URI is required in backend/.env");
    }
    await mongoose.connect(process.env.MONGO_URI);
    await resetAdminPassword();
    console.log(`Admin password reset successfully for ${TARGET_EMAIL}`);
  } catch (error) {
    console.error(`Admin password reset failed: ${error.message}`);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

function printUsage() {
  console.log("Usage: npm run reset:admin-password -w backend -- --confirm");
  console.log("Uses ADMIN_PASSWORD from backend/.env and resets only thendral@gmail.com.");
}

if (require.main === module) {
  const args = process.argv.slice(2);
  if (args.length === 1 && args[0] === "--help") {
    printUsage();
  } else if (args.length === 1 && args[0] === "--confirm") {
    run();
  } else {
    console.error("Reset aborted. Use --confirm to execute, or --help for usage.");
    printUsage();
    process.exitCode = 1;
  }
}

module.exports = { resetAdminPassword, run, TARGET_EMAIL };
