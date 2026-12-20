"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui";

/** Red "Delete customer" menu item that opens a warning window; the delete itself is a server action (owner/admin only). */
export function DeleteCustomerButton({ name, action, itemClass }: { name: string; action: () => Promise<void>; itemClass: string }) {
  const t = useTranslations("customers.profile");
  const tc = useTranslations("common");
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={`${itemClass} text-danger`}>
        <Trash2 className="h-4 w-4" aria-hidden />{t("deleteCustomer")}
      </button>
      {open && createPortal(
        <dialog
          ref={(el) => { if (el && !el.open) el.showModal(); }}
          onClose={() => setOpen(false)} onClick={(e) => { if (e.target === e.currentTarget && !pending) setOpen(false); }}
          aria-labelledby="delete-customer-title"
          className="m-auto w-[min(28rem,calc(100vw-2rem))] rounded-2xl border border-danger/40 bg-surface p-0 text-fg shadow-xl backdrop:bg-black/50"
        >
          <form action={async () => { setPending(true); await action(); }} className="space-y-4 p-5">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-danger-soft text-danger"><AlertTriangle className="h-5 w-5" aria-hidden /></span>
              <div>
                <h2 id="delete-customer-title" className="text-lg font-semibold">{t("deleteTitle", { name })}</h2>
                <p className="mt-1 text-sm text-muted">{t("deleteWarning")}</p>
                <p className="mt-2 text-sm text-muted">{t("deleteHint")}</p>
              </div>
            </div>
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button type="button" variant="secondary" disabled={pending} onClick={() => setOpen(false)}>{tc("cancel")}</Button>
              <Button type="submit" variant="danger" disabled={pending}>{pending ? tc("loading") : t("deleteConfirm")}</Button>
            </div>
          </form>
        </dialog>,
        document.body,
      )}
    </>
  );
}
