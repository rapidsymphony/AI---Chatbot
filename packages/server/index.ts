import express from 'express';
import dotenv from 'dotenv';
import OpenAI from 'openai';
import { randomUUID } from "crypto"; 
import z from 'zod';
import { pool } from './src/db'; // 1. Import the DB connection

dotenv.config();

const app = express();
const port = process.env.PORT || 3001;
app.use(express.json());

const client = new OpenAI({
    baseURL: process.env.PROVIDER_URL,
    apiKey: process.env.API_KEY
});

// Validation Schema
const chatSchema = z.object({
    prompt: z.string().trim().min(1).max(1000),
    conversationId: z.string().optional()
});

app.post('/api/chat', async(req, res) => {
    // Validate Input
    const parseResult = chatSchema.safeParse(req.body);
    if (!parseResult.success) {
        res.status(400).json(parseResult.error.format());
        return;
    }

    const { prompt, conversationId } = req.body;
    
    // 2. ID Logic: Use the one they sent, or create a new one
    const currentId = conversationId || randomUUID();

    try {
        // 3. READ HISTORY: Fetch old messages from Postgres
        const result = await pool.query(
            `SELECT role, content FROM messages WHERE conversation_id = $1 ORDER BY created_at ASC`,
            [currentId]
        );
        
        // Convert DB rows to OpenAI format
        // We cast 'role' to make TypeScript happy that it matches "user" | "assistant"
        const history = result.rows.map(row => ({
            role: row.role as "user" | "assistant" | "system",
            content: row.content
        }));

        // If this is a new chat (empty history), add the System Prompt
        if (history.length === 0) {
            history.push({ role: "system", content: "You are a helpful assistant." });
        }

        // 4. SAVE USER MESSAGE: Insert into DB
        await pool.query(
            `INSERT INTO messages (conversation_id, role, content) VALUES ($1, $2, $3)`,
            [currentId, 'user', prompt]
        );

        // Add to local history so the AI sees it immediately
        history.push({ role: "user", content: prompt });

        // 5. GENERATE REPLY
        const response = await client.chat.completions.create({
            model: "llama3.1",
            messages: history,
            temperature: 0.7,
            max_tokens: 100,
        });

        const reply = response.choices[0]?.message.content || "";

        // 6. SAVE AI REPLY: Insert into DB
        await pool.query(
            `INSERT INTO messages (conversation_id, role, content) VALUES ($1, $2, $3)`,
            [currentId, 'assistant', reply]
        );

        const time = new Date().toLocaleTimeString();
        console.log(`[${time}] ID: ${currentId} | SAVED TO DB`);

        // 7. SEND RESPONSE
        res.json({ 
            message: reply, 
            conversationId: currentId,
            debug_time: time 
        });

    } catch (error) {
        console.error("Database or AI Error:", error);
        res.status(500).json({ error: "Something went wrong" });
    }
});

app.listen(port, () => {
    console.log("server is running on port http://localhost:" + port);
});