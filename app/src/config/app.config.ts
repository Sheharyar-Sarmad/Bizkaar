
/**
 * BIZKAAR - APPLICATION CONFIGURATION
 *
 * Central source of truth for application-wide configuration.
 *
 * Responsibilities:
 * - Application identity and branding
 * - Product description and positioning
 * - Platform metadata
 * - Localization defaults
 * - Date and time formatting
 * - Pagination defaults
 * - Static application capabilities
 * - Application behavior defaults
 *
 * IMPORTANT:
 * - No environment variables or secrets.
 * - No tenant-specific configuration.
 * - No subscription-specific permissions or quotas.
 * - No infrastructure connection settings.
 */

export interface ApplicationIdentity {
  readonly name: string;
  readonly legalName: string;
  readonly version: string;
  readonly tagline: string;
  readonly shortDescription: string;
  readonly description: string;
  readonly longDescription: string;
  readonly keywords: readonly string[];
}

export interface PlatformConfiguration {
  readonly type: string;
  readonly architecture: string;
  readonly delivery: string;
  readonly frontend: string;
  readonly backend: string;
  readonly aiService: string;
  readonly supportedPlatforms: readonly string[];
  readonly supportedDevices: readonly string[];
}

export interface LocalizationConfiguration {
  readonly defaultLocale: string;
  readonly defaultTimezone: string;
  readonly defaultCurrency: string;
  readonly defaultCity: string;
  readonly defaultCountry: string;
  readonly supportedLocales: readonly string[];
  readonly supportedCurrencies: readonly string[];
}

export interface PaginationConfiguration {
  readonly defaultPage: number;
  readonly defaultLimit: number;
  readonly maxLimit: number;
  readonly minLimit: number;
}

export interface DateTimeConfiguration {
  readonly dateFormat: string;
  readonly timeFormat: string;
  readonly dateTimeFormat: string;
  readonly storageFormat: string;
  readonly weekStartsOn: number;
}

export interface FeatureConfiguration {
  readonly notifications: boolean;
  readonly ai: boolean;
  readonly integrations: boolean;
  readonly meetings: boolean;
  readonly inventory: boolean;
  readonly accounting: boolean;
  readonly procurement: boolean;
  readonly payroll: boolean;
  readonly analytics: boolean;
}

export interface ApplicationBehavior {
  readonly defaultTheme: "light" | "dark" | "system";
  readonly defaultPageSize: number;
  readonly enableAnimations: boolean;
  readonly enableRequestLogging: boolean;
}

/**
 * Centralized application configuration.
 *
 * Responsibilities:
 * - Expose static application metadata.
 * - Provide platform-wide defaults.
 * - Maintain immutable configuration.
 *
 * This class contains no business logic,
 * infrastructure connections or environment access.
 */
export class ApplicationConfig {
  private static instance: ApplicationConfig | null = null;

  private constructor() {
    Object.freeze(this);
  }

  /**
   * Returns the application-wide singleton instance.
   */
  public static getInstance(): ApplicationConfig {
    if (!ApplicationConfig.instance) {
      ApplicationConfig.instance = new ApplicationConfig();
    }

    return ApplicationConfig.instance;
  }

  /**
   * Application identity and product positioning.
   */
  public get identity(): ApplicationIdentity {
    return Object.freeze({
      name: "Bizkaar",
      legalName: "Bizkaar",
      version: "0.1.0",

      tagline: "Your Business. Connected. Intelligent. In Control.",

      shortDescription:
        "An intelligent business management and automation platform.",

      description:
        "Bizkaar is a comprehensive, multi-tenant Business Management " +
        "and AI-powered Business Operating System designed to centralize " +
        "business operations, financial management, inventory, procurement, " +
        "team collaboration, customer relationships and intelligent automation.",

      longDescription:
        "Bizkaar brings essential business operations together in one " +
        "unified platform. Businesses can manage orders, products, inventory, " +
        "suppliers, procurement, expenses, payroll, accounting, customers, " +
        "employees and financial performance through an integrated workspace. " +
        "Its AI-powered capabilities enable businesses to interact with " +
        "their operational data, analyze business trends, automate workflows, " +
        "manage integrations and execute approved actions through intelligent " +
        "agents. Bizkaar provides tenant-aware access control, configurable " +
        "member permissions, collaboration, notifications, meetings and " +
        "subscription-based business management capabilities.",

      keywords: Object.freeze([
        "Business Management",
        "Business Operating System",
        "Business Automation",
        "AI Business Assistant",
        "Multi-Tenant SaaS",
        "Inventory Management",
        "Order Management",
        "Accounting",
        "Financial Intelligence",
        "Procurement Management",
        "Team Collaboration",
        "Business Analytics",
      ]),
    });
  }

  /**
   * Technical platform information.
   *
   * Bizkaar is delivered exclusively through web browsers.
   * It does not currently provide native desktop or mobile clients.
   */
  public get platform(): PlatformConfiguration {
    return Object.freeze({
      type: "Multi-Tenant SaaS",
      architecture: "Modular Monolith",
      delivery: "Browser-Based",

      frontend: "Next.js Web Application",
      backend: "Next.js Route Handlers",
      aiService: "Python AI Service",

      supportedPlatforms: Object.freeze([
        "Web Browser",
      ]),

      supportedDevices: Object.freeze([
        "Desktop",
        "Tablet",
        "Mobile",
      ]),
    });
  }

  /**
   * Default localization.
   *
   * These are platform defaults, not tenant restrictions.
   * Individual tenants can configure their own regional preferences.
   */
  public get localization(): LocalizationConfiguration {
    return Object.freeze({
      defaultLocale: "en-PK",
      defaultTimezone: "Asia/Karachi",
      defaultCurrency: "PKR",

      defaultCity: "Lahore",
      defaultCountry: "Pakistan",

      supportedLocales: Object.freeze([
        "en-PK",
        "ur-PK",
      ]),

      supportedCurrencies: Object.freeze([
        "PKR",
      ]),
    });
  }

  /**
   * Application pagination defaults.
   */
  public get pagination(): PaginationConfiguration {
    return Object.freeze({
      defaultPage: 1,
      defaultLimit: 20,
      maxLimit: 100,
      minLimit: 1,
    });
  }

  /**
   * Date and time presentation defaults.
   *
   * ISO-8601 is used for date/time storage.
   * Display formatting is handled by the presentation layer.
   */
  public get dateTime(): DateTimeConfiguration {
    return Object.freeze({
      dateFormat: "DD MMM YYYY",
      timeFormat: "hh:mm A",
      dateTimeFormat: "DD MMM YYYY, hh:mm A",

      storageFormat: "ISO-8601",

      weekStartsOn: 1,
    });
  }

  /**
   * Static platform capabilities.
   *
   * These indicate capabilities supported by the platform.
   * They do not override tenant subscriptions,
   * feature entitlements or member permissions.
   */
  public get features(): FeatureConfiguration {
    return Object.freeze({
      notifications: true,
      ai: true,
      integrations: true,
      meetings: true,
      inventory: true,
      accounting: true,
      procurement: true,
      payroll: true,
      analytics: true,
    });
  }

  /**
   * General application behavior defaults.
   */
  public get behavior(): ApplicationBehavior {
    return Object.freeze({
      defaultTheme: "system",
      defaultPageSize: 20,
      enableAnimations: true,
      enableRequestLogging: true,
    });
  }
}

/**
 * Application-wide configuration instance.
 */
export const appConfig = ApplicationConfig.getInstance();

/**
 * Convenient inferred configuration type.
 */
export type AppConfig = ApplicationConfig;