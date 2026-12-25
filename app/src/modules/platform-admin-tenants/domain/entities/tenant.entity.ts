import type { Tenant } from "../types/tenant.types";

export class TenantEntity {
  private constructor(
    public readonly id: string,
    public readonly name: string,
    public readonly legalName: string | null,
    public readonly slug: string,
    public readonly businessCategoryId: string,
    public readonly timezone: string,
    public readonly locale: string,
    public readonly createdAt: Date,
    public readonly updatedAt: Date,
  ) {}

  public static fromPersistence(data: Tenant): TenantEntity {
    return new TenantEntity(
      data.id,
      data.name,
      data.legal_name,
      data.slug,
      data.business_category_id,
      data.timezone,
      data.locale,
      data.created_at,
      data.updated_at,
    );
  }

  public toJSON(): Tenant {
    return {
      id: this.id,
      name: this.name,
      legal_name: this.legalName,
      slug: this.slug,
      business_category_id: this.businessCategoryId,
      timezone: this.timezone,
      locale: this.locale,
      created_at: this.createdAt,
      updated_at: this.updatedAt,
    };
  }
}