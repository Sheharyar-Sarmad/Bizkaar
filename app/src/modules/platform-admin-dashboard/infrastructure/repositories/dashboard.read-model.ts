import type { DashboardReadModel } from "./dashboard.repository";
import type { DashboardActivityDTO } from "../../application/dto/dashboard-activity.dto";

export type Query = (text: string, values?: unknown[]) => Promise<{ rows: any[] }>;

const ZONE = "Asia/Karachi";
const DAYS = { "7d": 7, "30d": 30, "90d": 90 } as const;

const EVENTS = `
  SELECT 'tr:' || id AS id, 'TENANT_REGISTERED' AS type, name || ' registered' AS description, created_at AS at
    FROM public.tenants
  UNION ALL
  SELECT 'ta:' || a.id, 'TENANT_ACTIVATED', t.name || ' was activated', a.activated_at
    FROM public.tenant_accounts a JOIN public.tenants t ON t.id = a.tenant_id
    WHERE a.activated_at IS NOT NULL
  UNION ALL
  SELECT 'tx:' || a.id, 'TENANT_SUSPENDED', t.name || ' was suspended', a.suspended_at
    FROM public.tenant_accounts a JOIN public.tenants t ON t.id = a.tenant_id
    WHERE a.suspended_at IS NOT NULL
  UNION ALL
  SELECT 'sc:' || s.id, 'SUBSCRIPTION_CREATED', t.name || ' subscribed to ' || p.name, s.created_at
    FROM public.tenant_subscriptions s
    JOIN public.tenants t ON t.id = s.tenant_id
    JOIN public.subscription_plans p ON p.id = s.plan_id
  UNION ALL
  SELECT 'sx:' || s.id, 'SUBSCRIPTION_CANCELLED', t.name || ' cancelled ' || p.name, s.cancelled_at
    FROM public.tenant_subscriptions s
    JOIN public.tenants t ON t.id = s.tenant_id
    JOIN public.subscription_plans p ON p.id = s.plan_id
    WHERE s.cancelled_at IS NOT NULL
`;

export function createPostgresDashboardReadModel(query: Query): DashboardReadModel {
  return {
    async getOverview() {
      const { rows: [row] } = await query(
        `SELECT
          (SELECT count(*) FROM public.tenants)::int AS total,
          (SELECT count(*) FROM public.tenants
            WHERE created_at >= date_trunc('month', now() AT TIME ZONE $1) AT TIME ZONE $1)::int AS new_this_month,
          (SELECT count(DISTINCT tenant_id) FROM public.tenant_accounts WHERE upper(account_status) = 'ACTIVE')::int AS active,
          (SELECT count(DISTINCT tenant_id) FROM public.tenant_accounts WHERE upper(account_status) = 'SUSPENDED')::int AS suspended,
          (SELECT count(*) FROM public.tenant_subscriptions WHERE upper(status) = 'ACTIVE')::int AS subs_active,
          (SELECT count(*) FROM public.tenant_subscriptions WHERE upper(status) = 'EXPIRED')::int AS subs_expired`,
        [ZONE],
      );

      return {
        tenants: { total: row.total, active: row.active, suspended: row.suspended, newThisMonth: row.new_this_month },
        users: { total: null }, // no tenant users table yet
        subscriptions: { active: row.subs_active, expired: row.subs_expired },
        revenue: { thisMonth: null, lastMonth: null, currency: "PKR" }, // no payments table yet
      };
    },

    async getAnalytics({ period = "30d", from, to }) {
      const end = to ?? new Date();
      let start = from;
      if (!start) {
        start = new Date(end);
        if (period === "12m") start.setUTCMonth(start.getUTCMonth() - 11, 1);
        else start.setUTCDate(start.getUTCDate() - (DAYS[period] - 1));
      }
      const unit = !from && period === "12m" ? "month" : "day";

      const [growth, plans] = await Promise.all([
        query(
          `SELECT to_char(b, 'YYYY-MM-DD') AS date, count(t.id)::int AS count
           FROM generate_series(
             date_trunc($3::text, $1::timestamptz AT TIME ZONE $4),
             $2::timestamptz AT TIME ZONE $4,
             ('1 ' || $3::text)::interval
           ) AS b
           LEFT JOIN public.tenants t ON date_trunc($3::text, t.created_at AT TIME ZONE $4) = b
           GROUP BY b ORDER BY b`,
          [start, end, unit, ZONE],
        ),
        query(
          `SELECT p.name AS plan, count(*)::int AS count
           FROM public.tenant_subscriptions s
           JOIN public.subscription_plans p ON p.id = s.plan_id
           WHERE upper(s.status) = 'ACTIVE'
           GROUP BY p.id, p.name ORDER BY count DESC`,
        ),
      ]);

      return {
        tenantGrowth: growth.rows,
        userGrowth: [],
        revenueTrend: [],
        subscriptionDistribution: plans.rows,
      };
    },

    async getActivity({ limit = 10, cursor }) {
      const [at = null, id = null] = cursor ? Buffer.from(cursor, "base64url").toString().split("|") : [];
      const { rows } = await query(
        `SELECT id, type, description, at, at::text AS at_text
         FROM (${EVENTS}) e
         WHERE $1::timestamptz IS NULL OR (at, id) < ($1::timestamptz, $2::text)
         ORDER BY at DESC, id DESC
         LIMIT $3`,
        [at, id, limit + 1],
      );

      const page = rows.slice(0, limit);
      const last = page[page.length - 1];

      return {
        items: page.map((r): DashboardActivityDTO["items"][number] => ({
          id: r.id, type: r.type, description: r.description, createdAt: r.at,
        })),
        nextCursor: rows.length > limit ? Buffer.from(`${last.at_text}|${last.id}`).toString("base64url") : null,
      };
    },
  };
}