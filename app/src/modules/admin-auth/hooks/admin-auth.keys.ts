export const adminAuthKeys = {
  all: ["admin-auth"] as const,
  session: () => [...adminAuthKeys.all, "session"] as const,
};