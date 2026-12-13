function parseSender(value) {
  const match = String(value || "").match(/^\s*(.*?)\s*<([^<>]+)>\s*$/);
  if (match) return { name: match[1].replace(/^["']|["']$/g, ""), email: match[2].trim() };
  const email = String(value || "").trim();
  if (!email) {
    const error = new Error("EMAIL_FROM must contain a verified Brevo sender email address.");
    error.status = 503;
    throw error;
  }
  return { email };
}

async function sendPasswordResetEmail(email, token) {
  const apiKey = (process.env.BREVO_API_KEY || "").trim();
  if (!apiKey) {
    const error = new Error("Configure BREVO_API_KEY to send password recovery emails.");
    error.status = 503;
    throw error;
  }
  const clientUrl = (process.env.CLIENT_URL || "").split(",").map((value) => value.trim()).find(Boolean);
  if (!clientUrl) {
    const error = new Error("CLIENT_URL is not configured for password recovery.");
    error.status = 503;
    throw error;
  }

  const resetUrl = `${clientUrl.replace(/\/+$/, "")}/reset-password?token=${encodeURIComponent(token)}`;
  let response;
  try {
    response = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "api-key": apiKey,
        "content-type": "application/json",
        accept: "application/json",
      },
      body: JSON.stringify({
        sender: parseSender(process.env.EMAIL_FROM),
        to: [{ email }],
        subject: "Reset your ScholarEdge password",
        textContent: `Use this secure link to reset your ScholarEdge password. It expires in 30 minutes:\n\n${resetUrl}\n\nIf you did not request this, you can ignore this email.`,
        htmlContent: `<p>Use this secure link to reset your ScholarEdge password. It expires in 30 minutes:</p><p><a href="${resetUrl}">Reset password</a></p><p>If you did not request this, you can ignore this email.</p>`,
      }),
      signal: AbortSignal.timeout(15000),
    });
  } catch (cause) {
    const error = new Error(cause.name === "TimeoutError"
      ? "Brevo password recovery email request timed out."
      : "Could not connect to Brevo to send password recovery email.");
    error.status = 502;
    throw error;
  }
  if (!response.ok) {
    const error = new Error(`Brevo could not send the password recovery email (HTTP ${response.status}).`);
    error.status = 502;
    throw error;
  }
}

module.exports = { sendPasswordResetEmail };
