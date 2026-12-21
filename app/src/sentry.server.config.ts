import * as Sentry from "@sentry/nextjs";

import { sentryConfig } from "@/config/sentry.config";

Sentry.init({
  dsn: sentryConfig.project.dsn,

  environment: sentryConfig.project.environment,

  enabled: sentryConfig.isConfigured,

  tracesSampleRate: sentryConfig.isProduction ? 0.1 : 1.0,
});