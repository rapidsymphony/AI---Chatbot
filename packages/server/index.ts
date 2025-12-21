import express from 'express';
import dotenv from 'dotenv';
import OpenAI from 'openai';
import { randomUUID } from "crypto"; // Built-in node module for unique IDs
import z from 'zod';
import type { ChatCompletionMessageParam } from "openai/resources/chat/completions";

dotenv.config();

const app = express()
const port = process.env.Port || 3001
app.use(express.json() );
const client = new OpenAI({
    baseURL: process.env.PROVIDER_URL,
    apiKey: process.env.API_KEY
});
app.get('/', (req, res) => {
    res.send(process.env.API_KEY);
})

app.get('/api/hello',(req, res)=>{
    res.json({message: 'Hello world'});
})
app.listen(port, ()=>{
    console.log("server is running on port http://localhost:"+port);
})
// Add the type annotation after the variable name
const conversations = new Map<string, ChatCompletionMessageParam[]>()

const chatSchema = z.object({
    prompt: z.string()
    .trim()
    .min(1,'prompt is required')
    .max(1000, 'Prompt is too long. Max 1000 characters'),
    conversationId: z.string().optional()
      
})
app.post('/api/chat', async(req,res)=>{
    const parseResult = chatSchema.safeParse(req.body);
    if(!parseResult.success){
        res.status(400).json(parseResult.error.format());
        return;
    }
    const {prompt, conversationId} = req.body;
    let currentId = conversationId
    let history : ChatCompletionMessageParam[];

    if(currentId && conversations.has(currentId)){      //If the currentId has already been created use that chat history(key-value pair)
        console.log(`[Re-opening chat]: ${currentId}`);
        history = conversations.get(currentId)!;
    } else{                                            //if ID was not found create a new user ID 
        currentId = randomUUID();
        console.log(`[New chat created]: ${currentId}`);
        history = [{role: "system", content: "You are a helpful assistant"}];
        conversations.set(currentId, history);
    }
   try {
    history.push({ role: "user", content: prompt });
        // We use 'chat.completions' because Ollama supports this standard
        const response = await client.chat.completions.create({
            model: "llama3.1", // Make sure this matches 'ollama list'
            messages: history,
            temperature: 0.7,
            max_tokens: 100, // Note: Use 'max_tokens', not 'max_output_tokens'
            
        });
        const reply = response.choices[0]?.message.content;

        // 4. Add the AI's reply to the history (so it remembers it next time)
        history.push({ role: "assistant", content: reply });

        const time = new Date().toLocaleTimeString();
        console.log(`[${time}] ID: ${currentId} | REPLY: ${reply}`);
        
        // Send the time back to Postman
        res.json({ 
            message: reply, 
            conversationId: currentId,
            debug_time: time 
        }); 
        // -----------------------------
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Something went wrong" });
    }
})
