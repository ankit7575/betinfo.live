// db-client.js
require("dotenv").config(); // loads DB_URI from your .env

const { MongoClient, ServerApiVersion } = require("mongodb");

// Use your actual DB_URI (set in .env as DB_URI="mongodb+srv://cadwebstudio:0EH0xVCDOjgombbH@…/betinfo?…")
const uri = process.env.DB_URI;
if (!uri) {
  console.error("❌ DB_URI not found in environment");
  process.exit(1);
}

// Create a MongoClient with Stable API v1
const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  },
});

async function run() {
  try {
    // Connect the client (optional with v4.7+)
    await client.connect();
    console.log("✅ Connected to MongoDB Atlas!");

    // Ping the "betinfo" database
    await client.db("betinfo").command({ ping: 1 });
    console.log("🏓 Pinged your deployment. Success!");

    // -- If you want to keep this connection live for your app, comment out the close()
    await client.close();
    console.log("🔒 Connection closed");
  } catch (err) {
    console.error("❌ MongoClient error:", err);
    process.exit(1);
  }
}

run().catch(console.dir);
