const mongoose = require('mongoose');

const batchSchema = new mongoose.Schema({
  farmerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Farmer',
    required: true
  },
  cropType: {
    type: String,
    required: true
  },
  plantDate: Date,
  harvestDate: Date,
  quantity: Number,
  status: {
    type: String,
    enum: ['planting', 'growing', 'harvesting', 'completed'],
    default: 'planting'
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model('Batch', batchSchema);
