"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { SelectMenu, type MenuOption } from "@/components/ui/SelectMenu";
import { setInvoiceStatus } from "@/modules/invoices/actions";
import { STATUS_DOT } from "@/modules/invoices/status-colors";

/** Menu value for what the invoice is now: partially paid invoices still owe money, so they read as Unpaid. */
const current = (display: string) => (display === "partial" ? "unpaid" : display);

/** Drop-down to set the invoice's status by hand: Draft, Sent, Unpaid, Overdue (automatic) or Cancelled (each with its colour dot). */
export function InvoiceStatusMenu({ id, displayStatus }: { id: string; displayStatus: string }) {
  const t = useTranslations("invoices.toolbar");
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const value = current(displayStatus);

  const options: MenuOption[] = [
    { value: "draft", label: t("statusDraft"), dot: STATUS_DOT.draft },
    { value: "sent", label: t("statusSent"), dot: STATUS_DOT.sent },
    { value: "unpaid", label: t("statusUnpaid"), dot: STATUS_DOT.unpaid },
    // Overdue is automatic (unpaid and past its due date): shown, but only the due date can set it.
    { value: "overdue", label: t("statusOverdue"), dot: STATUS_DOT.overdue, disabled: value !== "overdue" },
    { value: "void", label: t("statusVoid"), dot: STATUS_DOT.void },
  ];
  if (value === "paid") options.splice(4, 0, { value: "paid", label: t("statusPaid"), dot: STATUS_DOT.paid, disabled: true });

  function change(next: string) {
    if (next === value) return;
    if (next === "void" && !window.confirm(t("confirmVoid"))) return;
    setError(null);
    // "Unpaid" is not a stored status: it is an issued invoice with a balance, i.e. "sent".
    const stored = next === "unpaid" ? "sent" : next;
    start(async () => {
      const r = await setInvoiceStatus(id, stored);
      if (!r.ok) setError(t(r.reason === "payments" ? "statusHasPayments" : r.reason === "lines" ? "statusNoLines" : r.reason === "missing" ? "statusMissing" : "statusFailed"));
      router.refresh();
    });
  }

  return (
    <div className="relative">
      <div className="w-44">
        <SelectMenu ariaLabel={t("statusLabel")} value={value} disabled={pending} onChange={change} options={options} />
      </div>
      {error && <p role="alert" className="absolute right-0 top-full z-30 mt-2 w-64 rounded-lg bg-danger-soft px-3 py-2 text-xs text-danger shadow-lg">{error}</p>}
    </div>
  );
}
