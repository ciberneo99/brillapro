import { redirect } from "next/navigation";

/** The editor now lives on the checklist page itself (same sheet, editable in place). */
export default async function TemplateRedirect({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  redirect(/^[0-9a-f-]{36}$/i.test(id) ? `/notebook/checklists?t=${id}&edit=1` : "/notebook/checklists");
}
