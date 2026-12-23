
import "server-only";

import { shutdownConnections } from "@/infrastructure/connections";
import { logEvent } from "@/infrastructure/messaging/structured-log";

export interface WorkerHandle {
  stop(): Promise<void> | void;
}

type WorkerStart = () => Promise<WorkerHandle>;

let shuttingDown = false;

export async function runWorker(
  name: string,
  start: WorkerStart,
): Promise<void> {
  let handle: WorkerHandle | undefined;

  const shutdown = async (signal: string): Promise<void> => {
    if (shuttingDown) return;
    shuttingDown = true;

    logEvent.info("worker.shutdown.started", {
      service: name,
      signal,
    });

    try {
      await handle?.stop();
    } catch (error) {
      logEvent.error("worker.stop.failed", {
        service: name,
        error,
      });
    }

    try {
      await shutdownConnections();
    } catch (error) {
      logEvent.error("worker.connections.shutdown.failed", {
        service: name,
        error,
      });

      process.exitCode = 1;
    }

    logEvent.info("worker.shutdown.completed", {
      service: name,
    });
  };

  process.once("SIGINT", () => {
    void shutdown("SIGINT");
  });

  process.once("SIGTERM", () => {
    void shutdown("SIGTERM");
  });

  try {
    handle = await start();

    logEvent.info("worker.started", {
      service: name,
    });
  } catch (error) {
    logEvent.error("worker.start.failed", {
      service: name,
      error,
    });

    await shutdown("STARTUP_FAILURE");
    process.exitCode = 1;
  }
}
