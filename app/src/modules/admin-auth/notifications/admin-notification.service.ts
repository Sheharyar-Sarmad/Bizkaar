import "server-only";

import type { PoolClient } from "pg";

import { databaseConnection } from
  "@/infrastructure/connections/database.connection";

import type {
  AdminNotification,
  AdminNotificationListInput,
  CreateAdminNotificationInput,
} from "@/modules/admin-auth/types/admin-auth.types";

interface AdminNotificationRow {
  id: string;
  admin_id: string;
  type: AdminNotification["type"];
  title: string;
  message: string;
  data: Record<string, unknown> | null;
  is_read: boolean;
  read_at: Date | null;
  created_at: Date;
}

function mapNotification(
  row: AdminNotificationRow,
): AdminNotification {
  return {
    id: row.id,
    adminId: row.admin_id,
    type: row.type,
    title: row.title,
    message: row.message,
    data: row.data,
    isRead: row.is_read,
    readAt: row.read_at,
    createdAt: row.created_at,
  };
}

export class AdminNotificationService {
  private readonly pool = databaseConnection.getPool();

  public async create(
    input: CreateAdminNotificationInput,
    client?: PoolClient,
  ): Promise<AdminNotification> {
    const executor = (client ?? this.pool) as PoolClient;

    const result = await executor.query<AdminNotificationRow>(
      `
        INSERT INTO public.admin_notifications (
          admin_id,
          type,
          title,
          message,
          data
        )
        VALUES ($1, $2, $3, $4, $5)
        RETURNING
          id,
          admin_id,
          type,
          title,
          message,
          data,
          is_read,
          read_at,
          created_at
      `,
      [
        input.adminId,
        input.type,
        input.title,
        input.message,
        input.data ?? null,
      ],
    );

    return mapNotification(result.rows[0]);
  }

  public async list(
    input: AdminNotificationListInput,
  ): Promise<AdminNotification[]> {
    const limit = Math.min(
      Math.max(input.limit ?? 20, 1),
      100,
    );

    const offset = Math.max(input.offset ?? 0, 0);

    const result = await this.pool.query<AdminNotificationRow>(
      `
        SELECT
          id,
          admin_id,
          type,
          title,
          message,
          data,
          is_read,
          read_at,
          created_at
        FROM public.admin_notifications
        WHERE admin_id = $1
        ORDER BY created_at DESC
        LIMIT $2
        OFFSET $3
      `,
      [input.adminId, limit, offset],
    );

    return result.rows.map(mapNotification);
  }

  public async markAsRead(
    adminId: string,
    notificationId: string,
  ): Promise<AdminNotification | null> {
    const result = await this.pool.query<AdminNotificationRow>(
      `
        UPDATE public.admin_notifications
        SET
          is_read = TRUE,
          read_at = COALESCE(read_at, NOW())
        WHERE id = $1
          AND admin_id = $2
        RETURNING
          id,
          admin_id,
          type,
          title,
          message,
          data,
          is_read,
          read_at,
          created_at
      `,
      [notificationId, adminId],
    );

    return result.rows[0]
      ? mapNotification(result.rows[0])
      : null;
  }

  public async markAllAsRead(adminId: string): Promise<number> {
    const result = await this.pool.query(
      `
        UPDATE public.admin_notifications
        SET
          is_read = TRUE,
          read_at = COALESCE(read_at, NOW())
        WHERE admin_id = $1
          AND is_read = FALSE
      `,
      [adminId],
    );

    return result.rowCount ?? 0;
  }

  public async getUnreadCount(adminId: string): Promise<number> {
    const result = await this.pool.query<{ count: string }>(
      `
        SELECT COUNT(*)::text AS count
        FROM public.admin_notifications
        WHERE admin_id = $1
          AND is_read = FALSE
      `,
      [adminId],
    );

    return Number(result.rows[0]?.count ?? 0);
  }
}

export const adminNotificationService =
  new AdminNotificationService();