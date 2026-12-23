"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth, useClerk } from "@clerk/nextjs";
import { ApiClientError } from "@/lib/api/api_base_interceptor";
import { useAdminSignIn } from "@/modules/admin-auth/hooks";
import { AuthCard, AuthErrorMessage, AuthHeader, AuthLayout, AuthLoading } from "@/modules/admin-auth/components";

const LOGO_SRC = "/logo.webp";
// Must match the 403 message in api/v1/admin/auth/sign-in/route.ts
const NOT_REGISTERED = "This account is not authorized for Bizkaar administration.";

export default function AdminAuthCompletePage() {
  const router = useRouter();
  const { isLoaded, isSignedIn } = useAuth();
  const { signOut } = useClerk();
  const { mutateAsync } = useAdminSignIn();
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);

  const connect = useCallback(async () => {
    try {
      await mutateAsync();
      router.replace("/admin/dashboard");
    } catch (cause) {
      const status = cause instanceof ApiClientError ? cause.status : 0;
      if (cause instanceof ApiClientError && status === 403 && cause.message === NOT_REGISTERED) {
        router.replace("/admin/sign-up");
      } else if (status === 401) {
        setError("We couldn't verify your Google sign-in. Try again or use another account.");
      } else if (status === 403) {
        setError("Access was refused. Make sure your Google email is verified.");
      } else {
        setError("We couldn't reach Bizkaar. Check your connection and try again.");
      }
    }
  }, [mutateAsync, router]);

  useEffect(() => {
    if (!isLoaded) return;
    if (!isSignedIn) {
      router.replace("/admin/sign-in");
    } else if (!started.current) {
      started.current = true;
      void connect();
    }
  }, [isLoaded, isSignedIn, connect, router]);

  return (
    <AuthLayout logoSrc={LOGO_SRC}>
      <AuthCard header={<AuthHeader logoSrc={LOGO_SRC} title="Opening your workspace" description="Bizkaar is checking your admin access." />}>
        {error ? (
          <>
            <AuthErrorMessage message={error} />
            <div className="flex flex-wrap gap-3">
              <button type="button" onClick={() => { setError(null); void connect(); }}
                className="min-h-11 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground">Try again</button>
              <button type="button" onClick={() => void signOut({ redirectUrl: "/admin/sign-in" })}
                className="min-h-11 rounded-xl border border-border px-4 text-sm font-semibold">Use another account</button>
            </div>
          </>
        ) : (
          <AuthLoading />
        )}
      </AuthCard>
    </AuthLayout>
  );
}