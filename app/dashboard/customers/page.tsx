import { Suspense } from "react";
import { requireAdmin } from "@/lib/auth/dal";
import { getCustomers } from "@/lib/data/dashboard";
import { getVisitorReport } from "@/lib/data/visitors";
import { CustomersView } from "@/components/dashboard/customers-view";
import { VisitorReport } from "@/components/dashboard/visitor-report";
import DashboardLoading from "../loading";

async function CustomersContent() {
  await requireAdmin();
  const [{ customers, hasMore }, report] = await Promise.all([getCustomers(), getVisitorReport(30)]);
  return (
    <div className="space-y-5">
      <VisitorReport initial={report} initialDays={30} />
      <CustomersView initialCustomers={customers} initialHasMore={hasMore} />
    </div>
  );
}

/** Dashboard → Customers: who visits the shop, and everyone with an account. */
export default function DashboardCustomersPage() {
  return (
    <Suspense fallback={<DashboardLoading />}>
      <CustomersContent />
    </Suspense>
  );
}
