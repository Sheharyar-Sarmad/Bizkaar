
import {
  Activity,
  Bell,
  Building2,
  ChartColumn,
  CreditCard,
  HeartPulse,
  LayoutDashboard,
  ListChecks,
  Package,
  Settings,
  Shapes,
  UserCog,
  type LucideIcon,
} from "lucide-react";

const BASE = "/admin/dashboard";

export const ADMIN_ROUTES = {
  dashboard: BASE,

  // Platform management
  tenants: `${BASE}/tenants`,
  categories: `${BASE}/business-categories`,
  plans: `${BASE}/subscription-plans`,

  // Tenant-specific management
  tenantSubscriptions: `${BASE}/subscriptions`,
  tenantAccounts: `${BASE}/tenant-accounts`,

  // Administration
  adminAccounts: `${BASE}/admin-accounts`,
  notifications: `${BASE}/notifications`,
  activity: `${BASE}/activity-logs`,

  // Platform operations
  health: `${BASE}/system-health`,
  jobs: `${BASE}/background-jobs`,
  analytics: `${BASE}/analytics`,

  // Configuration
  settings: `${BASE}/settings`,
} as const;

export interface AdminNavItem {
  title: string;
  href: (typeof ADMIN_ROUTES)[keyof typeof ADMIN_ROUTES];
  icon: LucideIcon;
  keywords: readonly string[];
  exact?: boolean;
}

export interface AdminNavGroup {
  label: string;
  items: readonly AdminNavItem[];
}

const item = (
  title: string,
  href: AdminNavItem["href"],
  icon: LucideIcon,
  keywords: string,
  exact = false,
): AdminNavItem => ({
  title,
  href,
  icon,
  keywords: keywords.split(" "),
  exact,
});

const R = ADMIN_ROUTES;

export const ADMIN_NAVIGATION: readonly AdminNavGroup[] = [
  {
    label: "Overview",
    items: [
      item("Dashboard", R.dashboard, LayoutDashboard, "home overview"),
    ],
  },

  {
    label: "Platform management",
    items: [
      item(
        "Tenants",
        R.tenants,
        Building2,
        "businesses organizations customers companies",
      ),
      item(
        "Business Categories",
        R.categories,
        Shapes,
        "industries types categories",
      ),
      item(
        "Subscription Plans",
        R.plans,
        Package,
        "pricing packages tiers",
      ),
    ],
  },

  {
    label: "Tenant management",
    items: [
      item(
        "Tenant Subscriptions",
        R.tenantSubscriptions,
        CreditCard,
        "tenant billing renewals payments plans",
      ),
      item(
        "Tenant Accounts",
        R.tenantAccounts,
        UserCog,
        "owners members users access permissions",
      ),
    ],
  },

  {
    label: "Administration",
    items: [
      item(
        "Admin Accounts",
        R.adminAccounts,
        UserCog,
        "staff administrators roles team",
      ),
      item(
        "Notifications",
        R.notifications,
        Bell,
        "alerts inbox announcements",
      ),
      item(
        "Activity Logs",
        R.activity,
        Activity,
        "events history platform actions",
      ),
    ],
  },

  {
    label: "Platform operations",
    items: [
      item(
        "System Health",
        R.health,
        HeartPulse,
        "status uptime monitoring",
      ),
      item(
        "Background Jobs",
        R.jobs,
        ListChecks,
        "queues workers tasks cron",
      ),
      item(
        "Platform Analytics",
        R.analytics,
        ChartColumn,
        "metrics reports usage",
      ),
    ],
  },

  {
    label: "Preferences",
    items: [
      item(
        "Settings",
        R.settings,
        Settings,
        "configuration preferences platform security",
      ),
    ],
  },
];

export function isRouteActive(
  pathname: string,
  { href, exact }: AdminNavItem,
): boolean {
  if (exact) {
    return pathname === href;
  }

  return pathname === href || pathname.startsWith(`${href}/`);
}
