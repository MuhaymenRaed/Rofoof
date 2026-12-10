import { requireAdmin } from "@/lib/auth/dal";
import { SeasonPanel } from "@/components/dashboard/season-controls";
import { HomeNoteEditor } from "@/components/home/home-note-editor";

/**
 * Dashboard → Storefront: how the shop is dressed. The seasonal effects and the
 * message under the home-page hero. Both read and write the settings row that
 * the root layout already hands the store, so there is nothing to fetch here.
 */
export default async function DashboardStorefrontPage() {
  await requireAdmin();
  return (
    <div className="grid gap-5 lg:grid-cols-2 lg:items-start">
      <SeasonPanel />
      <HomeNoteEditor />
    </div>
  );
}
