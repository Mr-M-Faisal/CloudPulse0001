import "dotenv/config";
import { app } from "./app";
import { connectDatabase } from "./config/database";
const port = Number(process.env.PORT ?? 4000);

async function startServer() {
  await connectDatabase();
  app.listen(port, () => console.log(`CloudPulse API listening on http://localhost:${port}`));
}

startServer().catch((error: unknown) => {
  console.error("CloudPulse API failed to start", error);
  process.exit(1);
});
