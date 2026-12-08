import { verifyMailTransport, smtpConfigured } from "../notifications/mail.server.js";
import { closeMongoClient, getMongoDatabase } from "../db/mongodb.server.js";
import { releaseConfigIssues } from "./release-config.js";
const flags = process.argv.slice(2);
if (flags.some((flag) => flag !== "--connect" && flag !== "--require-email")) {
  console.error("Usage: bun run release:check [--connect] [--require-email]");
  process.exit(2);
}
const issues = releaseConfigIssues(flags.includes("--require-email"));
if (issues.length) {
  for (const issue of issues) console.error(issue);
  process.exit(1);
}
console.log("Production configuration passed validation.");
if (flags.includes("--connect")) {
  const checks = [
    {
      name: "MongoDB TLS connection and read-only ping",
      run: async () => {
        try {
          const db = await getMongoDatabase();
          await db.command({ ping: 1 }, { timeoutMS: 5_000 });
        } finally {
          await closeMongoClient();
        }
      },
    },
  ];
  if (smtpConfigured())
    checks.push({ name: "SMTP TLS and authentication", run: verifyMailTransport });
  await Promise.all(
    checks.map(async ({ name, run }) => {
      try {
        await run();
        console.log("PASS " + name);
      } catch {
        process.exitCode = 1;
        console.error("FAIL " + name);
      }
    }),
  );
}
