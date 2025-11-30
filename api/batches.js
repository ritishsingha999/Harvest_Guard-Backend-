const express = require('express');
const router = express.Router();
const Batch = require('../models/Batch');
const { verifyToken } = require('../utils/_verifyToken');

// Add a new batch
router.post('/add', verifyToken, async (req, res) => {
  try {
    const { farmerId, cropType, plantDate, harvestDate, quantity, status } = req.body;

    const batch = new Batch({
      farmerId,
      cropType,
      plantDate,
      harvestDate,
      quantity,
      status: status || 'planting'
    });

    await batch.save();
    res.status(201).json({ message: 'Batch added successfully', batch });
  } catch (error) {
    console.error('Error adding batch:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get all batches
router.get('/', async (req, res) => {
  try {
    const batches = await Batch.find().populate('farmerId');
    res.json(batches);
  } catch (error) {
    console.error('Error fetching batches:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get batches for a specific farmer
router.get('/farmer/:farmerId', async (req, res) => {
  try {
    const batches = await Batch.find({ farmerId: req.params.farmerId });
    res.json(batches);
  } catch (error) {
    console.error('Error fetching batches:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get batch by ID
router.get('/:id', async (req, res) => {
  try {
    const batch = await Batch.findById(req.params.id).populate('farmerId');
    if (!batch) {
      return res.status(404).json({ error: 'Batch not found' });
    }
    res.json(batch);
  } catch (error) {
    console.error('Error fetching batch:', error);
    res.status(500).json({ error: error.message });
  }
});

// Update batch status
router.put('/:id', verifyToken, async (req, res) => {
  try {
    const { status } = req.body;
    const batch = await Batch.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true }
    );
    res.json({ message: 'Batch updated successfully', batch });
  } catch (error) {
    console.error('Error updating batch:', error);
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
