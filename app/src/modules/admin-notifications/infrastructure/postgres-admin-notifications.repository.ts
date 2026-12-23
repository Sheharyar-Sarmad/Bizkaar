import "server-only";

import { databaseConnection } from "@/infrastructure/connections";

import type {
  AdminNotification,
  AdminNotificationListQuery,
  AdminNotificationPage,
  CreateAdminNotificationInput,
} from "../domain/admin-notifications.types";

import type {
  AdminNotificationsRepository,
} from "../domain/admin-notifications.repository";

export class PostgresAdminNotificationsRepository
  implements AdminNotificationsRepository
{
  private get pool() {
    return databaseConnection.getPool();
  }

  async list(
    adminId: string,
    query: AdminNotificationListQuery,
  ): Promise<AdminNotificationPage> {
    const offset = (query.page - 1) * query.limit;

    const result = await this.pool.query<AdminNotification>(
      `
        SELECT *
        FROM public.admin_notifications
        WHERE admin_id = $1
          AND ($2::boolean = FALSE OR is_read = FALSE)
          AND ($5::boolean = FALSE OR is_read = TRUE)
        ORDER BY created_at DESC, id DESC
        LIMIT $3 OFFSET $4
      `,
      [adminId, query.unreadOnly ?? false, query.limit, offset, query.readOnly ?? false],
    );

    const count = await this.pool.query<{ count: string }>(
      `
        SELECT COUNT(*)::text AS count
        FROM public.admin_notifications
        WHERE admin_id = $1
          AND ($2::boolean = FALSE OR is_read = FALSE)
          AND ($3::boolean = FALSE OR is_read = TRUE)
      `,
      [adminId, query.unreadOnly ?? false, query.readOnly ?? false],
    );

    const unread = await this.getUnreadCount(adminId);
    const totalItems = Number(count.rows[0]?.count ?? 0);

    return {
      items: result.rows,
      totalItems,
      unreadCount: unread,
      page: query.page,
      limit: query.limit,
      totalPages: Math.ceil(totalItems / query.limit),
    };
  }

  async getUnreadCount(adminId: string): Promise<number> {
    const result = await this.pool.query<{ count: string }>(
      `
        SELECT COUNT(*)::text AS count
        FROM public.admin_notifications
        WHERE admin_id = $1 AND is_read = FALSE
      `,
      [adminId],
    );

    return Number(result.rows[0]?.count ?? 0);
  }

  async markAsRead(
    adminId: string,
    notificationId: string,
  ): Promise<AdminNotification | null> {
    const result = await this.pool.query<AdminNotification>(
      `
        UPDATE public.admin_notifications
        SET is_read = TRUE,
            read_at = COALESCE(read_at, NOW())
        WHERE id = $1 AND admin_id = $2
        RETURNING *
      `,
      [notificationId, adminId],
    );

    return result.rows[0] ?? null;
  }

  async markAllAsRead(adminId: string): Promise<number> {
    const result = await this.pool.query(
      `
        UPDATE public.admin_notifications
        SET is_read = TRUE, read_at = NOW()
        WHERE admin_id = $1 AND is_read = FALSE
      `,
      [adminId],
    );

    return result.rowCount ?? 0;
  }

  async delete(
    adminId: string,
    notificationId: string,
  ): Promise<boolean> {
    const result = await this.pool.query(
      `
        DELETE FROM public.admin_notifications
        WHERE id = $1 AND admin_id = $2
      `,
      [notificationId, adminId],
    );

    return (result.rowCount ?? 0) > 0;
  }

  async create(
    input: CreateAdminNotificationInput,
  ): Promise<AdminNotification> {
    const result = await this.pool.query<AdminNotification>(
      `
        INSERT INTO public.admin_notifications (
          admin_id, type, title, message, data
        )
        VALUES ($1, $2, $3, $4, $5::jsonb)
        RETURNING *
      `,
      [
        input.admin_id,
        input.type,
        input.title,
        input.message,
        JSON.stringify(input.data ?? {}),
      ],
    );

    return result.rows[0];
  }
}

export const postgresAdminNotificationsRepository =
  new PostgresAdminNotificationsRepository();