// server.js
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const multer = require('multer');
const { GoogleGenerativeAI } = require('@google/generative-ai');

const app = express();
app.use(cors()); // Allow React to talk to this server
app.use(express.json());

// Configure Multer (Store image in RAM temporarily)
const upload = multer({ storage: multer.memoryStorage() });

// Configure Gemini
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

app.post('/api/analyze', upload.single('image'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ error: "No image uploaded" });
        }

        // 1. Convert Buffer to Base64
        const base64Image = req.file.buffer.toString('base64');
        const mimeType = req.file.mimetype;

        // 2. Setup Model with Google Search Tool (Visual RAG)
        const model = genAI.getGenerativeModel({
            model: "gemini-1.5-flash",
            tools: [{ googleSearch: {} }], // <--- This enables the Search Grounding
        });

        // 3. The Prompt (Bangla + Structured JSON)
        const prompt = `
            You are an expert agriculturalist in Bangladesh. Analyze this crop image.
            1. Identify the pest, disease, or nutrient deficiency.
            2. Use Google Search to find the latest treatment specifically for Bangladesh's climate.
            3. Output strictly in this JSON format (no markdown code blocks):
            {
                "pest_name": "Name in Bangla (English Name)",
                "risk_level": "High" | "Medium" | "Low",
                "diagnosis": "2 sentences in Bangla explaining the problem.",
                "solution_steps": [
                    "Step 1 (Immediate action) in Bangla",
                    "Step 2 (Medicine/Organic solution) in Bangla",
                    "Step 3 (Prevention) in Bangla"
                ]
            }
        `;

        // 4. Generate Content
        const result = await model.generateContent([
            prompt,
            { inlineData: { data: base64Image, mimeType: mimeType } }
        ]);

        const response = await result.response;
        let text = response.text();

        // Clean up markdown if Gemini adds it (```json ... ```)
        text = text.replace(/```json|```/g, "").trim();
        
        // Parse and send back to React
        const jsonData = JSON.parse(text);
        res.json(jsonData);

    } catch (error) {
        console.error("Error:", error);
        res.status(500).json({ error: "Failed to process image" });
    }
});

const PORT = 5000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));