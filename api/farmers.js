const express = require('express');
const router = express.Router();
const Farmer = require('../models/Farmer');
const { verifyToken } = require('../utils/_verifyToken');

// Create a new farmer
router.post('/create', verifyToken, async (req, res) => {
  try {
    const { name, email, phone, location } = req.body;

    const existingFarmer = await Farmer.findOne({ email });
    if (existingFarmer) {
      return res.status(400).json({ error: 'Farmer already exists' });
    }

    const farmer = new Farmer({ name, email, phone, location });
    await farmer.save();

    res.status(201).json({ message: 'Farmer created successfully', farmer });
  } catch (error) {
    console.error('Error creating farmer:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get all farmers
router.get('/', async (req, res) => {
  try {
    const farmers = await Farmer.find();
    res.json(farmers);
  } catch (error) {
    console.error('Error fetching farmers:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get farmer by ID
router.get('/:id', async (req, res) => {
  try {
    const farmer = await Farmer.findById(req.params.id);
    if (!farmer) {
      return res.status(404).json({ error: 'Farmer not found' });
    }
    res.json(farmer);
  } catch (error) {
    console.error('Error fetching farmer:', error);
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
