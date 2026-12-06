/** Dot colour per invoice status: theme tokens (--st-*), so each one keeps its contrast in light and dark mode. */
export const STATUS_DOT: Record<string, string> = {
  draft: "var(--st-draft)",
  sent: "var(--st-sent)",
  unpaid: "var(--st-unpaid)",
  partial: "var(--st-partial)",
  paid: "var(--st-paid)",
  overdue: "var(--st-overdue)",
  void: "var(--st-void)",
};

/** Order of the status filters on the invoices list (unpaid is a list filter, not a stored status). */
export const FILTER_ORDER = ["draft", "sent", "unpaid", "partial", "paid", "overdue", "void"] as const;
