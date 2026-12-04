const express = require('express');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const Admin = require('../models/Admin');
const OtpCode = require('../models/OtpCode');
const { requireAuth } = require('../middleware/auth');
const { seedDemoDataForAdmin } = require('../utils/seedDemoData');

const router = express.Router();

function signAdminToken(admin) {
  return jwt.sign({ id: admin._id, email: admin.email, type: 'admin' }, process.env.JWT_SECRET, { expiresIn: '7d' });
}

function adminPayload(admin) {
  return { email: admin.email, name: admin.name, isDemo: !!admin.isDemo };
}

router.post('/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ error: 'Email and password required' });

  const admin = await Admin.findOne({ email: email.toLowerCase() });
  if (!admin || !admin.passwordHash) return res.status(401).json({ error: 'Invalid credentials' });

  const ok = await bcrypt.compare(password, admin.passwordHash);
  if (!ok) return res.status(401).json({ error: 'Invalid credentials' });

  res.json({ token: signAdminToken(admin), admin: adminPayload(admin) });
});

// Self-serve signup — always creates a demo (sandboxed) admin account. Used
// by people evaluating the product (e.g. from an Upwork listing) who want
// to try the real dashboard without the business owner's own data.
router.post('/signup', async (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password) return res.status(400).json({ error: 'Name, email and password are required' });
  if (password.length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters' });

  const existing = await Admin.findOne({ email: email.toLowerCase() });
  if (existing) return res.status(409).json({ error: 'An account with this email already exists' });

  const passwordHash = await bcrypt.hash(password, 10);
  const admin = await Admin.create({ email: email.toLowerCase(), passwordHash, name, isDemo: true });
  await seedDemoDataForAdmin(admin._id);

  res.status(201).json({ token: signAdminToken(admin), admin: adminPayload(admin) });
});

// Mobile OTP — also always a demo account. A returning OTP user (same
// phone) logs back into the same sandbox instead of getting a new one.
router.post('/otp/request', async (req, res) => {
  const { phone } = req.body;
  if (!phone || !/^[0-9]{10}$/.test(phone)) {
    return res.status(400).json({ error: 'Enter a valid 10-digit mobile number' });
  }

  const code = String(crypto.randomInt(100000, 999999));
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000);
  await OtpCode.findOneAndUpdate({ phone }, { code, expiresAt }, { upsert: true });

  const devMode = !process.env.SMS_PROVIDER_API_KEY;
  res.json({ ok: true, expiresInMinutes: 10, ...(devMode && { devOtp: code }) });
});

router.post('/otp/verify', async (req, res) => {
  const { phone, code } = req.body;
  if (!phone || !code) return res.status(400).json({ error: 'Phone and code are required' });

  const record = await OtpCode.findOne({ phone, code });
  if (!record) return res.status(401).json({ error: 'Incorrect code' });
  if (record.expiresAt < new Date()) return res.status(401).json({ error: 'This code has expired — request a new one' });
  await OtpCode.deleteOne({ _id: record._id });

  let admin = await Admin.findOne({ phone });
  if (!admin) {
    const placeholderEmail = `otp_${phone}@demo.indias4wheel.com`;
    const passwordHash = await bcrypt.hash(crypto.randomBytes(16).toString('hex'), 10);
    admin = await Admin.create({ email: placeholderEmail, phone, passwordHash, name: 'Demo Owner', isDemo: true });
    await seedDemoDataForAdmin(admin._id);
  }

  res.json({ token: signAdminToken(admin), admin: adminPayload(admin) });
});

router.put('/change-password', requireAuth, async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  if (!currentPassword || !newPassword) return res.status(400).json({ error: 'Current and new password required' });
  if (newPassword.length < 8) return res.status(400).json({ error: 'New password must be at least 8 characters' });

  const admin = await Admin.findById(req.admin.id);
  if (!admin || !admin.passwordHash) return res.status(404).json({ error: 'Admin not found' });

  const ok = await bcrypt.compare(currentPassword, admin.passwordHash);
  if (!ok) return res.status(401).json({ error: 'Current password is incorrect' });

  admin.passwordHash = await bcrypt.hash(newPassword, 10);
  await admin.save();
  res.json({ ok: true });
});

module.exports = router;
