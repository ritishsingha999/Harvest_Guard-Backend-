require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { connectDB } = require('./utils/_connectDB');
const { verifyToken } = require('./utils/_verifyToken');

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Connect to MongoDB
connectDB();

// Routes
app.use('/api/farmers', require('./api/farmers'));
app.use('/api/batches', require('./api/batches'));

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'Server is running' });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Internal server error' });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
