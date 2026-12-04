const mongoose = require('mongoose');

const adminSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true },
    // Only set for admins who signed up via mobile OTP with no email yet.
    phone: { type: String, default: null },
    passwordHash: { type: String, default: null },
    name: { type: String, default: 'Owner' },
    // true for every self-serve signup/OTP account (Upwork/portfolio
    // visitors trying the dashboard). Their data (cars, leads, etc.) lives
    // in their own private sandbox and never appears on the public site —
    // see utils/primaryAdmin.js. The real business owner account (created
    // via utils/createAdmin.js or utils/seed.js) is the only one with
    // isDemo: false, and its data is what the public site shows.
    isDemo: { type: Boolean, default: false },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Admin', adminSchema);
