import * as Sentry from "@sentry/nextjs";
import { NextResponse } from "next/server";

export async function GET() {
  const error = new Error(
    "Bizkaar Sentry connection test",
  );

  Sentry.captureException(error);

  await Sentry.flush(2000);

  return NextResponse.json({
    success: true,
    message: "Sentry test event submitted.",
  });
}