import express from 'express';
import dotenv from 'dotenv';
import OpenAI from 'openai';
import cors from 'cors';
import { randomUUID } from "crypto"; 
import z from 'zod';
import { pool } from './src/db'; // 1. Import the DB connection
import { Messages } from 'openai/resources/chat/completions.mjs';

dotenv.config();

const app = express();
app.use(cors());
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

        const reply = response.choices[0]?.message.content || ""; //This is the AIs reply 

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
//get a list of all past conversations
app.get('/api/history', async(req, res)=> {
    try{
        //Finding all the unique converstaion Ids and the first msg for the title
        const result = await pool.query(`
            SELECT DISTINCT ON (conversation_id) conversation_id, content, created_at
            FROM messages 
            WHERE role = 'user' 
            ORDER BY conversation_id, created_at ASC
        `);

        //sort them... newest first
        const history = result.rows.sort((a, b) => b.created_at - a.created_at) 

        //convert history into json format
        res.json(history)
    } catch(error){
        console.error(error);
        res.status(500).json({error: "Failed to fetch history"});
    }
});
//Load a specific convo if clicked on
app.get('/api/history/:id', async(req, res)=>{
    const {id} = req.params;
    try{
        const result = await pool.query(
            `SELECT role, content
            FROM messages
            WHERE conversation_id = $1
            ORDER BY created_at ASC`, [id]
        );
        res.json(result.rows);
    } catch(error){
        console.error(error);
        res.status(500).json({error: "Failed to fetch the convo"});
    }
})

app.listen(port, () => {
    console.log("server is running on port http://localhost:" + port);
});