import "server-only";

import {
  databaseConnection,
  kafkaConnection,
} from "@/infrastructure/connections";

import { brevoConfig } from "@/config/brevo.config";

import {
  OutboxPublisher,
  OutboxRepository,
} from "@/infrastructure/messaging/outbox";

import { emailConsumer } from "@/modules/email";

import { logEvent } from "@/infrastructure/messaging/structured-log";

import { runWorker } from "./worker-runtime";

function logStartupStage(
  stage: string,
  startedAt: number,
): void {
  logEvent.info("worker.startup.stage.completed", {
    service: "email-consumer",
    stage,
    durationMs: Date.now() - startedAt,
  });
}

void runWorker("email-consumer", async () => {
  const startupStartedAt = Date.now();

  if (!kafkaConnection.isEnabled) {
    throw new Error(
      "Kafka is disabled (KAFKA_ENABLED=false); email consumer cannot start.",
    );
  }

  if (!brevoConfig.isConfigured) {
    throw new Error(
      "Brevo is not configured; email consumer cannot start.",
    );
  }

  let stageStartedAt = Date.now();

  await databaseConnection.initialize();

  logStartupStage("database.initialize", stageStartedAt);

  stageStartedAt = Date.now();

  await kafkaConnection.initialize();

  logStartupStage("kafka.initialize", stageStartedAt);

  stageStartedAt = Date.now();

  await emailConsumer.start();

  logStartupStage("email-consumer.start", stageStartedAt);

  const publisher = new OutboxPublisher(
    new OutboxRepository(),
  );

  try {
    stageStartedAt = Date.now();

    await publisher.start();

    logStartupStage("outbox-publisher.start", stageStartedAt);
  } catch (error) {
    await emailConsumer.stop();
    throw error;
  }

  logEvent.info("worker.startup.completed", {
    service: "email-consumer",
    durationMs: Date.now() - startupStartedAt,
  });

  return {
    stop: async () => {
      await publisher.stop();
      await emailConsumer.stop();
    },
  };
});