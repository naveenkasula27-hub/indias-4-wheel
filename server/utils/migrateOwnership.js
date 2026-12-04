require('dotenv').config();
const connectDB = require('../db');
const Admin = require('../models/Admin');
const Car = require('../models/Car');
const Lead = require('../models/Lead');
const TestDrive = require('../models/TestDrive');
const ContactMessage = require('../models/ContactMessage');
const InsuranceRequest = require('../models/InsuranceRequest');
const PriceOverride = require('../models/PriceOverride');
const VariantOverride = require('../models/VariantOverride');

// One-time migration for existing deployments: before this, Car/Lead/etc.
// had no `owner` field at all, and PriceOverride/VariantOverride were
// unique on {brand, model[, variant]} only. This backfills every existing
// record onto the one real business-owner account (marking it isDemo:false)
// and replaces those two unique indexes with ones scoped per-owner, so
// each new demo sign-up can have its own overrides without colliding.
// Safe to run more than once.
async function run() {
  await connectDB();

  const admins = await Admin.find().sort({ createdAt: 1 });
  if (!admins.length) {
    console.error('No admin account exists yet — run utils/seed.js or utils/createAdmin.js first.');
    process.exit(1);
  }

  const primary = admins[0];
  if (primary.isDemo !== false) {
    primary.isDemo = false;
    await primary.save();
  }
  console.log(`Primary (real) admin: ${primary.email}`);

  const collections = [
    { model: Car, name: 'Car' },
    { model: Lead, name: 'Lead' },
    { model: TestDrive, name: 'TestDrive' },
    { model: ContactMessage, name: 'ContactMessage' },
    { model: InsuranceRequest, name: 'InsuranceRequest' },
    { model: PriceOverride, name: 'PriceOverride' },
    { model: VariantOverride, name: 'VariantOverride' },
  ];

  for (const { model, name } of collections) {
    const result = await model.updateMany(
      { $or: [{ owner: null }, { owner: { $exists: false } }] },
      { $set: { owner: primary._id } }
    );
    console.log(`${name}: backfilled ${result.modifiedCount} record(s) onto ${primary.email}`);
  }

  // Drop the old global-unique indexes so two owners can each have an
  // override for the same brand/model without clashing.
  for (const { model, name, oldIndexKey } of [
    { model: PriceOverride, name: 'PriceOverride', oldIndexKey: { brand: 1, model: 1 } },
    { model: VariantOverride, name: 'VariantOverride', oldIndexKey: { brand: 1, model: 1, variant: 1 } },
  ]) {
    try {
      await model.collection.dropIndex(oldIndexKey);
      console.log(`${name}: dropped old global-unique index`);
    } catch (err) {
      if (err.codeName === 'IndexNotFound') {
        console.log(`${name}: old index already gone, skipping`);
      } else {
        throw err;
      }
    }
    await model.syncIndexes();
    console.log(`${name}: synced new owner-scoped index`);
  }

  console.log('Migration complete.');
  process.exit(0);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
