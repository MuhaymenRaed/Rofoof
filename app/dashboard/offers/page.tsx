import { Suspense } from "react";
import { requireAdmin } from "@/lib/auth/dal";
import { getAdminOffers, getAdminCoupons } from "@/lib/actions/offers";
import { getSiteSettings } from "@/lib/data/catalog";
import { OffersView } from "@/components/dashboard/offers-view";
import { StoreConfigEditor } from "@/components/dashboard/store-config-editor";
import { CouponsEditor } from "@/components/dashboard/coupons-editor";
import DashboardLoading from "../loading";

async function OffersContent() {
  await requireAdmin();
  const [offers, coupons, siteSettings] = await Promise.all([
    getAdminOffers(),
    getAdminCoupons(),
    getSiteSettings(),
  ]);

  return (
    <>
      <StoreConfigEditor initial={siteSettings} />
      <CouponsEditor initialCoupons={coupons} />
      <OffersView initialOffers={offers} />
    </>
  );
}

export default function DashboardOffersPage() {
  return (
    <Suspense fallback={<DashboardLoading />}>
      <OffersContent />
    </Suspense>
  );
}
