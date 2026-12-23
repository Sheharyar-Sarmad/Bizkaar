"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useClerk, useSignIn, useUser } from "@clerk/nextjs";

import {
  Building2,
  UserRound,
  User,
  Phone,
  LoaderCircle,
} from "lucide-react";

import type { LucideIcon } from "lucide-react";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

import type { ApiErrorResponse } from "@/lib/api";
import { ApiClientError } from "@/lib/api/api_base_interceptor";

import {
  useAdminSignIn,
  useAdminSignUp,
} from "@/modules/admin-auth/hooks";

import {
  AuthCard,
  AuthErrorMessage,
  AuthFooter,
  AuthHeader,
  AuthLayout,
  AuthLoading,
  AuthSuccess,
} from "@/modules/admin-auth/components";

// --------------------------------------------------
// Constants
// --------------------------------------------------

const LOGO_SRC = "/logo.webp";

const PENDING_REGISTRATION_KEY =
  "bizkaar_admin_pending_registration";

// --------------------------------------------------
// Validation
// --------------------------------------------------

const schema = z.object({
  accountName: z
    .string()
    .trim()
    .min(2, "Enter at least 2 characters.")
    .max(100, "Use 100 characters or fewer."),

  firstName: z
    .string()
    .trim()
    .min(1, "Enter your first name.")
    .max(100, "Use 100 characters or fewer."),

  lastName: z
    .string()
    .trim()
    .min(1, "Enter your last name.")
    .max(100, "Use 100 characters or fewer."),

  phoneNumber: z
    .string()
    .trim()
    .min(5, "Enter a valid phone number.")
    .max(30, "Use 30 characters or fewer."),
});

type Values = z.infer<typeof schema>;

// --------------------------------------------------
// Registration Fields
// --------------------------------------------------

interface RegistrationField {
  name: keyof Values;
  label: string;
  placeholder: string;
  autoComplete: string;
  type: "text" | "tel";
  icon: LucideIcon;
}

const fields: RegistrationField[] = [
  {
    name: "accountName",
    label: "Account name",
    placeholder: "Enter your account name",
    autoComplete: "organization",
    type: "text",
    icon: Building2,
  },
  {
    name: "firstName",
    label: "First name",
    placeholder: "Enter your first name",
    autoComplete: "given-name",
    type: "text",
    icon: UserRound,
  },
  {
    name: "lastName",
    label: "Last name",
    placeholder: "Enter your last name",
    autoComplete: "family-name",
    type: "text",
    icon: User,
  },
  {
    name: "phoneNumber",
    label: "Phone number",
    placeholder: "+92 300 1234567",
    autoComplete: "tel",
    type: "tel",
    icon: Phone,
  },
];

// --------------------------------------------------
// Page
// --------------------------------------------------

