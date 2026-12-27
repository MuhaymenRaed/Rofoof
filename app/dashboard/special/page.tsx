import { Suspense } from "react";
import { requireAdmin } from "@/lib/auth/dal";
import { getAllSpecialProducts } from "@/lib/data/special";
import { SpecialManager } from "@/components/dashboard/special-manager";
import DashboardLoading from "../loading";

async function SpecialContent() {
  await requireAdmin();
  const { products, missing } = await getAllSpecialProducts();
  return <SpecialManager initial={products} missing={missing} />;
}

/** Dashboard → Special orders: the custom products on /special. */
export default function DashboardSpecialPage() {
  return (
    <Suspense fallback={<DashboardLoading />}>
      <SpecialContent />
    </Suspense>
  );
}
