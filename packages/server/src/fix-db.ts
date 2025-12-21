import { Client } from 'pg';

// We connect to 'postgres' (the system DB) so we can rename the other one
const client = new Client({
    connectionString: "postgresql://postgres:AALSpa123@127.0.0.1:5432/postgres"
});

async function renameDatabase() {
    try {
        console.log("🔌 Connecting to system database...");
        await client.connect();
        
        console.log("🔨 Renaming 'Chatbot ' to 'chatbot'...");
        
        // PAY ATTENTION: The first name has a space inside the quotes!
        await client.query('ALTER DATABASE "Chatbot " RENAME TO chatbot;');
        
        console.log("\n✅ SUCCESS! Database is now named 'chatbot' (no spaces, lowercase).");
        process.exit(0);
    } catch (err: any) {
        console.error("\n❌ ERROR:", err.message);
        
        if (err.message.includes("does not exist")) {
            console.log("It looks like it might already be renamed?");
        }
        if (err.message.includes("being accessed by other users")) {
            console.log("⚠️ ERROR: The database is open somewhere else (maybe pgAdmin?). Close all other tools and try again.");
        }
        process.exit(1);
    }
}

renameDatabase();