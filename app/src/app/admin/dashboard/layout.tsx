
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import AdminShell from "./admin-shell";
import { getAdmin } from "@/modules/admin-auth/services/get-admin";
import { SIDEBAR_COOKIE } from "@/components/navigation/AdminSidebar";

interface DashboardLayoutProps {
  children: React.ReactNode;
}


export default async function DashboardLayout({
  children,
}: DashboardLayoutProps) {
  const admin = await getAdmin();

  if (!admin) {
    redirect("/admin/sign-in");
  }

  const cookieStore = await cookies();

  const defaultCollapsed =
    cookieStore.get(SIDEBAR_COOKIE)?.value === "collapsed";

  return (
    <AdminShell
      admin={{
        name: [
          admin.account.firstName,
          admin.account.lastName,
        ]
          .filter(Boolean)
          .join(" ") || admin.account.accountName,
        email: admin.account.email,
        role: "Platform Administrator",
      }}
      defaultCollapsed={defaultCollapsed}
    >
      {children}
    </AdminShell>
  );
}
