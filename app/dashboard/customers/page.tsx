import { Suspense } from "react";
import { cookies } from "next/headers";
import { requireAdmin } from "@/lib/auth/dal";
import { getCustomers } from "@/lib/data/dashboard";
import { getShopReport } from "@/lib/data/visitors";
import { isPreset, PRESET_COOKIE, presetPeriod } from "@/lib/visitors";
import { CustomersTabs } from "@/components/dashboard/customers-tabs";
import { CustomersView } from "@/components/dashboard/customers-view";
import { VisitorReport } from "@/components/dashboard/visitor-report";
import DashboardLoading from "../loading";

async function CustomersContent() {
  await requireAdmin();
  const picked = (await cookies()).get(PRESET_COOKIE)?.value;
  const preset = isPreset(picked) ? picked : "month";
  const period = presetPeriod(preset);
  const [{ customers, hasMore }, report] = await Promise.all([getCustomers(), getShopReport(period)]);
  return (
    <CustomersTabs
      report={<VisitorReport initial={report} initialPeriod={period} initialPreset={preset} />}
      clients={<CustomersView initialCustomers={customers} initialHasMore={hasMore} />}
    />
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
