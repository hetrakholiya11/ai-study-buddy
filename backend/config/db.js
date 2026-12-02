import mongoose from 'mongoose';

export default async function connectDB() {
  const uri = process.env.MONGO_URI?.trim();
  if (!uri) throw Object.assign(new Error(), { code: 'MONGO_URI_MISSING' });
  if (!/^mongodb(?:\+srv)?:\/\//.test(uri)) throw Object.assign(new Error(), { code: 'MONGO_URI_INVALID' });
  const connection = await mongoose.connect(uri, { serverSelectionTimeoutMS: 10_000 });
  console.log('MongoDB connected');
  return connection;
}
