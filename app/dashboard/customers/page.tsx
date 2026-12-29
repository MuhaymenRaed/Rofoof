import { Suspense } from "react";
import { cookies } from "next/headers";
import { requireAdmin } from "@/lib/auth/dal";
import { getCustomers } from "@/lib/data/dashboard";
import { getShopReport } from "@/lib/data/visitors";
import { askedPeriod, baghdadToday, isPreset, PRESET_COOKIE, presetOf, presetPeriod } from "@/lib/visitors";
import { CustomersTabs } from "@/components/dashboard/customers-tabs";
import { CustomersView } from "@/components/dashboard/customers-view";
import { VisitorReport } from "@/components/dashboard/visitor-report";
import DashboardLoading from "../loading";

type Search = Promise<{ from?: string | string[]; to?: string | string[] }>;

async function CustomersContent({ searchParams }: { searchParams: Search }) {
  await requireAdmin();
  const { from, to } = await searchParams;
  const asked = askedPeriod(from, to);
  const picked = (await cookies()).get(PRESET_COOKIE)?.value;
  const kept = isPreset(picked) ? picked : "month";
  const period = asked ?? presetPeriod(kept);
  const [{ customers, hasMore }, report] = await Promise.all([getCustomers(), getShopReport(period)]);
  return (
    <CustomersTabs
      report={
        <VisitorReport
          key={`${period.from} ${period.to}`}
          initial={report}
          initialPeriod={period}
          initialPreset={asked ? presetOf(asked) : kept}
          today={baghdadToday()}
        />
      }
      clients={<CustomersView initialCustomers={customers} initialHasMore={hasMore} />}
    />
  );
}

/**
 * Dashboard → Customers: who visits the shop, and everyone with an account.
 * `?from=&to=` opens the report on those days, from the overview's visitors.
 */
export default function DashboardCustomersPage({ searchParams }: { searchParams: Search }) {
  return (
    <Suspense fallback={<DashboardLoading />}>
      <CustomersContent searchParams={searchParams} />
    </Suspense>
  );
}
