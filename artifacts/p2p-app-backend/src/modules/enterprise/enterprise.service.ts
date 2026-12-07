import { findLiveTenant, listLiveTenants } from "../tenantAccess/tenantAccess.service";

type TenantRecord = { tenantId: string; displayName: string;
  branding?: {logoUrl?:string|null;primaryColor?:string|null;secondaryColor?:string|null;accentColor?:string|null;slogan?:string|null;timezone?:string|null}|null;
  locations?: {id:string;name?:string|null;address?:string|null;city?:string|null;state?:string|null;zipCode?:string|null}[]|null };

const profiles: Record<string, {
  slogan: string;
  timezone: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  category: string;
  tags: string[];
}> = {
  "kmf-fitness": {
    slogan: "",
    timezone: "America/New_York",
    primaryColor: "#22C55E",
    secondaryColor: "#FFFFFF",
    accentColor: "#16A34A",
    category: "Enterprise Gym",
    tags: [],
  },
  "ymca-yonkers": {
    slogan: "",
    timezone: "America/New_York",
    primaryColor: "#005B96",
    secondaryColor: "#FFFFFF",
    accentColor: "#F2C94C",
    category: "Enterprise Gym",
    tags: [],
  },
};

/** Public, versioned tenant data. Never include credentials or internal IDs. */
export const tenantConfiguration = (tenant: TenantRecord) => {
  const profile = profiles[tenant.tenantId] || {
    slogan: "",
    timezone: "America/New_York",
    primaryColor: "#27272A",
    secondaryColor: "#FFFFFF",
    accentColor: "#52525B",
    category: "Enterprise Gym",
    tags: [],
  };
  return {
    schemaVersion: 1,
    id: tenant.tenantId,
    name: tenant.displayName,
    slogan: tenant.branding?.slogan ?? profile.slogan,
    logoUrl: tenant.branding?.logoUrl ?? "",
    timezone: tenant.branding?.timezone ?? profile.timezone,
    primaryColor: tenant.branding?.primaryColor ?? profile.primaryColor,
    secondaryColor: tenant.branding?.secondaryColor ?? profile.secondaryColor,
    accentColor: tenant.branding?.accentColor ?? profile.accentColor,
    photos: [],
    locations: tenant.locations ?? [],
    contact: {},
    category: profile.category,
    tags: profile.tags,
  };
};

export const liveTenantConfigurations = async (query = "", tag = "") => {
  const tenants = await listLiveTenants();
  const normalizedQuery = query.trim().toLowerCase();
  const normalizedTag = tag.trim().toLowerCase();
  return tenants
    .filter((tenant) => {
      const config = tenantConfiguration(tenant);
      const searchable = `${tenant.tenantId} ${tenant.displayName}`.toLowerCase();
      return (
        (!normalizedQuery || searchable.includes(normalizedQuery)) &&
        (!normalizedTag || config.tags.some((item) => item.toLowerCase() === normalizedTag))
      );
    })
    .map(tenantConfiguration);
};

export const liveConfigurationFor = async (tenantId: unknown) => {
  const tenant = await findLiveTenant(tenantId);
  return tenant ? tenantConfiguration(tenant) : null;
};