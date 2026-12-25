import type { TenantAccountStatus } from "../enums/tenant-account-status.enum";
import type { TenantAccount } from "../types/tenant.types";

export class TenantAccountEntity {
  private constructor(
    public readonly id: string,
    public readonly tenantId: string,
    public readonly status: TenantAccountStatus,
    public readonly createdByAdminId: string | null,
    public readonly activatedAt: Date | null,
    public readonly suspendedAt: Date | null,
    public readonly closedAt: Date | null,
    public readonly statusReason: string | null,
    public readonly createdAt: Date,
    public readonly updatedAt: Date,
  ) {}

  public static fromPersistence(
    data: TenantAccount,
  ): TenantAccountEntity {
    return new TenantAccountEntity(
      data.id,
      data.tenant_id,
      data.account_status,
      data.created_by_admin_id,
      data.activated_at,
      data.suspended_at,
      data.closed_at,
      data.status_reason,
      data.created_at,
      data.updated_at,
    );
  }

  public toJSON(): TenantAccount {
    return {
      id: this.id,
      tenant_id: this.tenantId,
      account_status: this.status,
      created_by_admin_id: this.createdByAdminId,
      activated_at: this.activatedAt,
      suspended_at: this.suspendedAt,
      closed_at: this.closedAt,
      status_reason: this.statusReason,
      created_at: this.createdAt,
      updated_at: this.updatedAt,
    };
  }

  public get isActive(): boolean {
    return this.status === "ACTIVE";
  }

  public get isPending(): boolean {
    return this.status === "PENDING";
  }

  public get isSuspended(): boolean {
    return this.status === "SUSPENDED";
  }

  public get isClosed(): boolean {
    return this.status === "CLOSED";
  }
}