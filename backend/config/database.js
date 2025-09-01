// config/database.js

const mongoose = require("mongoose");

const connectDatabase = async () => {
  const uri = process.env.DB_URI;
  if (!uri) {
    console.error("❌ No DB_URI in environment! Check your .env");
    process.exit(1);
  }

  try {
    const conn = await mongoose.connect(uri /* no need for options in v6+ */);
    console.log(`✅ MongoDB connected: ${conn.connection.host}`);
  } catch (err) {
    console.error("❌ Error connecting to MongoDB:", err.message);
    process.exit(1);
  }
};

module.exports = connectDatabase;
