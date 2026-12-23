
"use client";

import { useEffect, useRef, useState, type DragEvent, type ReactNode } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  CheckCircle2,
  ImageIcon,
  ImagePlus,
  LoaderCircle,
  RefreshCw,
  Save,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import type { BusinessCategory } from "../../domain/platform-admin.types";
import { useSaveCategory } from "../../hooks/use-business-categories";

const schema = z.object({
  name: z.string().trim().min(2, "Enter at least 2 characters.").max(150),
  slug: z
    .string()
    .trim()
    .min(2, "Enter at least 2 characters.")
    .max(160)
    .regex(
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
      "Use lowercase letters, numbers and single hyphens.",
    ),
  description: z.string(),
  thumbnail_url: z.string().trim().refine(
    (value) =>
      value === "" || /^https:\/\/res\.cloudinary\.com\//.test(value),
    "Upload an image to Cloudinary or provide a valid Cloudinary URL.",
  ),
  display_order: z
    .number({ error: "Enter a number." })
    .int("Use a whole number.")
    .min(0, "Use 0 or more."),
  is_active: z.boolean(),
});

type Values = z.infer<typeof schema>;

interface Props {
  category?: BusinessCategory;
  onDone: () => void;
  onDirtyChange: (dirty: boolean) => void;
}

interface CloudinaryResponse {
  secure_url?: string;
  error?: {
    message?: string;
  };
}

const INPUT =
  "w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm outline-none transition placeholder:text-muted-foreground/60 focus:border-primary focus:ring-2 focus:ring-primary/15 aria-invalid:border-destructive";

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const MAX_IMAGE_DIMENSION = 1600;
const WEBP_QUALITY = 0.84;

const CLOUD_NAME = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
const UPLOAD_PRESET = process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET;

function Field({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <label className="block space-y-1.5 text-sm font-medium">
      <span>{label}</span>
      {children}
      {error && (
        <span role="alert" className="block text-xs font-normal text-destructive">
          {error}
        </span>
      )}
    </label>
  );
}

/**
 * Converts an image into WebP in the browser before uploading.
 * The original file is never sent to Cloudinary.
 */
async function convertToWebP(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);

  try {
    const scale = Math.min(
      1,
      MAX_IMAGE_DIMENSION / Math.max(bitmap.width, bitmap.height),
    );

    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;

    const context = canvas.getContext("2d");

    if (!context) {
      throw new Error("Your browser could not process this image.");
    }

    context.drawImage(bitmap, 0, 0, width, height);

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (result) => {
          if (!result) {
            reject(new Error("Image conversion failed."));
            return;
          }

          resolve(result);
        },
        "image/webp",
        WEBP_QUALITY,
      );
    });

    if (blob.type !== "image/webp") {
      throw new Error("Your browser does not support WebP conversion.");
    }

    return blob;
  } finally {
    bitmap.close();
  }
}

/**
 * Uploads the converted WebP image directly to Cloudinary.
 */
function uploadToCloudinary(
  image: Blob,
  onProgress: (progress: number) => void,
): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!CLOUD_NAME || !UPLOAD_PRESET) {
      reject(
        new Error(
          "Cloudinary is not configured. Check your public environment variables.",
        ),
      );
      return;
    }

    const formData = new FormData();

    formData.append("file", image, "business-category.webp");
    formData.append("upload_preset", UPLOAD_PRESET);

    const xhr = new XMLHttpRequest();

    xhr.open(
      "POST",
      `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`,
    );

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onload = () => {
      let result: CloudinaryResponse;

      try {
        result = JSON.parse(xhr.responseText) as CloudinaryResponse;
      } catch {
        reject(new Error("Cloudinary returned an invalid response."));
        return;
      }

      if (xhr.status < 200 || xhr.status >= 300) {
        reject(
          new Error(
            result.error?.message ?? "Cloudinary image upload failed.",
          ),
        );
        return;
      }

      if (!result.secure_url) {
        reject(new Error("Cloudinary did not return a secure image URL."));
        return;
      }

      resolve(result.secure_url);
    };

    xhr.onerror = () => {
      reject(new Error("Network error while uploading the image."));
    };

    xhr.onabort = () => {
      reject(new Error("Image upload was cancelled."));
    };

    xhr.send(formData);
  });
}

