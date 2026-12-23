import type { ReactNode } from "react";
import { AdminQueryProvider } from "./query-provider";

export default function AdminLayout({ children }: { children: ReactNode }) {
  return <AdminQueryProvider>{children}</AdminQueryProvider>;
}