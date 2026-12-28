import { requireAdmin } from "@/lib/auth/dal";
import { NotificationsView } from "@/components/dashboard/notifications-view";
import { getRecipients, getSentNotifications } from "@/lib/data/notifications";
import { countPhones } from "@/lib/push/send";

/**
 * Dashboard → Notifications: messages from the shop to its customers' bells.
 * `?to=<account id>` opens it already addressed, from a row in Customers.
 */
export default async function DashboardNotificationsPage({
  searchParams,
}: {
  searchParams: Promise<{ to?: string | string[] }>;
}) {
  await requireAdmin();
  const { to } = await searchParams;
  const id = typeof to === "string" && /^[0-9a-f-]{36}$/i.test(to) ? to : null;
  const [{ sent, missing }, people, phones] = await Promise.all([
    getSentNotifications(),
    getRecipients(id ? [id] : []),
    countPhones(),
  ]);
  const person = id ? people.get(id) : undefined;
  return (
    <NotificationsView
      key={id ?? ""}
      initial={sent}
      missing={missing}
      phones={phones}
      recipient={person ? { id: person.id, name: person.name, phone: person.phone } : null}
    />
  );
}
