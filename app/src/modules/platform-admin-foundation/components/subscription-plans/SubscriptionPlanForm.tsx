"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  Controller,
  useForm,
} from "react-hook-form";

import { LoaderCircle, Save } from "lucide-react";
import { z } from "zod";

import type { SubscriptionPlan } from "../../domain/platform-admin.types";

import {
  useSavePlan,
} from "../../hooks/use-subscription-plans";

import CustomSelect from "@/components/ui/custom-select";

const whole = z
  .number({
    error: "Enter a number.",
  })
  .int("Use a whole number.");

const schema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "At least 2 characters.")
    .max(150),

  slug: z
    .string()
    .trim()
    .min(2, "At least 2 characters.")
    .max(160)
    .regex(
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
      "Lowercase letters, numbers and single hyphens.",
    ),

  description: z.string(),

  price: z
    .number({
      error: "Enter a price.",
    })
    .min(0, "Price can’t be negative."),

  currency: z
    .string()
    .regex(
      /^[A-Z]{3}$/,
      "Use a 3-letter code such as PKR.",
    ),

  billing_interval: z.enum([
    "MONTHLY",
    "YEARLY",
    "ONE_TIME",
  ]),

  billing_interval_count: whole.min(
    1,
    "Use 1 or more.",
  ),

  display_order: whole.min(
    0,
    "Use 0 or more.",
  ),

  is_active: z.boolean(),

  is_public: z.boolean(),
});

type Values = z.infer<typeof schema>;

const INPUT =
  "w-full rounded-lg border bg-card px-3 py-2 text-sm font-normal outline-none focus:border-primary focus:ring-2 focus:ring-ring/30 aria-invalid:border-destructive";

const FIELDS = [
  ["name", "Name", "text"],
  ["slug", "Slug", "text"],
  ["price", "Price", "number"],
  ["currency", "Currency", "text"],
  [
    "billing_interval_count",
    "Bill every (count)",
    "number",
  ],
  ["display_order", "Display order", "number"],
] as const;

export default function SubscriptionPlanForm({
  plan,
  onDone,
}: {
  plan?: SubscriptionPlan;
  onDone: () => void;
}) {
  const save = useSavePlan();

  const {
    register,
    handleSubmit,
    control,
    formState: {
      errors,
      isDirty,
    },
  } = useForm<Values>({
    resolver: zodResolver(schema),

    defaultValues: {
      name: plan?.name ?? "",
      slug: plan?.slug ?? "",
      description: plan?.description ?? "",

      price: plan ? Number(plan.price) : 0,

      currency: plan?.currency ?? "PKR",

      billing_interval:
        plan?.billing_interval ?? "MONTHLY",

      billing_interval_count:
        plan?.billing_interval_count ?? 1,

      display_order:
        plan?.display_order ?? 0,

      is_active: plan?.is_active ?? true,

      is_public: plan?.is_public ?? true,
    },
  });

  const submit = handleSubmit((values) =>
    save.mutate(
      {
        id: plan?.id,

        values: {
          ...values,
          description:
            values.description.trim() || null,
        },
      },
      {
        onSuccess: onDone,
      },
    ),
  );

  return (
    <form
      onSubmit={submit}
      noValidate
      className="space-y-4"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        {FIELDS.map(([name, label, type]) => (
          <label
            key={name}
            className="space-y-1.5 text-sm font-medium"
          >
            {label}

            <input
              type={type}
              step={
                name === "price"
                  ? "0.01"
                  : undefined
              }
              aria-invalid={Boolean(errors[name])}
              className={INPUT}
              {...register(name, {
                valueAsNumber: type === "number",
              })}
            />

            {errors[name] && (
              <span
                role="alert"
                className="block text-xs font-normal text-destructive"
              >
                {errors[name]?.message}
              </span>
            )}
          </label>
        ))}
      </div>

      <div className="space-y-1.5 text-sm font-medium">
        <label
          id="billing-interval-label"
          className="block"
        >
          Billing interval
        </label>

        <Controller
          name="billing_interval"
          control={control}
          render={({ field }) => (
            <CustomSelect
              aria-label="Billing interval"
              value={field.value}
              onValueChange={field.onChange}
              options={[
                {
                  value: "MONTHLY",
                  label: "Monthly",
                },
                {
                  value: "YEARLY",
                  label: "Yearly",
                },
                {
                  value: "ONE_TIME",
                  label: "One time",
                },
              ]}
              searchable={false}
              size="md"
              className="w-full"
            />
          )}
        />

        {errors.billing_interval && (
          <span
            role="alert"
            className="block text-xs font-normal text-destructive"
          >
            {errors.billing_interval.message}
          </span>
        )}
      </div>

      <label className="block space-y-1.5 text-sm font-medium">
        Description (optional)

        <textarea
          {...register("description")}
          rows={3}
          className={INPUT}
        />
      </label>

      <div className="flex gap-6 text-sm font-medium">
        <label className="flex cursor-pointer items-center gap-2">
          <input
            type="checkbox"
            {...register("is_active")}
            className="size-4 accent-primary"
          />

          Active
        </label>

        <label className="flex cursor-pointer items-center gap-2">
          <input
            type="checkbox"
            {...register("is_public")}
            className="size-4 accent-primary"
          />

          Public
        </label>
      </div>

      {save.isError && (
        <p
          role="alert"
          className="rounded-lg bg-red-50 p-3 text-sm text-red-800"
        >
          {save.error.message}
        </p>
      )}

      <button
        type="submit"
        disabled={
          save.isPending ||
          (Boolean(plan) && !isDirty)
        }
        className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-50"
      >
        {save.isPending ? (
          <LoaderCircle
            aria-hidden
            className="size-4 animate-spin"
          />
        ) : (
          <Save
            aria-hidden
            className="size-4"
          />
        )}

        {plan ? "Save changes" : "Create plan"}
      </button>
    </form>
  );
}