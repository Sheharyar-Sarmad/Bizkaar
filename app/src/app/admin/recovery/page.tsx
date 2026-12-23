import Link from "next/link";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { AuthCard, AuthFooter, AuthHeader, AuthLayout } from "@/modules/admin-auth/components";

const LOGO_SRC = "/logo.webp";

export default function AdminRecoveryPage() {
  return (
    <AuthLayout logoSrc={LOGO_SRC} footer={<AuthFooter />}>
      <AuthCard
        header={<AuthHeader logoSrc={LOGO_SRC} title="Recover your access" description="Bizkaar Admin uses Google sign-in, so account recovery happens with Google." />}
        footer={
          <Link href="/admin/sign-in" className="inline-flex min-h-11 items-center gap-2 font-medium text-primary hover:underline">
            <ArrowLeft aria-hidden className="size-4" /> Back to sign in
          </Link>
        }
      >
        <ol className="list-decimal space-y-2 pl-5 text-sm leading-6 text-muted-foreground">
          <li>Open Google account recovery and follow its steps.</li>
          <li>Return here and sign in with the same Google account.</li>
        </ol>
        <a href="https://accounts.google.com/signin/recovery" target="_blank" rel="noopener noreferrer"
          className="mt-6 flex min-h-12 items-center justify-center gap-2 rounded-xl border border-border text-sm font-semibold hover:bg-primary/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
          Open Google recovery <ArrowUpRight aria-hidden className="size-4" />
          <span className="sr-only">(opens in a new tab)</span>
        </a>
      </AuthCard>
    </AuthLayout>
  );
}