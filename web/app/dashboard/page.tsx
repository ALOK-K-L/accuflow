// web/app/dashboard/page.tsx
import { auth } from "../../auth";
import { redirect } from "next/navigation";
import { AdminConsole } from "./components/AdminConsole";
import { ChurchPortal } from "./components/ChurchPortal";

export default async function DashboardRouterPage() {
  const session = await auth();

  // 1. Boot out anyone not logged in
  if (!session?.user) {
    redirect("/login");
  }

  // 2. Traffic Controller: Route based on role
  if (session.user.role === "ADMIN") {
    // Send Master Admins to the Setup Wizard
    return <AdminConsole session={session} />;
  }

  // 3. Send everyone else (Forane, Parish, Substation) to the Financial Ledger
  return <ChurchPortal session={session} />;
}