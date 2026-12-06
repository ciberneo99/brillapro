"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { can } from "@/lib/permissions";
import { requireContext } from "@/lib/session";
import { IMAGE_MAX_BYTES, IMAGE_TYPES, readChecklistImage } from "./image-ai";
import { normalizeName, normalizeSentences } from "@/lib/text";

const name = (max: number) => z.string().transform((v) => normalizeName(v).trim()).pipe(z.string().min(1).max(max));
const optText = (max: number) =>
  z.string().optional().transform((v) => normalizeSentences(v ?? "").trim()).pipe(z.string().max(max)).transform((v) => v || null);

const templateSchema = z.object({
  name: name(120), service_type_id: z.string().uuid(), instructions: optText(2000),
});

const raw = (f: FormData) => Object.fromEntries([...f.entries()].filter(([, v]) => typeof v === "string"));
const back = (id: string, q = "") => `/notebook/checklists?t=${id}&edit=1${q.replace("?", "&")}`;

async function guard() {
  const ctx = await requireContext();
  if (!can(ctx.role, "checklists:write")) redirect("/notebook/checklists");
  return ctx;
}

export async function createTemplate(formData: FormData) {
  const ctx = await guard();
  const p = templateSchema.safeParse(raw(formData));
  if (!p.success) redirect("/notebook/checklists?error=invalid");
  const supabase = await createClient();
  // Becomes the active one only if the service type has none yet (the DB allows one active per type).
  const { data: existing } = await supabase
    .from("checklist_templates").select("id").eq("service_type_id", p.data.service_type_id).eq("is_active", true).limit(1);
  const { data, error } = await supabase
    .from("checklist_templates")
    .insert({ ...p.data, tenant_id: ctx.tenant.id, is_active: !existing?.length })
    .select("id").single();
  if (error || !data) redirect("/notebook/checklists?error=invalid");
  revalidatePath("/notebook/checklists");
  redirect(back(data.id));
}

export async function activateTemplate(id: string) {
  await guard();
  const supabase = await createClient();
  await supabase.rpc("activate_checklist_template", { p_id: id });
  revalidatePath("/notebook/checklists");
  redirect(back(id, "?saved=1"));
}

/** One layout section as sent by the drag-and-drop board. */
const layoutSchema = z.array(z.object({
  category: z.string().max(80),
  items: z.array(z.object({
    id: z.string().uuid().nullable(),
    title: z.string().min(1).max(200),
    instructions: z.string().max(1000),
    included: z.boolean(),
  })).max(500),
})).max(60);

/** Saves the whole board in one go: sections, order, wording, included/not included and deletions. */
export async function saveChecklistLayout(templateId: string, layout: unknown, meta: { name: string; instructions: string }): Promise<{ ok: boolean }> {
  await guard();
  const p = layoutSchema.safeParse(layout);
  const m = templateSchema.pick({ name: true, instructions: true }).safeParse(meta);
  if (!p.success || !m.success || !/^[0-9a-f-]{36}$/i.test(templateId)) return { ok: false };
  const clean = p.data.map((sec) => ({
    category: normalizeName(sec.category).trim(),
    items: sec.items.map((it) => ({ ...it, title: normalizeSentences(it.title).trim(), instructions: normalizeSentences(it.instructions).trim() })).filter((it) => it.title !== ""),
  }));
  const supabase = await createClient();
  const { error } = await supabase.rpc("save_checklist_layout", { p_template: templateId, p_layout: clean });
  if (!error) await supabase.from("checklist_templates").update(m.data).eq("id", templateId);
  revalidatePath("/notebook/checklists");
  return { ok: !error };
}

// ───────── Import a checklist from a picture (suggestions only; the board shows them and nothing is saved until Save) -----
export type ImportedChecklist = {
  title: string; notice: string;
  sections: { category: string; items: { id: null; title: string; instructions: string; included: boolean }[] }[];
};
export type ImportResult = { ok: true; data: ImportedChecklist } | { ok: false; error: "denied" | "type" | "size" | "disabled" | "failed" | "empty" };

export async function importChecklistFromImage(formData: FormData): Promise<ImportResult> {
  await guard();
  const f = formData.get("image");
  if (!(f instanceof File) || f.size === 0 || !(IMAGE_TYPES as readonly string[]).includes(f.type)) return { ok: false, error: "type" };
  if (f.size > IMAGE_MAX_BYTES) return { ok: false, error: "size" };
  const r = await readChecklistImage({ base64: Buffer.from(await f.arrayBuffer()).toString("base64"), mediaType: f.type });
  if (!r.ok) return r;
  const sections = r.reading.sections
    .map((sec) => ({
      category: normalizeName(sec.category).trim().slice(0, 80),
      items: sec.items
        .map((it) => ({ id: null, title: normalizeSentences(it.title).trim().slice(0, 200), instructions: normalizeSentences(it.note).trim().slice(0, 1000), included: it.included }))
        .filter((it) => it.title !== "")
        .slice(0, 100),
    }))
    .filter((sec) => sec.items.length > 0)
    .slice(0, 30);
  if (sections.length === 0) return { ok: false, error: "empty" };
  return { ok: true, data: { title: normalizeName(r.reading.title).trim().slice(0, 120), notice: r.reading.notice.trim().slice(0, 2000), sections } };
}
