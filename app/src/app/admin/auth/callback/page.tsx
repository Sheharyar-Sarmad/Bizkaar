"use client";

import { useRouter } from "next/navigation";
import { HandleSSOCallback } from "@clerk/nextjs";
import { AuthCard, AuthLayout, AuthLoading } from "@/modules/admin-auth/components";

export default function AdminAuthCallbackPage() {
  const router = useRouter();
  const retry = () => router.replace("/admin/sign-in?error=oauth");

  return (
    <AuthLayout logoSrc="/logo.webp">
      <AuthCard>
        <AuthLoading message="Completing Google sign-in..." />
        <HandleSSOCallback
          navigateToApp={({ session, decorateUrl }) => {
            if (session?.currentTask) return retry();
            const url = decorateUrl("/admin/auth/complete");
            if (url.startsWith("http")) window.location.replace(url);
            else router.replace(url);
          }}
          navigateToSignIn={retry}
          navigateToSignUp={retry}
        />
      </AuthCard>
    </AuthLayout>
  );
}