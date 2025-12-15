import express from 'express';
import dotenv from 'dotenv';
import OpenAI from 'openai';

dotenv.config();

const app = express()
const port = process.env.Port || 3000

app.get('/', (req, res) => {
    res.send(process.env.API_KEY);
})

app.get('/api/hello',(req, res)=>{
    res.json({message: 'Hello world'});
})
app.listen(port, ()=>{
    console.log("server is running on port http://localhost:"+port);
})