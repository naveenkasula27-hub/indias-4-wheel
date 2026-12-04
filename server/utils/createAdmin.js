require('dotenv').config();
const bcrypt = require('bcryptjs');
const connectDB = require('../db');
const Admin = require('../models/Admin');

// Creates a new admin owner account, or resets the password of an existing
// one with the same email. Run against a client's MONGODB_URI (set in that
// deployment's .env, or passed inline) when handing over a new site.
//
// Usage:
//   node utils/createAdmin.js --email=owner@client.com --password=SomePass123 --name="Client Name"
//   node utils/createAdmin.js --email=owner@client.com   (generates a random password and prints it)

function parseArgs() {
  const args = {};
  for (const arg of process.argv.slice(2)) {
    const match = arg.match(/^--([^=]+)=(.*)$/);
    if (match) args[match[1]] = match[2];
  }
  return args;
}

function randomPassword(len = 14) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  return Array.from({ length: len }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
}

async function run() {
  const { email, password, name } = parseArgs();
  if (!email) {
    console.error('Usage: node utils/createAdmin.js --email=owner@client.com [--password=...] [--name="Client Name"]');
    process.exit(1);
  }

  const finalPassword = password || randomPassword();
  await connectDB();

  const passwordHash = await bcrypt.hash(finalPassword, 10);
  const existing = await Admin.findOne({ email: email.toLowerCase() });

  if (existing) {
    existing.passwordHash = passwordHash;
    if (name) existing.name = name;
    await existing.save();
    console.log(`Updated existing admin: ${existing.email}`);
  } else {
    await Admin.create({ email: email.toLowerCase(), passwordHash, name: name || 'Owner' });
    console.log(`Created admin: ${email.toLowerCase()}`);
  }

  console.log(`Password: ${finalPassword}`);
  process.exit(0);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
