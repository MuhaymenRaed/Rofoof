import { Suspense } from "react";
import { requireAdmin } from "@/lib/auth/dal";
import { getAdminOffers, getAdminCoupons } from "@/lib/actions/offers";
import { getSiteSettings } from "@/lib/data/catalog";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { OffersView } from "@/components/dashboard/offers-view";
import { CustomPricingEditor } from "@/components/dashboard/custom-pricing-editor";
import { StoreConfigEditor } from "@/components/dashboard/store-config-editor";
import { CouponsEditor } from "@/components/dashboard/coupons-editor";
import DashboardLoading from "../loading";
import type { ClassicCustomType, CustomPricing } from "@/lib/products";

async function OffersContent() {
  await requireAdmin();
  const supabase = await createSupabaseServerClient();
  const [offers, coupons, siteSettings, pricingRes] = await Promise.all([
    getAdminOffers(),
    getAdminCoupons(),
    getSiteSettings(),
    supabase.from("custom_pricing").select("*").order("kind"),
  ]);

  const pricing: CustomPricing[] = (pricingRes.data ?? []).map((r) => ({
    kind: r.kind as ClassicCustomType,
    unitPrice: r.unit_price,
    waterproofExtra: r.waterproof_extra,
  }));

  return (
    <>
      <StoreConfigEditor initial={siteSettings} />
      <CouponsEditor initialCoupons={coupons} />
      <CustomPricingEditor initialPricing={pricing} />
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
