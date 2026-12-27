import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SectionView } from "@/components/sections/section-view";
import { getCategories, getPopularityRanking } from "@/lib/data/catalog";
import { getSectionStyles } from "@/lib/data/sections";
import StoreLoading from "../../store/loading";

type Props = { params: Promise<{ code: string }> };

/**
 * One page per category. The banner, falling shapes and music it wears come
 * from section_styles through the store provider; the products are the store's
 * own. Filters live in the URL and are read on the client inside Suspense, as
 * on /store.
 */
export default async function SectionPage({ params }: Props) {
  const [{ code }, categories, popularity] = await Promise.all([
    params,
    getCategories(),
    getPopularityRanking(),
  ]);
  // An empty list means the read failed, not that every section is gone: a
  // dropped request must not tell a shopper (or a search engine) this page
  // doesn't exist.
  if (categories.length > 0 && !categories.some((c) => c.code === code)) notFound();

  return (
    <Suspense fallback={<StoreLoading />}>
      {/* Keyed so moving between sections starts each one afresh. */}
      <SectionView key={code} code={code} popularity={popularity} />
    </Suspense>
  );
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [{ code }, categories, styles] = await Promise.all([params, getCategories(), getSectionStyles()]);
  const category = categories.find((c) => c.code === code);
  if (!category) return {};

  const style = styles[code];
  const title = style?.titleAr || category.nameAr;
  const description =
    style?.taglineAr || `${category.nameAr} من رفوف: صناعة عراقية وتوصيل لجميع محافظات العراق.`;
  return {
    title,
    description,
    alternates: { canonical: `/section/${code}` },
    openGraph: {
      type: "website",
      siteName: "رفوف · rofoof",
      locale: "ar_IQ",
      title: `${title} · رفوف`,
      description,
      images: [style?.imageUrl || "/logo.png"],
    },
  };
}
