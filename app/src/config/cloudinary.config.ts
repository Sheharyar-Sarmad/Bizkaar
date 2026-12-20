
import "server-only";

import { v2 as cloudinary } from "cloudinary";

import { env } from "@/config/env";

/**
 * BIZKAAR - CLOUDINARY CONFIGURATION
 *
 * Centralized Cloudinary SDK configuration.
 *
 * Responsibilities:
 * - Initialize Cloudinary SDK.
 * - Configure authentication.
 * - Expose the configured Cloudinary client.
 *
 * IMPORTANT:
 * - Credentials are loaded from validated environment variables.
 * - This module is server-side only.
 * - Never expose Cloudinary API secrets to the client.
 */

class CloudinaryConfig {
  private static instance: CloudinaryConfig | null = null;

  private readonly client: typeof cloudinary;

  private constructor() {
    if (!env.isCloudinaryConfigured) {
      throw new Error(
        "Cloudinary is not configured. Please provide all required Cloudinary environment variables.",
      );
    }

    this.client = cloudinary;

    this.client.config({
      cloud_name: env.cloudinary.cloudName!,
      api_key: env.cloudinary.apiKey!,
      api_secret: env.cloudinary.apiSecret!,
      secure: true,
    });

    Object.freeze(this);
  }

  /**
   * Returns the Cloudinary configuration singleton.
   */
  public static getInstance(): CloudinaryConfig {
    if (!CloudinaryConfig.instance) {
      CloudinaryConfig.instance = new CloudinaryConfig();
    }

    return CloudinaryConfig.instance;
  }

  /**
   * Returns the configured Cloudinary SDK client.
   */
  public getClient(): typeof cloudinary {
    return this.client;
  }

  /**
   * Checks whether Cloudinary credentials are configured.
   */
  public get isConfigured(): boolean {
    return env.isCloudinaryConfigured;
  }
}

/**
 * Application-wide Cloudinary configuration instance.
 */
export const cloudinaryConfig = CloudinaryConfig.getInstance();

/**
 * Configured Cloudinary SDK client.
 */
export const cloudinaryClient = cloudinaryConfig.getClient();