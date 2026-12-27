import { Suspense } from "react";
import type { Metadata } from "next";
import { SpecialView } from "@/components/special/special-view";
import StoreLoading from "../store/loading";

export const metadata: Metadata = {
  title: "الطلب الخاص",
  description:
    "صمّم ستكراتك وبروشاتك وميدالياتك وبوستراتك بصورك أنت مع رفوف — معاينة قبل الطباعة وتوصيل لجميع محافظات العراق.",
  alternates: { canonical: "/special" },
};

/**
 * Custom products (docs/special-orders.sql). Everything it shows travels with
 * the store provider and every filter lives in the URL, read on the client
 * inside Suspense — so, like the store, the page itself prerenders.
 */
export default function SpecialPage() {
  return (
    <Suspense fallback={<StoreLoading />}>
      <SpecialView />
    </Suspense>
  );
}
