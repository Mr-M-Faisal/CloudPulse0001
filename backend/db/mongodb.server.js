import { MongoClient } from "mongodb";
let connection;
async function connectMongoClient(uri) {
  let client;
  try {
    client = new MongoClient(uri, { serverSelectionTimeoutMS: 5_000 });
  } catch {
    throw new Error("MONGODB_URI is not a valid MongoDB connection string.");
  }
  try {
    return await client.connect();
  } catch (error) {
    await client.close();
    throw error;
  }
}
export async function getMongoDatabase() {
  const uri = process.env["MONGODB_URI"]?.trim();
  if (!uri) {
    throw new Error("Set MONGODB_URI in .env.local or your server environment.");
  }
  if (!uri.startsWith("mongodb://") && !uri.startsWith("mongodb+srv://")) {
    throw new Error("MONGODB_URI must start with mongodb:// or mongodb+srv://.");
  }
  const pending = (connection ??= connectMongoClient(uri));
  try {
    const client = await pending;
    return client.db(process.env["MONGODB_DATABASE"]?.trim() || "cloudpulse");
  } catch (error) {
    if (connection === pending) connection = undefined;
    throw error;
  }
}
export async function closeMongoClient() {
  const client = await connection;
  connection = undefined;
  await client?.close();
}
