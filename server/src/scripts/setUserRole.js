require("dotenv").config();
const mongoose = require("mongoose");
const User = require("../models/User");

async function main() {
  const [email, role] = process.argv.slice(2);
  if (!email || !["student", "expert", "admin"].includes(role)) {
    console.error("Usage: npm run set-user-role -- <email> <student|expert|admin>");
    process.exitCode = 1;
    return;
  }
  if (!process.env.MONGODB_URI) {
    console.error("MONGODB_URI is required");
    process.exitCode = 1;
    return;
  }

  await mongoose.connect(process.env.MONGODB_URI);
  const user = await User.findOneAndUpdate(
    { email: email.trim().toLowerCase() },
    { $set: { role } },
    { new: true, runValidators: true }
  ).select("name email role");
  if (!user) {
    console.error("User not found. Register the account before assigning a role.");
    process.exitCode = 1;
    return;
  }
  console.log(`Set ${user.email} role to ${user.role}`);
}

main()
  .catch((error) => {
    console.error("Could not update user role:", error.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
