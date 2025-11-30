// functions/app.js
const express = require('express');
const cors = require('cors');
const multer = require('multer');
const functions = require('firebase-functions');
const admin = require('firebase-admin');
const { GoogleGenerativeAI } = require('@google/generative-ai');

// Initialize Firebase Admin SDK (when running in Functions this uses the service account)
if (!admin.apps.length) admin.initializeApp();
const db = admin.firestore();

// Initialize Express
const app = express();

// --- Configuration ---
app.use(cors({ origin: true }));
app.use(express.json());

// Multer for image uploads
const upload = multer({ storage: multer.memoryStorage() });

// Initialize Gemini from Firebase functions config
const GEMINI_API_KEY = functions.config().gemini?.key || process.env.GEMINI_API_KEY;
if (!GEMINI_API_KEY) {
    console.warn('GEMINI_API_KEY not configured; /analyze will fail until set.');
}
const genAI = new GoogleGenerativeAI(GEMINI_API_KEY || '');

function bufferToGenerativePart(buffer, mimeType) {
    return {
        inlineData: {
            data: buffer.toString('base64'),
            mimeType,
        },
    };
}

// Simple auth middleware using Firebase ID tokens
async function verifyToken(req, res, next) {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;
    if (!token) return res.status(401).json({ error: 'No auth token' });
    try {
        const decoded = await admin.auth().verifyIdToken(token);
        req.user = decoded;
        next();
    } catch (err) {
        console.error('Token verify error', err);
        res.status(403).json({ error: 'Invalid token' });
    }
}

// Health check
app.get('/health', (req, res) => res.json({ status: 'ok', env: process.env.NODE_ENV || 'production' }));

// --- Farmers routes (Firestore-based) ---
app.post('/api/farmers/create', verifyToken, async (req, res) => {
    try {
        const { name, email, phone, location } = req.body;
        if (!email || !name) return res.status(400).json({ error: 'name and email required' });

        const farmersRef = db.collection('farmers');
        const existingQ = await farmersRef.where('email', '==', email).limit(1).get();
        if (!existingQ.empty) return res.status(400).json({ error: 'Farmer already exists' });

        const docRef = await farmersRef.add({ name, email, phone: phone || '', location: location || '', createdAt: admin.firestore.FieldValue.serverTimestamp() });
        const doc = await docRef.get();
        res.status(201).json({ id: docRef.id, ...doc.data() });
    } catch (err) {
        console.error('create farmer error', err);
        res.status(500).json({ error: err.message });
    }
});

app.get('/api/farmers', async (req, res) => {
    try {
        const snap = await db.collection('farmers').orderBy('createdAt', 'desc').get();
        const farmers = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        res.json(farmers);
    } catch (err) {
        console.error('get farmers error', err);
        res.status(500).json({ error: err.message });
    }
});

app.get('/api/farmers/:id', async (req, res) => {
    try {
        const doc = await db.collection('farmers').doc(req.params.id).get();
        if (!doc.exists) return res.status(404).json({ error: 'Farmer not found' });
        res.json({ id: doc.id, ...doc.data() });
    } catch (err) {
        console.error('get farmer error', err);
        res.status(500).json({ error: err.message });
    }
});

// --- Batches routes (Firestore-based) ---
app.post('/api/batches/add', verifyToken, async (req, res) => {
    try {
        const { farmerId, cropType, plantDate, harvestDate, quantity, status } = req.body;
        if (!farmerId || !cropType) return res.status(400).json({ error: 'farmerId and cropType required' });

        const data = { farmerId, cropType, plantDate: plantDate ? new Date(plantDate) : null, harvestDate: harvestDate ? new Date(harvestDate) : null, quantity: quantity || 0, status: status || 'planting', createdAt: admin.firestore.FieldValue.serverTimestamp() };
        const docRef = await db.collection('batches').add(data);
        const doc = await docRef.get();
        res.status(201).json({ id: docRef.id, ...doc.data() });
    } catch (err) {
        console.error('add batch error', err);
        res.status(500).json({ error: err.message });
    }
});

app.get('/api/batches', async (req, res) => {
    try {
        const snap = await db.collection('batches').orderBy('createdAt', 'desc').get();
        const batches = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        res.json(batches);
    } catch (err) {
        console.error('get batches error', err);
        res.status(500).json({ error: err.message });
    }
});

app.get('/api/batches/farmer/:farmerId', async (req, res) => {
    try {
        const snap = await db.collection('batches').where('farmerId', '==', req.params.farmerId).get();
        const batches = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        res.json(batches);
    } catch (err) {
        console.error('get batches by farmer error', err);
        res.status(500).json({ error: err.message });
    }
});

app.get('/api/batches/:id', async (req, res) => {
    try {
        const doc = await db.collection('batches').doc(req.params.id).get();
        if (!doc.exists) return res.status(404).json({ error: 'Batch not found' });
        res.json({ id: doc.id, ...doc.data() });
    } catch (err) {
        console.error('get batch error', err);
        res.status(500).json({ error: err.message });
    }
});

app.put('/api/batches/:id', verifyToken, async (req, res) => {
    try {
        const { status } = req.body;
        await db.collection('batches').doc(req.params.id).update({ status });
        const doc = await db.collection('batches').doc(req.params.id).get();
        res.json({ message: 'Batch updated successfully', id: doc.id, ...doc.data() });
    } catch (err) {
        console.error('update batch error', err);
        res.status(500).json({ error: err.message });
    }
});

// --- Analyze route (Gemini) ---
app.post('/api/analyze', upload.single('image'), async (req, res) => {
    try {
        if (!req.file || !req.file.buffer) return res.status(400).json({ error: 'Image file not found or corrupted.' });
        const imagePart = bufferToGenerativePart(req.file.buffer, req.file.mimetype);

        const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash', tools: [{ googleSearch: {} }] });

        const prompt = `You are an expert agriculturalist. Analyze the crop image and return JSON with pest_name, risk_level, diagnosis and solution_steps.`;

        const result = await model.generateContent([prompt, imagePart]);
        let text = result.response.text.trim();
        text = text.replace(/```json|```/g, '').trim();
        return res.json(JSON.parse(text));
    } catch (err) {
        console.error('analyze error', err);
        res.status(500).json({ error: 'Failed to analyze image or internal server error.' });
    }
});

module.exports = app;