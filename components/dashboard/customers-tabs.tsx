"use client";

import { useState, type ReactNode } from "react";
import { useCatalog } from "@/components/providers/store-provider";
import { Choice } from "@/components/dashboard/visitor-report";

/**
 * The report and the clients, one at a time: under the whole report, the list
 * would be many screens down on a phone. Both stay mounted, so a period or a
 * search survives going to the other and back.
 */
export function CustomersTabs({ report, clients }: { report: ReactNode; clients: ReactNode }) {
  const { t } = useCatalog();
  const [shown, setShown] = useState<"report" | "clients">("report");
  return (
    <div className="space-y-4">
      <div className="rounded-xl bg-surface sm:w-80">
        <Choice
          label={t("dash.customers")}
          options={[
            { id: "report", name: t("dash.report.tab") },
            { id: "clients", name: t("dash.customers") },
          ]}
          value={shown}
          onPick={setShown}
        />
      </div>
      <div hidden={shown !== "report"}>{report}</div>
      <div hidden={shown !== "clients"}>{clients}</div>
    </div>
  );
}
