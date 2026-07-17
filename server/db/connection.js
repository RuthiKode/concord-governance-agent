const mongoose = require('mongoose');

async function connectDB() {
  const uri = process.env.MONGO_URI;
  if (!uri) {
    console.log('[db] MONGO_URI not set — running in-memory only');
    return false;
  }
  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
    console.log('[db] connected to MongoDB');
    return true;
  } catch (err) {
    console.warn('[db] MongoDB connection failed:', err.message, '— running in-memory only');
    return false;
  }
}

module.exports = { connectDB };
