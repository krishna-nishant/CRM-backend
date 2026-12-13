const mongoose = require('mongoose');

const RETRY_DELAY_MS = 5000;

// Connect to MongoDB, retrying on failure instead of killing the process.
// The HTTP server keeps running (and /health keeps answering) while the
// database is unavailable; Mongoose reconnects on its own after the first
// successful connection.
const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/crm');
    console.log(`MongoDB Connected: ${conn.connection.host}`);
  } catch (error) {
    console.error(`MongoDB connection error: ${error.message}. Retrying in ${RETRY_DELAY_MS / 1000}s`);
    setTimeout(connectDB, RETRY_DELAY_MS);
  }
};

module.exports = connectDB;
