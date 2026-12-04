const Car = require('../models/Car');
const Lead = require('../models/Lead');
const TestDrive = require('../models/TestDrive');
const ContactMessage = require('../models/ContactMessage');
const InsuranceRequest = require('../models/InsuranceRequest');
const { SAMPLE_CARS } = require('./sampleCars');

// Gives a brand-new demo admin (self-signup / OTP) a populated-looking
// sandbox the moment they log in, so every dashboard tab has something to
// show instead of a wall of empty states. None of this touches, or is
// visible from, the real public site — see utils/primaryAdmin.js.
async function seedDemoDataForAdmin(ownerId) {
  const cars = await Car.insertMany(SAMPLE_CARS.map((c) => ({ ...c, owner: ownerId })));

  await Lead.create({
    owner: ownerId,
    name: 'Rahul Verma', phone: '9811122233', email: 'rahul.verma@example.com',
    city: 'Delhi NCR', brand: 'Maruti Suzuki', model: 'Swift', year: 2019, km: 38000,
    fuel: 'Petrol', owners: 1, valuation: 520000, status: 'new',
  });

  await TestDrive.create({
    owner: ownerId,
    name: 'Ananya Rao', phone: '9900011122',
    carId: cars[0]._id, carName: cars[0].name, status: 'new',
  });

  await ContactMessage.create({
    owner: ownerId,
    name: 'Imran Shaikh', email: 'imran.shaikh@example.com',
    message: 'Hi, do you offer home delivery for cars purchased outside the city?',
    status: 'new',
  });

  await InsuranceRequest.create({
    owner: ownerId,
    requestCode: `INS-DEMO-${Date.now().toString().slice(-6)}`,
    name: 'Priya Nair', email: 'priya.nair@example.com', phone: '9845566778',
    registrationNumber: 'KA01AB1234', status: 'new',
  });
}

module.exports = { seedDemoDataForAdmin };
