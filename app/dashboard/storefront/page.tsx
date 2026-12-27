import { requireAdmin } from "@/lib/auth/dal";
import { HomeMusicPanel } from "@/components/dashboard/home-music-panel";
import { SeasonPanel } from "@/components/dashboard/season-controls";
import { SectionsManager } from "@/components/dashboard/sections-manager";
import { HomeNoteEditor } from "@/components/home/home-note-editor";
import { getPopularityRanking } from "@/lib/data/catalog";
import { sectionStylesMissing } from "@/lib/data/sections";

/**
 * Dashboard → Storefront: how the shop is dressed. The seasonal effects, the
 * message under the home-page hero, the home page's two tracks, and every
 * section's own look and sound. The root layout already hands the store them all, so what is fetched here is only
 * which products to picture a section with, and whether its table exists yet.
 */
export default async function DashboardStorefrontPage() {
  await requireAdmin();
  const [popularity, missing] = await Promise.all([getPopularityRanking(), sectionStylesMissing()]);
  return (
    <div className="space-y-5">
      <div className="grid gap-5 lg:grid-cols-2 lg:items-start">
        <SeasonPanel />
        <HomeNoteEditor />
      </div>
      <HomeMusicPanel />
      <SectionsManager popularity={popularity} missing={missing} />
    </div>
  );
}
