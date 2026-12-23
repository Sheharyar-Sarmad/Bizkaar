"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth, useSignIn } from "@clerk/nextjs";
import {
  AuthCard, AuthErrorMessage, AuthFooter, AuthHeader, AuthLayout, AuthLoading, GoogleSignInButton,
} from "@/modules/admin-auth/components";

const LOGO_SRC = "/logo.webp";

function SignInContent() {
  const router = useRouter();
  const params = useSearchParams();
  const { isLoaded, isSignedIn } = useAuth();
  const { signIn } = useSignIn();
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (isLoaded && isSignedIn) router.replace("/admin/auth/complete");
  }, [isLoaded, isSignedIn, router]);

  async function signInWithGoogle() {
    setPending(true);
    setFailed(false);
    try {
      const { error } = await signIn.sso({
        strategy: "oauth_google",
        redirectCallbackUrl: "/admin/auth/callback",
        redirectUrl: "/admin/auth/complete",
      });
      if (error) {
        setFailed(true);
        setPending(false);
      }
    } catch {
      setFailed(true);
      setPending(false);
    }
  }

  if (!isLoaded || isSignedIn) return <AuthLoading />;

  return (
    <>
      {(failed || params.get("error") === "oauth") && (
        <AuthErrorMessage message="Google sign-in didn't finish. Please try again." />
      )}
      <GoogleSignInButton onClick={signInWithGoogle} loading={pending} />
    </>
  );
}

export default function AdminSignInPage() {
  return (
    <AuthLayout logoSrc={LOGO_SRC} footer={<AuthFooter />}>
      <AuthCard
        header={<AuthHeader logoSrc={LOGO_SRC} title="Sign in to Bizkaar Admin" description="Use your Google account to continue." />}
        footer={<Link href="/admin/recovery" className="inline-flex min-h-11 items-center font-medium text-primary hover:underline">Can&apos;t access your Google account?</Link>}
      >
        <Suspense fallback={<AuthLoading />}>
          <SignInContent />
        </Suspense>
      </AuthCard>
    </AuthLayout>
  );
}