export default function BusinessCategoryForm({
  category,
  onDone,
  onDirtyChange,
}: Props) {
  const save = useSaveCategory();
  const fileInput = useRef<HTMLInputElement>(null);
  const previewUrlRef = useRef<string | null>(null);

  const [preview, setPreview] = useState(category?.thumbnail_url ?? "");
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [uploadError, setUploadError] = useState("");
  const [dragging, setDragging] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors, isDirty, dirtyFields },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: category?.name ?? "",
      slug: category?.slug ?? "",
      description: category?.description ?? "",
      thumbnail_url: category?.thumbnail_url ?? "",
      display_order: category?.display_order ?? 0,
      is_active: category?.is_active ?? true,
    },
  });

  const thumbnailUrl = watch("thumbnail_url");

  useEffect(() => {
    onDirtyChange(isDirty);
  }, [isDirty, onDirtyChange]);

  useEffect(() => {
    return () => {
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
      }
    };
  }, []);

  const setLocalPreview = (url: string) => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }

    setPreview(url);
  };

  const handleFile = async (file?: File) => {
    if (!file) return;

    setUploadError("");

    if (!file.type.startsWith("image/")) {
      setUploadError("Please select an image file.");
      return;
    }

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setUploadError("Supported formats: JPEG, PNG and WebP.");
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      setUploadError("Image size must not exceed 10 MB.");
      return;
    }

    setUploading(true);
    setProgress(0);

    try {
      const webp = await convertToWebP(file);

      const localUrl = URL.createObjectURL(webp);

      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
      }

      previewUrlRef.current = localUrl;
      setPreview(localUrl);

      const secureUrl = await uploadToCloudinary(webp, setProgress);

      setValue("thumbnail_url", secureUrl, {
        shouldDirty: true,
        shouldValidate: true,
      });

      setLocalPreview(secureUrl);
      setProgress(100);
    } catch (error) {
      setUploadError(
        error instanceof Error ? error.message : "Image upload failed.",
      );
    } finally {
      setUploading(false);
    }
  };

  const removeImage = () => {
    setValue("thumbnail_url", "", {
      shouldDirty: true,
      shouldValidate: true,
    });

    setLocalPreview("");
    setUploadError("");
    setProgress(0);

    if (fileInput.current) {
      fileInput.current.value = "";
    }
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);

    if (uploading) return;

    void handleFile(event.dataTransfer.files[0]);
  };

  const submit = handleSubmit((values) => {
    if (uploading) return;

    save.mutate(
      {
        id: category?.id,
        values: {
          ...values,
          description: values.description.trim() || null,
          thumbnail_url: values.thumbnail_url.trim() || null,
        },
      },
      { onSuccess: onDone },
    );
  });

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <Field label="Name" error={errors.name?.message}>
        <input
          {...register("name", {
            onChange: (event) => {
              if (category || dirtyFields.slug) return;

              setValue(
                "slug",
                String(event.target.value)
                  .toLowerCase()
                  .replace(/[^a-z0-9]+/g, "-")
                  .replace(/^-|-$/g, ""),
                { shouldDirty: true },
              );
            },
          })}
          placeholder="e.g. Restaurants"
          aria-invalid={Boolean(errors.name)}
          className={INPUT}
        />
      </Field>

      <Field label="Slug" error={errors.slug?.message}>
        <input
          {...register("slug")}
          placeholder="e.g. restaurants"
          aria-invalid={Boolean(errors.slug)}
          className={INPUT}
        />
      </Field>

      <Field label="Description (optional)">
        <textarea
          {...register("description")}
          rows={3}
          placeholder="Describe this business category..."
          className={`${INPUT} resize-y`}
        />
      </Field>

      {/* Cloudinary thumbnail uploader */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <label className="text-sm font-medium">Category thumbnail</label>
          <span className="text-xs text-muted-foreground">Optional · WebP</span>
        </div>

        <input
          ref={fileInput}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          disabled={uploading}
          className="sr-only"
          aria-label="Choose category thumbnail"
          onChange={(event) => {
            void handleFile(event.target.files?.[0]);
            event.target.value = "";
          }}
        />

        <div
          onDragOver={(event) => {
            event.preventDefault();
            if (!uploading) setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          className={`relative overflow-hidden rounded-2xl border-2 border-dashed transition ${
            dragging
              ? "border-primary bg-primary/5"
              : "border-border bg-muted/20 hover:border-primary/50"
          } ${uploading ? "pointer-events-none opacity-80" : ""}`}
        >
          {preview ? (
            <div className="flex flex-col gap-4 p-3 sm:flex-row sm:items-center">
              <div className="relative aspect-video w-full overflow-hidden rounded-xl border bg-muted sm:w-40">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={preview}
                  alt="Business category thumbnail preview"
                  className="size-full object-cover"
                />
              </div>

              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <CheckCircle2 className="size-4 text-emerald-600" />
                  Thumbnail selected
                </div>

                <p className="text-xs text-muted-foreground">
                  {uploading
                    ? "Uploading optimized WebP image..."
                    : "Your category thumbnail is ready."}
                </p>

                {uploading && (
                  <div className="space-y-1.5 pt-2">
                    <div
                      className="h-1.5 overflow-hidden rounded-full bg-muted"
                      role="progressbar"
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={progress}
                    >
                      <div
                        className="h-full rounded-full bg-primary transition-all"
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                    <p className="text-xs tabular-nums text-muted-foreground">
                      {progress}%
                    </p>
                  </div>
                )}

                <div className="flex flex-wrap gap-2 pt-2">
                  <button
                    type="button"
                    disabled={uploading}
                    onClick={() => fileInput.current?.click()}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border bg-background px-3 text-xs font-medium transition hover:bg-accent disabled:opacity-50"
                  >
                    <RefreshCw className="size-3.5" />
                    Replace
                  </button>

                  <button
                    type="button"
                    disabled={uploading}
                    onClick={removeImage}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-destructive/20 bg-background px-3 text-xs font-medium text-destructive transition hover:bg-destructive/5 disabled:opacity-50"
                  >
                    <Trash2 className="size-3.5" />
                    Remove
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileInput.current?.click()}
              className="flex min-h-40 w-full flex-col items-center justify-center gap-3 p-6 text-center"
            >
              <span className="grid size-12 place-items-center rounded-2xl border bg-background text-primary shadow-sm">
                {uploading ? (
                  <LoaderCircle className="size-6 animate-spin" />
                ) : (
                  <ImagePlus className="size-6" />
                )}
              </span>

              <span className="space-y-1">
                <span className="block text-sm font-semibold">
                  {uploading ? "Uploading image..." : "Upload category thumbnail"}
                </span>
                <span className="block text-xs text-muted-foreground">
                  Drag and drop or click to browse
                </span>
                <span className="block text-xs text-muted-foreground">
                  JPEG, PNG or WebP · Maximum 10 MB
                </span>
              </span>
              <UploadCloud className="size-4 text-muted-foreground" />
            </button>
          )}
        </div>

        {uploadError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-destructive/20 bg-destructive/5 p-3 text-xs text-destructive"
          >
            <X className="mt-0.5 size-4 shrink-0" />
            {uploadError}
          </div>
        )}

        {errors.thumbnail_url && (
          <p role="alert" className="text-xs text-destructive">
            {errors.thumbnail_url.message}
          </p>
        )}

        {thumbnailUrl && !uploading && (
          <p className="flex items-center gap-1.5 break-all text-[11px] text-muted-foreground">
            <ImageIcon className="size-3.5 shrink-0" />
            Cloudinary image URL saved
          </p>
        )}
      </div>

      <div className="grid items-end gap-4 sm:grid-cols-2">
        <Field label="Display order" error={errors.display_order?.message}>
          <input
            type="number"
            min={0}
            {...register("display_order", { valueAsNumber: true })}
            className={INPUT}
          />
        </Field>

        <label className="flex min-h-10 cursor-pointer items-center gap-2 rounded-xl border bg-background px-3.5 py-2.5 text-sm font-medium">
          <input
            type="checkbox"
            {...register("is_active")}
            className="size-4 cursor-pointer accent-primary"
          />
          Active
        </label>
      </div>

      {save.isError && (
        <p
          role="alert"
          className="rounded-xl border border-destructive/20 bg-destructive/5 p-3 text-sm text-destructive"
        >
          {save.error.message}
        </p>
      )}

      <button
        type="submit"
        disabled={
          uploading ||
          save.isPending ||
          (Boolean(category) && !isDirty)
        }
        className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground transition hover:bg-brand-hover active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
      >
        {save.isPending ? (
          <LoaderCircle aria-hidden className="size-4 animate-spin" />
        ) : (
          <Save aria-hidden className="size-4" />
        )}

        {save.isPending
          ? "Saving category..."
          : category
            ? "Save changes"
            : "Create category"}
      </button>
    </form>
  );
}
