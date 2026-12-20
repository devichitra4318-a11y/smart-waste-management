const nodemailer = require("nodemailer");

class EmailConfigurationError extends Error {
  constructor(message = "SMTP configuration is incomplete") {
    super(message);
    this.code = "SMTP_CONFIGURATION_ERROR";
  }
}

class EmailDeliveryError extends Error {
  constructor(message = "Password reset email could not be delivered") {
    super(message);
    this.code = "SMTP_DELIVERY_ERROR";
  }
}

function createTransport() {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS } = process.env;
  if (!SMTP_HOST || !SMTP_PORT || !SMTP_USER || !SMTP_PASS) {
    throw new EmailConfigurationError();
  }
  const port = Number(SMTP_PORT);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new EmailConfigurationError("SMTP_PORT is invalid");
  }
  return nodemailer.createTransport({
    host: SMTP_HOST,
    port,
    secure: port === 465,
    auth: { user: SMTP_USER, pass: SMTP_PASS }
  });
}

async function sendPasswordReset(email, resetUrl, transportOverride) {
  const transporter = transportOverride || createTransport();
  try {
    await transporter.sendMail({
      from: process.env.EMAIL_FROM || process.env.SMTP_USER,
      to: email,
      subject: "Reset your Smart Waste Management password",
      text: `Use this link to reset your password. It expires in 15 minutes:\n\n${resetUrl}`,
      html: `<p>Use this link to reset your password. It expires in 15 minutes.</p><p><a href="${resetUrl}">Reset password</a></p>`
    });
  } catch (error) {
    throw new EmailDeliveryError();
  }
}

module.exports = { sendPasswordReset, createTransport, EmailConfigurationError, EmailDeliveryError };
