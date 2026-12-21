
import {
  databaseConnection,
  redisConnection,
  kafkaConnection,
} from "../src/infrastructure/connections";

async function main() {
  console.log("\n========== BIZKAAR CONNECTION CHECK ==========\n");

  const checks = [
    ["PostgreSQL", () => databaseConnection.healthCheck()],
    ["Redis", () => redisConnection.healthCheck()],
    ["Kafka", () => kafkaConnection.healthCheck()],
  ] as const;

  let failed = false;

  for (const [name, check] of checks) {
    try {
      const result = await check();

      const symbol =
        result.status === "healthy" ? "SUCCESS" :
        result.status === "disabled" ? "DISABLED" : "FAILED";

      console.log(`[${symbol}] ${name}`);

      if (result.latencyMs !== null) {
        console.log(`  Latency: ${result.latencyMs} ms`);
      }

      if (result.error) {
        console.log(`  Error: ${result.error}`);
      }

      if (result.status === "unhealthy") {
        failed = true;
      }
    } catch (error) {
      failed = true;
      console.error(`[FAILED] ${name}:`, error);
    }

    console.log("---------------------------------------------");
  }

  console.log(
    failed
      ? "\nSome infrastructure connections failed."
      : "\nAll enabled infrastructure checks passed.",
  );

  if (failed) process.exitCode = 1;
}

main().catch((error) => {
  console.error("Connection diagnostic failed:", error);
  process.exitCode = 1;
});