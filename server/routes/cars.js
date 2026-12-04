const express = require('express');
const Car = require('../models/Car');
const { requireAuth } = require('../middleware/auth');
const { listBrands, listModels } = require('../utils/brandCatalog');
const { getPrimaryAdminId } = require('../utils/primaryAdmin');

const router = express.Router();

// Public: browse cars — always the real business owner's listings, never a
// demo sandbox's, regardless of who else has signed up to try the dashboard.
router.get('/', async (req, res) => {
  const { brand, bodyType, fuel, minPrice, maxPrice, q, sort } = req.query;
  const filter = { status: 'available', owner: await getPrimaryAdminId() };
  if (brand) filter.brand = brand;
  if (bodyType) filter.bodyType = bodyType;
  if (fuel) filter.fuel = fuel;
  if (minPrice || maxPrice) filter.price = { ...(minPrice && { $gte: +minPrice }), ...(maxPrice && { $lte: +maxPrice }) };
  if (q) filter.name = { $regex: q, $options: 'i' };

  let sortSpec = { createdAt: -1 };
  if (sort === 'price-asc') sortSpec = { price: 1 };
  if (sort === 'price-desc') sortSpec = { price: -1 };
  if (sort === 'km-asc') sortSpec = { km: 1 };
  if (sort === 'year-desc') sortSpec = { year: -1 };

  const cars = await Car.find(filter).sort(sortSpec);
  res.json(cars);
});

router.get('/catalog/brands', (req, res) => {
  res.json(listBrands());
});

router.get('/catalog/models/:brand', (req, res) => {
  res.json(listModels(req.params.brand));
});

router.get('/:id', async (req, res) => {
  const car = await Car.findOne({ _id: req.params.id, owner: await getPrimaryAdminId() });
  if (!car) return res.status(404).json({ error: 'Not found' });
  res.json(car);
});

// Owner-only: manage inventory — scoped to whichever admin is logged in
// (the real owner, or a demo sign-up's own sandbox).
router.get('/mine/all', requireAuth, async (req, res) => {
  const cars = await Car.find({ owner: req.admin.id }).sort({ createdAt: -1 });
  res.json(cars);
});

router.post('/', requireAuth, async (req, res) => {
  const car = await Car.create({ ...req.body, owner: req.admin.id });
  res.status(201).json(car);
});

router.put('/:id', requireAuth, async (req, res) => {
  const { owner, ...update } = req.body;
  const car = await Car.findOneAndUpdate({ _id: req.params.id, owner: req.admin.id }, update, { new: true });
  if (!car) return res.status(404).json({ error: 'Not found' });
  res.json(car);
});

router.delete('/:id', requireAuth, async (req, res) => {
  await Car.findOneAndDelete({ _id: req.params.id, owner: req.admin.id });
  res.json({ ok: true });
});

module.exports = router;
