import { STATUS_DOT } from "@/modules/invoices/status-colors";

export function StatusDot({ status }: { status: string }) {
  return <span aria-hidden className="inline-block h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: STATUS_DOT[status] ?? STATUS_DOT.draft }} />;
}
