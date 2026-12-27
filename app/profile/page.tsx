import type { Metadata } from "next";
import { ProfileView } from "@/components/profile/profile-view";
import { requireUser } from "@/lib/auth/dal";
import { getProfilePage } from "@/lib/data/profile";

export const metadata: Metadata = {
  title: "حسابي",
  robots: { index: false },
};

/** The customer's own page: who they are, their orders and their settings. */
export default async function ProfilePage() {
  const user = await requireUser("/profile");
  const profile = await getProfilePage(user.id);
  return (
    <ProfileView name={user.name} email={user.email} isAdmin={user.role === "admin"} profile={profile} />
  );
}
