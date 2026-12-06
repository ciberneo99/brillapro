import { renderToBuffer } from "@react-pdf/renderer";
import { createElement } from "react";
import { getTranslations } from "next-intl/server";
import { displayUrl } from "@/lib/business";
import { can } from "@/lib/permissions";
import { getAppContext } from "@/lib/session";
import { ChecklistPdf } from "@/modules/checklists/pdf";
import { getTemplate, type TemplateItem } from "@/modules/checklists/queries";
import { listServiceTypes } from "@/modules/services/queries";

export const runtime = "nodejs";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await getAppContext();
  if (!ctx || !can(ctx.role, "checklists:read")) return new Response("Not found", { status: 404 });
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response("Not found", { status: 404 });
  const tpl = await getTemplate(id); // RLS: only this company's templates
  if (!tpl) return new Response("Not found", { status: 404 });

  const groups: { category: string; items: TemplateItem[] }[] = [];
  for (const it of tpl.items) {
    const g = groups.find((x) => x.category === it.category);
    if (g) g.items.push(it); else groups.push({ category: it.category, items: [it] });
  }
  const serviceName = (await listServiceTypes()).find((s) => s.id === tpl.service_type_id)?.name ?? "";
  const locale = ctx.settings.doc_locale as "en" | "es";
  const t = await getTranslations({ locale, namespace: "checklists" });

  const st = ctx.settings;
  const contact = [
    st.phone ? { label: t("contact.phone"), value: st.phone } : null,
    st.email ? { label: t("contact.email"), value: st.email } : null,
    st.website ? { label: t("contact.website"), value: displayUrl(st.website) } : null,
  ].filter((c): c is { label: string; value: string } => c !== null);

  const buffer = await renderToBuffer(
    createElement(ChecklistPdf, { name: tpl.name, serviceName, groups, business: ctx.tenant.name, locale, generalLabel: t("noCategory"), notice: tpl.instructions, contact }) as Parameters<typeof renderToBuffer>[0],
  );
  const file = `${tpl.name}.pdf`.replace(/[^\w.-]+/g, "_");
  return new Response(new Uint8Array(buffer), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `${new URL(req.url).searchParams.has("download") ? "attachment" : "inline"}; filename="${file}"`, "Cache-Control": "private, no-store" },
  });
}
