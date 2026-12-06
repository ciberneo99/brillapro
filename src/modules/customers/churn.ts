import "server-only";
import { createClient } from "@/lib/supabase/server";

export const CHURN_DAYS = 60;

export type ChurnedCustomer = {
  id: string; first_name: string; last_name: string; company_name: string;
  phone: string | null; email: string | null; last_job: string | null;
};

const shiftDays = (iso: string, days: number) => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString().slice(0, 10);
};

/** Active customers with no (non-cancelled) job scheduled in the last 60 days or in the future. */
export async function listChurnedCustomers(today: string): Promise<ChurnedCustomer[]> {
  const supabase = await createClient();
  const cutoff = shiftDays(today, CHURN_DAYS);
  const [{ data: custs }, { data: jobs }] = await Promise.all([
    supabase.from("customers").select("id,first_name,last_name,company_name,phone,email").eq("status", "active").limit(20000),
    supabase.from("jobs").select("customer_id,scheduled_date").neq("status", "cancelled").order("scheduled_date", { ascending: false }).limit(50000),
  ]);
  const last = new Map<string, string>();
  for (const j of jobs ?? []) if (!last.has(j.customer_id)) last.set(j.customer_id, j.scheduled_date);
  return (custs ?? [])
    .map((c) => ({ ...c, last_job: last.get(c.id) ?? null }))
    .filter((c) => !c.last_job || c.last_job < cutoff)
    .sort((a, b) => (a.last_job ?? "").localeCompare(b.last_job ?? ""));
}
