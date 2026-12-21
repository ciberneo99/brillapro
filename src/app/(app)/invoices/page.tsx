import Link from "next/link";
import { ClickableRow } from "@/components/ClickableRow";
import { CustomerLabel } from "@/components/CustomerLabel";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Card, cn } from "@/components/ui";
import { InvoiceStatusBadge } from "@/components/invoices/InvoiceStatusBadge";
import { formatDateOnly } from "@/lib/dates";
import { formatMoney, quoteNumber } from "@/lib/money";
import { can } from "@/lib/permissions";
import { requireContext } from "@/lib/session";
import { getInvoiceSettings, listInvoices, outstanding, PAGE_SIZE } from "@/modules/invoices/queries";
import { StatusDot } from "@/components/invoices/StatusDot";
import { INVOICE_STATUSES } from "@/modules/invoices/schema";
import { FILTER_ORDER } from "@/modules/invoices/status-colors";

export const metadata = { title: "Invoices" };
type SP = { status?: string; page?: string };

export default async function InvoicesPage({ searchParams }: { searchParams: Promise<SP> }) {
  const ctx = await requireContext();
  if (!can(ctx.role, "invoices:read")) redirect("/dashboard");
  const sp = await searchParams;
  const t = await getTranslations("invoices");
  const cur = ctx.settings.currency;
  const [{ rows, total, page }, settings, owed] = await Promise.all([
    listInvoices({ status: sp.status, page: Number(sp.page) || 1 }),
    getInvoiceSettings(ctx.tenant.id),
    outstanding(),
  ]);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const active = sp.status === "unpaid" || (INVOICE_STATUSES as readonly string[]).includes(sp.status ?? "") ? sp.status : undefined;
  const href = (o: { status?: string; page?: string }) => {
    const p = new URLSearchParams();
    if (o.status) p.set("status", o.status);
    if (o.page) p.set("page", o.page);
    const q = p.toString();
    return q ? `/invoices?${q}` : "/invoices";
  };
  const pill = (on: boolean) => cn("bp-fx bp-fx-nobar rounded-full border px-3 py-1 text-sm", on ? "border-primary bg-primary text-primary-fg" : "border-line bg-surface hover:border-primary hover:bg-primary-soft");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">{t("title")}</h1>
        <div className="flex gap-2">
          {can(ctx.role, "settings:read") && <Link href="/settings/invoices" className="bp-fx inline-flex h-10 items-center rounded-lg border border-line bg-surface px-4 text-sm font-medium hover:border-primary hover:bg-primary-soft">{t("settings")}</Link>}
          {can(ctx.role, "invoices:write") && <Link href="/invoices/new" className="bp-fx bp-fx-solid inline-flex h-10 items-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-fg hover:bg-primary-hover">{t("new")}</Link>}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card accent="blue"><p className="text-sm text-muted">{t("outstanding")}</p><p className="mt-1 text-2xl font-semibold">{formatMoney(owed.open, cur)}</p></Card>
        <Card accent="rose"><p className="text-sm text-muted">{t("overdueAmount")}</p><p className="mt-1 text-2xl font-semibold">{formatMoney(owed.overdue, cur)}</p></Card>
      </div>

      <div className="flex flex-wrap gap-2">
        <Link href={href({})} className={pill(!active)}>{t("all")}</Link>
        {FILTER_ORDER.map((s) => (
          <Link key={s} href={href({ status: s })} className={cn(pill(active === s), "inline-flex items-center gap-2")}>
            <StatusDot status={s} />{s === "unpaid" ? t("unpaid") : t(`status.${s}`)}
          </Link>
        ))}
      </div>

      {rows.length === 0 ? (
        <Card className="text-center"><p className="font-medium">{t("empty")}</p><p className="mt-1 text-sm text-muted">{t("emptyBody")}</p></Card>
      ) : (
        <Card accent="green" className="overflow-x-auto p-0">
          <table className="w-full text-sm">
            <thead className="border-b border-line text-left text-xs uppercase text-muted">
              <tr><th className="p-3">{t("number")}</th><th className="p-3">{t("customer")}</th><th className="p-3">{t("due")}</th><th className="p-3">{t("statusLabel")}</th><th className="p-3 text-right">{t("total")}</th><th className="p-3 text-right">{t("balance")}</th></tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((r) => (
                <ClickableRow key={r.id} href={`/invoices/${r.id}`} className="hover:bg-surface-2">
                  <td className="p-3"><Link href={`/invoices/${r.id}`} className="font-medium text-primary hover:underline">{quoteNumber(settings.invoice_prefix, r.number)}</Link></td>
                  <td className="p-3"><CustomerLabel name={r.customer_name} company={r.customer_company} /></td>
                  <td className="p-3">{formatDateOnly(r.due_date, ctx.settings.date_format)}</td>
                  <td className="p-3"><InvoiceStatusBadge status={r.display_status} /></td>
                  <td className="p-3 text-right">{formatMoney(r.total_cents ?? 0, cur)}</td>
                  <td className="p-3 text-right font-medium">{r.status === "sent" ? formatMoney(r.balance_cents ?? 0, cur) : "—"}</td>
                </ClickableRow>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {pages > 1 && (
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted">{t("page", { page, pages })}</span>
          <div className="flex gap-2">
            {page > 1 && <Link className="bp-fx bp-fx-nobar rounded-lg border border-line px-3 py-1.5 hover:border-primary hover:bg-primary-soft" href={href({ status: active, page: String(page - 1) })}>{t("prev")}</Link>}
            {page < pages && <Link className="bp-fx bp-fx-nobar rounded-lg border border-line px-3 py-1.5 hover:border-primary hover:bg-primary-soft" href={href({ status: active, page: String(page + 1) })}>{t("next")}</Link>}
          </div>
        </div>
      )}
    </div>
  );
}
