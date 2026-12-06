import Link from "next/link";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { Check, Plus, Printer, Settings, X } from "lucide-react";
import { ChecklistBoard, type BoardLabels } from "@/components/checklists/ChecklistBoard";
import { headFor } from "@/components/checklists/sheet-style";
import { Alert, Button, Card, Field, Input, Select, cn } from "@/components/ui";
import { can } from "@/lib/permissions";
import { requireContext } from "@/lib/session";
import { activateTemplate, createTemplate } from "@/modules/checklists/actions";
import { getTemplate, listTemplates, type TemplateItem } from "@/modules/checklists/queries";
import { displayUrl } from "@/lib/business";
import { SAMPLE_KEYS, sampleForService, sampleName, sampleNotice, sampleSections } from "@/modules/checklists/sample";
import { listServiceTypes } from "@/modules/services/queries";

export const metadata = { title: "Cleaning Checklist" };

export default async function ChecklistsPage({ searchParams }: { searchParams: Promise<{ error?: string; t?: string; new?: string; edit?: string; saved?: string }> }) {
  const ctx = await requireContext();
  if (!can(ctx.role, "checklists:read")) redirect("/dashboard");
  const sp = await searchParams;
  const t = await getTranslations("checklists");
  const canEdit = can(ctx.role, "checklists:write");
  const [templates, types] = await Promise.all([listTemplates(), listServiceTypes()]);

  // Order tabs like the service types, active checklists first within each type.
  const order = new Map(types.map((s, i) => [s.id, i]));
  const tabs = [...templates].sort((a, b) => (order.get(a.service_type_id) ?? 99) - (order.get(b.service_type_id) ?? 99) || Number(b.is_active) - Number(a.is_active) || a.name.localeCompare(b.name));
  const showNew = canEdit && (sp.new === "1" || tabs.length === 0);
  const current = showNew ? null : tabs.find((x) => x.id === sp.t) ?? tabs[0] ?? null;
  const tpl = current ? await getTemplate(current.id) : null;
  const editing = canEdit && !!tpl && sp.edit === "1";
  const locale = await getLocale();

  const groups: { category: string; items: TemplateItem[] }[] = [];
  for (const it of tpl?.items ?? []) {
    const g = groups.find((x) => x.category === it.category);
    if (g) g.items.push(it); else groups.push({ category: it.category, items: [it] });
  }

  const labels: BoardLabels = {
    name: t("templateName"), instructions: t("instructions"), section: t("board.section"), general: t("noCategory"), task: t("task"), note: t("taskInstructions"), addTask: t("addTask"),
    addSection: t("board.addSection"), newSection: t("board.newSection"), deleteSection: t("board.deleteSection"), confirmDeleteSection: t("board.confirmDeleteSection"),
    deleteTask: t("deleteTask"), included: t("board.included"), excluded: t("board.excluded"), dragTask: t("board.dragTask"), dragSection: t("board.dragSection"),
    moveUp: t("moveUp"), moveDown: t("moveDown"), save: t("board.save"), saving: t("board.saving"), saved: t("board.saved"), unsaved: t("board.unsaved"), error: t("board.error"),
    empty: t("emptyItems"), hint: t("board.hint"), loadSample: t("board.loadSample"), samplePicker: t("board.samplePicker"), confirmSample: t("board.confirmSample"),
    notice: t("board.notice"), importImage: t("board.importImage"), importing: t("board.importing"),
    importFailed: { denied: t("board.importFailed.denied"), type: t("board.importFailed.type"), size: t("board.importFailed.size"), disabled: t("board.importFailed.disabled"), failed: t("board.importFailed.failed"), empty: t("board.importFailed.empty") },
  };

  const st = ctx.settings;
  const contact = [
    st.phone ? { label: t("contact.phone"), value: st.phone } : null,
    st.email ? { label: t("contact.email"), value: st.email } : null,
    st.website ? { label: t("contact.website"), value: displayUrl(st.website) } : null,
  ].filter((c): c is { label: string; value: string } => c !== null);

  const pill = (on: boolean) => cn("bp-fx bp-fx-nobar inline-flex h-11 items-center rounded-full border px-5 text-[15px] font-medium", on ? "border-primary bg-primary text-primary-fg" : "border-line bg-surface text-muted hover:border-primary hover:bg-primary-soft hover:text-fg");

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <Link href="/notebook" className="text-sm text-muted hover:text-fg">← {t("backNotebook")}</Link>
      {sp.error && <Alert>{t("invalid")}</Alert>}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav aria-label={t("title")} className="flex flex-wrap gap-2.5">
          {tabs.map((x) => (
            <Link key={x.id} href={`/notebook/checklists?t=${x.id}`} aria-current={current?.id === x.id ? "page" : undefined} className={pill(current?.id === x.id)}>{x.name}</Link>
          ))}
          {canEdit && (
            <Link href="/notebook/checklists?new=1" aria-current={showNew ? "page" : undefined} className={cn(pill(showNew), "gap-1.5")}><Plus className="h-4 w-4" aria-hidden />{t("newTemplate")}</Link>
          )}
        </nav>
        {tpl && (
          <div className="flex gap-2.5">
            {canEdit && (
              <Link href={editing ? `/notebook/checklists?t=${tpl.id}` : `/notebook/checklists?t=${tpl.id}&edit=1`} aria-current={editing ? "true" : undefined} className={cn("bp-fx inline-flex h-11 items-center gap-2 rounded-xl border px-5 text-[15px] font-medium", editing ? "border-primary bg-primary-soft text-primary" : "border-line bg-surface hover:border-primary hover:bg-primary-soft")}>
                {editing ? <Check className="h-[18px] w-[18px]" aria-hidden /> : <Settings className="h-[18px] w-[18px]" aria-hidden />}{editing ? t("board.done") : t("edit")}
              </Link>
            )}
            {tpl.items.length > 0 && (
              <a href={`/notebook/checklists/${tpl.id}/pdf`} target="_blank" rel="noopener" className="bp-fx bp-fx-solid inline-flex h-11 items-center gap-2 rounded-xl bg-fg px-5 text-[15px] font-medium text-bg hover:opacity-90">
                <Printer className="h-[18px] w-[18px]" aria-hidden />{t("printShare")}
              </a>
            )}
          </div>
        )}
      </div>

      {showNew && types.length > 0 && (
        <Card accent="green">
          <h2 className="mb-3 text-base font-semibold">{t("newTemplate")}</h2>
          <form action={createTemplate} className="grid gap-3 sm:grid-cols-2">
            <Field label={t("templateName")} htmlFor="name"><Input id="name" name="name" required maxLength={120} /></Field>
            <Field label={t("serviceType")} htmlFor="service_type_id">
              <Select id="service_type_id" name="service_type_id" required>
                {types.filter((s) => s.is_active).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </Select>
            </Field>
            <div className="sm:col-span-2"><Button type="submit">{t("create")}</Button></div>
          </form>
        </Card>
      )}

      {tpl && editing && (
        <>
          {!current?.is_active && (
            <form action={activateTemplate.bind(null, tpl.id)} className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-surface p-3 text-sm">
              <span className="text-muted">{t("inactiveNote")}</span>
              <Button type="submit" variant="secondary">{t("makeActive")}</Button>
            </form>
          )}
          <ChecklistBoard
            key={tpl.id} templateId={tpl.id} labels={labels} initialName={tpl.name} initialInstructions={tpl.instructions ?? ""}
            initial={groups.map((g) => ({ category: g.category, items: g.items.map((i) => ({ id: i.id, title: i.title, instructions: i.instructions, included: i.included })) }))}
            samples={SAMPLE_KEYS.map((k) => ({ key: k, name: sampleName(k, locale), sections: sampleSections(k, locale), notice: sampleNotice(locale) }))}
            contact={contact}
            defaultSample={sampleForService(types.find((x) => x.id === tpl.service_type_id)?.code)}
          />
        </>
      )}

      {tpl && !editing && (
        <article className="rounded-3xl border border-line bg-surface px-5 py-8 shadow-card sm:px-10 sm:py-12">
          <h1 className="text-center text-4xl font-extrabold uppercase tracking-[0.1em] text-fg sm:text-6xl">{tpl.name}</h1>

          {groups.length === 0 ? (
            <p className="mt-10 text-center text-muted">{t("emptyItems")}</p>
          ) : (
            <div className="mt-10 grid gap-x-9 gap-y-9 md:grid-cols-2">
              {groups.map((g, gi) => (
                <section key={g.category || "_"} className="min-w-0">
                  <h2 className="rounded-full px-5 py-3.5 text-center text-[15px] font-bold uppercase tracking-[0.12em] text-white" style={{ backgroundImage: headFor(gi) }}>
                    {g.category || t("noCategory")}
                  </h2>
                  <ul className="mt-4 space-y-3 px-1.5">
                    {g.items.map((it) => (
                      <li key={it.id} className="flex items-start gap-3.5">
                        {it.included
                          ? <Check className="mt-0.5 h-5 w-5 shrink-0 text-fg" strokeWidth={3} aria-label={t("board.included")} />
                          : <X className="mt-0.5 h-5 w-5 shrink-0 text-muted" strokeWidth={3} aria-label={t("board.excluded")} />}
                        <div className="min-w-0">
                          <p className={cn("text-[17px] leading-snug", it.included ? "text-fg" : "text-muted line-through")}>{it.title}</p>
                          {it.instructions && <p className="mt-1 text-[15px] italic text-muted underline underline-offset-2">{it.instructions}</p>}
                        </div>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          )}

          {tpl.instructions && (
            <div className="mt-10 rounded-xl bg-primary-soft p-4 text-center text-sm leading-relaxed text-fg">
              {tpl.instructions.split("\n").filter(Boolean).map((l, i) => <p key={i} className={i ? "mt-2" : ""}>{l}</p>)}
            </div>
          )}
          {contact.length > 0 && (
            <div className="mt-5 flex flex-wrap justify-around gap-x-6 gap-y-1 border-t border-fg/30 pt-4 text-sm font-semibold text-fg">
              {contact.map((c) => <span key={c.label}>{c.label}: {c.value}</span>)}
            </div>
          )}
        </article>
      )}
    </div>
  );
}
