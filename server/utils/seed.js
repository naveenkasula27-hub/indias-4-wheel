require('dotenv').config();
const bcrypt = require('bcryptjs');
const connectDB = require('../db');
const Admin = require('../models/Admin');
const Car = require('../models/Car');
const { SAMPLE_CARS } = require('./sampleCars');

async function run() {
  await connectDB();

  const email = (process.env.ADMIN_EMAIL || 'owner@indias4wheel.com').toLowerCase();
  let admin = await Admin.findOne({ email });
  if (!admin) {
    const passwordHash = await bcrypt.hash(process.env.ADMIN_PASSWORD || 'ChangeThisPassword123', 10);
    admin = await Admin.create({ email, passwordHash, name: 'Owner', isDemo: false });
    console.log(`Admin created: ${email}`);
  } else {
    console.log('Admin already exists, skipping.');
  }

  const count = await Car.countDocuments({ owner: admin._id });
  if (count === 0) {
    await Car.insertMany(SAMPLE_CARS.map((c) => ({ ...c, owner: admin._id })));
    console.log(`Seeded ${SAMPLE_CARS.length} cars.`);
  } else {
    console.log('Cars already exist, skipping seed.');
  }

  process.exit(0);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
