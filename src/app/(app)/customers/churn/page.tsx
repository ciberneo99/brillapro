import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ClickableRow } from "@/components/ClickableRow";
import { Card } from "@/components/ui";
import { formatDateOnly } from "@/lib/dates";
import { can } from "@/lib/permissions";
import { requireContext } from "@/lib/session";
import { todayIn } from "@/modules/dashboard/queries";
import { CHURN_DAYS, listChurnedCustomers } from "@/modules/customers/churn";
import { displayName } from "@/modules/customers/schema";

export const metadata = { title: "Client churn" };

export default async function ChurnPage() {
  const ctx = await requireContext();
  if (!can(ctx.role, "customers:read") || !can(ctx.role, "jobs:read")) redirect("/dashboard");
  const t = await getTranslations("customers.churn");
  const rows = await listChurnedCustomers(todayIn(ctx.settings.timezone));

  return (
    <div className="mx-auto min-w-0 max-w-5xl space-y-5">
      <div>
        <Link href="/dashboard" className="text-sm text-primary hover:underline">← {t("back")}</Link>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">{t("title", { days: CHURN_DAYS })}</h1>
        <p className="mt-1 text-sm text-muted">{t("subtitle", { days: CHURN_DAYS, count: rows.length })}</p>
      </div>
      {rows.length === 0 ? (
        <Card className="text-center"><p className="font-medium">{t("empty")}</p></Card>
      ) : (
        <Card accent="rose" className="overflow-x-auto p-0">
          <table className="w-full text-sm">
            <thead className="border-b border-line text-left text-xs uppercase text-muted">
              <tr><th className="p-3">{t("name")}</th><th className="p-3">{t("phone")}</th><th className="p-3">{t("email")}</th><th className="p-3">{t("lastJob")}</th></tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((c) => (
                <ClickableRow key={c.id} href={`/customers/${c.id}`} className="hover:bg-surface-2">
                  <td className="p-3"><Link href={`/customers/${c.id}`} className="font-medium text-primary hover:underline">{displayName(c)}</Link></td>
                  <td className="p-3">{c.phone ?? "—"}</td>
                  <td className="p-3">{c.email ?? "—"}</td>
                  <td className="p-3">{c.last_job ? formatDateOnly(c.last_job, ctx.settings.date_format) : t("never")}</td>
                </ClickableRow>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}