export default function AdminSignUpPage() {
  const router = useRouter();

  const { isLoaded, isSignedIn, user } = useUser();

  // Clerk's useSignIn does not expose isLoaded
  // in the installed SignInSignalValue type.
  const { signIn } = useSignIn();

  const { signOut } = useClerk();

  const { mutateAsync: registerAdmin } = useAdminSignUp();

  const { mutateAsync: startSession } = useAdminSignIn();

  // ------------------------------------------------
  // State
  // ------------------------------------------------

  const [phase, setPhase] = useState<
    "form" | "closed" | "done"
  >("form");

  const [serverError, setServerError] =
    useState<string | null>(null);

  const [oauthPending, setOauthPending] = useState(false);

  // ------------------------------------------------
  // Form
  // ------------------------------------------------

  const {
    register,
    handleSubmit,
    setError,
    setValue,
    formState: {
      errors,
      isSubmitting,
    },
  } = useForm<Values>({
    resolver: zodResolver(schema),

    defaultValues: {
      accountName: "",
      firstName: "",
      lastName: "",
      phoneNumber: "",
    },
  });

  // ------------------------------------------------
  // Restore details after Google OAuth
  // ------------------------------------------------

  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(
        PENDING_REGISTRATION_KEY
      );

      if (!saved) return;

      const parsed = schema.safeParse(JSON.parse(saved));

      if (!parsed.success) {
        sessionStorage.removeItem(
          PENDING_REGISTRATION_KEY
        );
        return;
      }

      for (const [key, value] of Object.entries(
        parsed.data
      )) {
        setValue(key as keyof Values, value, {
          shouldValidate: false,
        });
      }
    } catch {
      sessionStorage.removeItem(
        PENDING_REGISTRATION_KEY
      );
    }
  }, [setValue]);

  // ------------------------------------------------
  // Google identity
  // ------------------------------------------------

  const email = user?.primaryEmailAddress;

  const verified =
    email?.verification?.status === "verified";

  // ------------------------------------------------
  // Registration Submission
  // ------------------------------------------------

  async function submit(values: Values) {
    setServerError(null);

    // STEP 1: Authenticate with Google if necessary.

    if (!isSignedIn) {
      if (!signIn) {
        setServerError(
          "Google authentication is not ready. Please refresh and try again."
        );

        return;
      }

      try {
        sessionStorage.setItem(
          PENDING_REGISTRATION_KEY,
          JSON.stringify(values)
        );

        setOauthPending(true);

        await signIn.sso({
          strategy: "oauth_google",

          redirectCallbackUrl:
            "/admin/auth/callback",

          redirectUrl: "/admin/sign-up",
        });
      } catch {
        setOauthPending(false);

        setServerError(
          "Google authentication couldn't start. Please try again."
        );
      }

      return;
    }

    // STEP 2: Verify Google email.

    if (!verified) {
      setServerError(
        "Your Google email must be verified before registration."
      );

      return;
    }

    // STEP 3: Register admin account.

    try {
      await registerAdmin(values);
    } catch (cause) {
      if (!(cause instanceof ApiClientError)) {
        setServerError(
          "We couldn't reach Bizkaar. Check your connection and try again."
        );

        return;
      }

      const details =
        (
          cause.data as
            | Partial<ApiErrorResponse>
            | undefined
        )?.errors ?? [];

      if (
        details.some(
          (detail) =>
            detail.code ===
            "ADMIN_ACCOUNT_LIMIT_REACHED"
        )
      ) {
        setPhase("closed");
      } else if (cause.status === 409) {
        setServerError(
          "This email, account name or Google identity is already registered."
        );
      } else if (cause.status === 422) {
        for (const detail of details) {
          const field = fields.find(
            (item) => item.name === detail.field
          );

          if (field) {
            setError(field.name, {
              message: detail.message,
            });
          }
        }

        setServerError(
          "Please check your registration details."
        );
      } else if (
        cause.status === 401 ||
        cause.status === 403
      ) {
        setServerError(
          "Your Google identity could not be verified. Please sign in again."
        );
      } else {
        setServerError(
          "Registration didn't complete. Please try again."
        );
      }

      return;
    }

    // STEP 4: Registration successful.

    sessionStorage.removeItem(
      PENDING_REGISTRATION_KEY
    );

    setPhase("done");

    // STEP 5: Create Bizkaar application session.

    try {
      await startSession();

      router.replace("/admin/dashboard");
    } catch {
      router.replace("/admin/auth/complete");
    }
  }

  // ------------------------------------------------
  // Switch Google account
  // ------------------------------------------------

  const switchAccount = isSignedIn ? (
    <button
      type="button"
      disabled={isSubmitting || oauthPending}
      onClick={() =>
        void signOut({
          redirectUrl: "/admin/sign-in",
        })
      }
      className="
        inline-flex min-h-11 items-center
        font-medium text-primary
        transition-colors hover:underline
        disabled:cursor-not-allowed
        disabled:opacity-60
      "
    >
      Use another Google account
    </button>
  ) : null;

  // ------------------------------------------------
  // Render
  // ------------------------------------------------

  return (
    <AuthLayout
      logoSrc={LOGO_SRC}
      footer={<AuthFooter />}
    >
      <AuthCard
        stateKey={phase}
        footer={switchAccount}
        header={
          <AuthHeader
            logoSrc={LOGO_SRC}
            title="Create your admin account"
            description="Complete your required details before continuing with Google."
          />
        }
      >
        {!isLoaded ? (
          <AuthLoading />
        ) : phase === "done" ? (
          <AuthSuccess
            title="Account created"
            message="Preparing your Bizkaar admin workspace."
          />
        ) : phase === "closed" ? (
          <AuthErrorMessage
            title="Registration is closed"
            message="Both admin accounts are already registered."
          />
        ) : (
          <>
            {/* Required information notice */}

            <div className="
              mb-5 rounded-xl border
              border-primary/20 bg-primary/5
              p-4
            ">
              <p className="text-sm font-semibold">
                Required registration information
              </p>

              <p className="
                mt-1 text-sm leading-relaxed
                text-muted-foreground
              ">
                All four fields below must be completed.
                You will authenticate your email through
                Google afterward.
              </p>
            </div>

            {/* Authenticated Google identity */}

            {isSignedIn && email && (
              <div className="
                mb-5 rounded-lg border
                border-border bg-muted/40 p-3
              ">
                <p className="text-xs text-muted-foreground">
                  Google account
                </p>

                <p className="
                  mt-1 break-all text-sm font-medium
                  text-foreground
                ">
                  {email.emailAddress}
                </p>
              </div>
            )}

            {/* Server errors */}

            {serverError && (
              <div className="mb-4">
                <AuthErrorMessage
                  title="Registration issue"
                  message={serverError}
                />
              </div>
            )}

            {/* Registration form */}

            <form
              noValidate
              onSubmit={handleSubmit(submit)}
              className="space-y-4"
            >
              {fields.map((field) => {
                const Icon = field.icon;

                return (
                  <div key={field.name}>
                    <label
                      htmlFor={field.name}
                      className="
                        mb-1.5 block text-sm
                        font-medium text-foreground
                      "
                    >
                      {field.label} *
                    </label>

                    <div className="relative">
                      <Icon
                        aria-hidden="true"
                        className="
                          pointer-events-none
                          absolute left-3.5 top-1/2
                          size-[18px] -translate-y-1/2
                          text-muted-foreground
                        "
                      />

                      <input
                        id={field.name}
                        type={field.type}
                        placeholder={field.placeholder}
                        autoComplete={field.autoComplete}
                        {...register(field.name)}
                        aria-invalid={Boolean(
                          errors[field.name]
                        )}
                        aria-describedby={
                          errors[field.name]
                            ? `${field.name}-error`
                            : undefined
                        }
                        className="
                          min-h-12 w-full rounded-xl
                          border border-border bg-card
                          pl-11 pr-3 text-sm
                          text-foreground
                          outline-none transition-all
                          placeholder:text-muted-foreground/70
                          focus-visible:border-primary
                          focus-visible:ring-2
                          focus-visible:ring-primary/20
                          aria-invalid:border-destructive
                        "
                      />
                    </div>

                    {errors[field.name] && (
                      <p
                        id={`${field.name}-error`}
                        role="alert"
                        className="
                          mt-1.5 text-xs
                          text-destructive
                        "
                      >
                        {errors[field.name]?.message}
                      </p>
                    )}
                  </div>
                );
              })}

              {/* Google registration button */}

              <button
                type="submit"
                disabled={
                  isSubmitting || oauthPending
                }
                className="
                  mt-3 flex min-h-12 w-full
                  items-center justify-center gap-3
                  rounded-xl bg-primary px-4
                  text-sm font-semibold
                  text-primary-foreground
                  transition-all duration-200
                  hover:bg-primary/90
                  focus-visible:outline-2
                  focus-visible:outline-offset-2
                  focus-visible:outline-primary
                  disabled:cursor-not-allowed
                  disabled:opacity-60
                "
              >
                {isSubmitting || oauthPending ? (
                  <>
                    <LoaderCircle
                      aria-hidden="true"
                      className="size-5 animate-spin"
                    />

                    {oauthPending
                      ? "Connecting to Google..."
                      : "Creating your account..."}
                  </>
                ) : isSignedIn ? (
                  "Create admin account"
                ) : (
                  <>
                    {/* Google logo */}

                    <svg
                      aria-hidden="true"
                      viewBox="0 0 48 48"
                      className="size-5"
                    >
                      <path
                        fill="#EA4335"
                        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z"
                      />

                      <path
                        fill="#4285F4"
                        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.77 7.18l7.73 6C44.4 37.82 46.98 31.7 46.98 24.55Z"
                      />

                      <path
                        fill="#FBBC05"
                        d="M10.53 28.59a14.4 14.4 0 0 1 0-9.18l-7.98-6.19a23.9 23.9 0 0 0 0 21.56l7.98-6.19Z"
                      />

                      <path
                        fill="#34A853"
                        d="M24 48c6.48 0 11.93-2.13 15.9-5.8l-7.73-6c-2.15 1.45-4.92 2.3-8.17 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48Z"
                      />
                    </svg>

                    Sign up with Google
                  </>
                )}
              </button>
            </form>

            {/* Google security notice */}

            <p className="
              mt-4 text-center text-xs
              leading-5 text-muted-foreground
            ">
              By continuing, you authorize Google to
              authenticate your identity. Bizkaar never
              collects your Google password.
            </p>
          </>
        )}
      </AuthCard>
    </AuthLayout>
  );
}