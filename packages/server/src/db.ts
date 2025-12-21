import { Pool } from 'pg';
import dotenv from 'dotenv';

dotenv.config();

// This "pool" allows your server to talk to the database
export const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
});