const fs = require("node:fs");
const path = require("node:path");
const { Kafka, logLevel } = require("kafkajs");

const REQUIRED_TOPICS = [
  "bizkaar.domain-events",
  "bizkaar.email-requests",
  "bizkaar.dead-letter",
];

async function main() {
  const startedAt = Date.now();

  const get = (key) => process.env[key];

  if (get("KAFKA_ENABLED") !== "true") {
    throw new Error("Kafka is disabled.");
  }

  const brokers = (get("KAFKA_BROKERS") || "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);

  const caPath = path.resolve(
    process.cwd(),
    get("KAFKA_CA_CERT_PATH") || "",
  );

  if (!brokers.length) {
    throw new Error("No Kafka brokers configured.");
  }

  if (!fs.existsSync(caPath)) {
    throw new Error("Kafka CA certificate not found.");
  }

  const username = get("KAFKA_SASL_USERNAME");
  const password = get("KAFKA_SASL_PASSWORD");

  if (!username || !password) {
    throw new Error("Kafka SASL credentials are missing.");
  }

  const kafka = new Kafka({
    clientId: `${get("KAFKA_CLIENT_ID") || "bizkaar"}-diagnostic`,
    brokers,

    ssl: {
      rejectUnauthorized: true,
      ca: [fs.readFileSync(caPath, "utf8")],
    },

    sasl: {
      mechanism: get("KAFKA_SASL_MECHANISM") || "scram-sha-256",
      username,
      password,
    },

    connectionTimeout: 3000,
    requestTimeout: 4000,

    retry: {
      initialRetryTime: 200,
      retries: 1,
    },

    logLevel: logLevel.NOTHING,
  });

  const admin = kafka.admin();

  try {
    console.log("Checking Kafka connection...");

    await admin.connect();

    console.log("PASS: Kafka authentication successful.");

    const cluster = await admin.describeCluster();

    console.log(`PASS: ${cluster.brokers.length} brokers available.`);

    const availableTopics = new Set(await admin.listTopics());

    let missing = 0;

    for (const topic of REQUIRED_TOPICS) {
      const exists = availableTopics.has(topic);

      console.log(
        `${exists ? "PASS" : "FAIL"}: ${topic}`,
      );

      if (!exists) missing++;
    }

    if (missing > 0) {
      throw new Error(`${missing} required Kafka topic(s) missing.`);
    }

    console.log(
      `\nALL CHECKS PASSED in ${((Date.now() - startedAt) / 1000).toFixed(2)} seconds.`,
    );
  } finally {
    await admin.disconnect().catch(() => {});
  }
}

main().catch((error) => {
  console.error("\nKAFKA CHECK FAILED:", error.message);
  process.exitCode = 1;
});