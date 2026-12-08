import { closeMongoClient, getMongoDatabase } from "../db/mongodb.server.js";
if (!process.env["MONGODB_URI"]?.trim()) {
  console.error("Set MONGODB_URI in .env.local or your server environment.");
  process.exitCode = 1;
} else {
  try {
    const database = await getMongoDatabase();
    await database.command({ ping: 1 });
    console.log("CloudPulse connected to MongoDB.");
  } catch {
    console.error("MongoDB connection failed. Check the URI, database access, and network access.");
    process.exitCode = 1;
  } finally {
    await closeMongoClient();
  }
}
