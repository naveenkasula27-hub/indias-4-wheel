const Admin = require('../models/Admin');

// The public website (home, inventory, insurance, sell-car valuation, etc.)
// always shows the real business owner's data, never a demo sandbox's.
// Cached per warm serverless instance — an admin's isDemo status essentially
// never changes after signup, so this is safe to hold for the process lifetime.
let cachedId = null;

async function getPrimaryAdminId() {
  if (cachedId) return cachedId;
  const admin = (await Admin.findOne({ isDemo: { $ne: true } }).sort({ createdAt: 1 }))
    || (await Admin.findOne().sort({ createdAt: 1 }));
  cachedId = admin ? admin._id : null;
  return cachedId;
}

module.exports = { getPrimaryAdminId };
