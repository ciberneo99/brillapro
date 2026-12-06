"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, Check, GripVertical, ImageUp, Plus, Trash2, X } from "lucide-react";
import { Button, cn } from "@/components/ui";
import { importChecklistFromImage, saveChecklistLayout } from "@/modules/checklists/actions";
import { headFor } from "./sheet-style";

type Item = { uid: string; id: string | null; title: string; instructions: string; included: boolean };
type Section = { uid: string; category: string; items: Item[] };
export type BoardSection = { category: string; items: { id: string | null; title: string; instructions: string | null; included: boolean }[] };

export type BoardLabels = {
  name: string; instructions: string; section: string; general: string; task: string; note: string; addTask: string; addSection: string; newSection: string;
  deleteSection: string; confirmDeleteSection: string; deleteTask: string; included: string; excluded: string; dragTask: string; dragSection: string;
  moveUp: string; moveDown: string; save: string; saving: string; saved: string; unsaved: string; error: string; empty: string; hint: string;
  loadSample: string; samplePicker: string; confirmSample: string;
  notice: string; importImage: string; importing: string; importFailed: Record<"denied" | "type" | "size" | "disabled" | "failed" | "empty", string>;
};

let counter = 0;
const uid = () => `u${++counter}`;

const fromServer = (sections: BoardSection[]): Section[] =>
  sections.map((s) => ({ uid: uid(), category: s.category, items: s.items.map((i) => ({ uid: uid(), id: i.id, title: i.title, instructions: i.instructions ?? "", included: i.included })) }));

type Drag = { kind: "item"; sec: string; item: string } | { kind: "sec"; sec: string };
type Over = { kind: "item"; item: string; after: boolean } | { kind: "end"; sec: string } | { kind: "sec"; sec: string; after: boolean } | null;

const icon = "flex shrink-0 items-center justify-center rounded-md text-muted hover:bg-surface-2 hover:text-fg disabled:opacity-30";

/** The checklist sheet, editable in place: same look as the read view; drag tasks (even between sections) and sections into any order. */
export type BoardSample = { key: string; name: string; sections: BoardSection[]; notice: string };
export type BoardContact = { label: string; value: string };

export function ChecklistBoard({ templateId, initialName, initialInstructions, initial, samples, defaultSample, contact, labels }: {
  templateId: string; initialName: string; initialInstructions: string; initial: BoardSection[]; samples: BoardSample[]; defaultSample: string; contact: BoardContact[]; labels: BoardLabels;
}) {
  const [pick, setPick] = useState(defaultSample);
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const [name, setName] = useState(initialName);
  const [intro, setIntro] = useState(initialInstructions);
  const [secs, setSecs] = useState<Section[]>(() => fromServer(initial));
  const [dirty, setDirty] = useState(false);
  const [state, setState] = useState<"idle" | "saved" | "error">("idle");
  const [pending, start] = useTransition();
  const drag = useRef<Drag | null>(null);
  const [over, setOver] = useState<Over>(null);

  const touch = () => { setDirty(true); setState("idle"); };
  const change = (fn: (s: Section[]) => Section[]) => { setSecs(fn); touch(); };
  const patchItem = (sec: string, item: string, p: Partial<Item>) =>
    change((all) => all.map((s) => (s.uid === sec ? { ...s, items: s.items.map((i) => (i.uid === item ? { ...i, ...p } : i)) } : s)));

  function moveItem(from: Drag & { kind: "item" }, toSec: string, before: string | null) {
    change((all) => {
      const src = all.find((s) => s.uid === from.sec)?.items.find((i) => i.uid === from.item);
      if (!src || from.item === before) return all;
      const removed = all.map((s) => ({ ...s, items: s.items.filter((i) => i.uid !== from.item) }));
      return removed.map((s) => {
        if (s.uid !== toSec) return s;
        const at = before ? s.items.findIndex((i) => i.uid === before) : -1;
        const items = [...s.items];
        items.splice(at < 0 ? items.length : at, 0, src);
        return { ...s, items };
      });
    });
  }

  function moveSection(secUid: string, before: string | null) {
    change((all) => {
      const src = all.find((s) => s.uid === secUid);
      if (!src || secUid === before) return all;
      const rest = all.filter((s) => s.uid !== secUid);
      const at = before ? rest.findIndex((s) => s.uid === before) : -1;
      rest.splice(at < 0 ? rest.length : at, 0, src);
      return rest;
    });
  }

  const nudge = (sec: string, item: string, dir: -1 | 1) =>
    change((all) => all.map((s) => {
      if (s.uid !== sec) return s;
      const i = s.items.findIndex((x) => x.uid === item), j = i + dir;
      if (i < 0 || j < 0 || j >= s.items.length) return s;
      const items = [...s.items];
      [items[i], items[j]] = [items[j], items[i]];
      return { ...s, items };
    }));

  const end = () => { drag.current = null; setOver(null); };

  function save() {
    const layout = secs
      .map((s) => ({ category: s.category.trim(), items: s.items.filter((i) => i.title.trim() !== "").map((i) => ({ id: i.id, title: i.title.trim(), instructions: i.instructions.trim(), included: i.included })) }))
      .filter((s) => s.items.length > 0);
    start(async () => {
      const r = await saveChecklistLayout(templateId, layout, { name: name.trim(), instructions: intro.trim() });
      if (r.ok) { setDirty(false); setState("saved"); router.refresh(); } else setState("error");
    });
  }

  const addTask = (sec: string) => change((all) => all.map((s) => (s.uid === sec ? { ...s, items: [...s.items, { uid: uid(), id: null, title: "", instructions: "", included: true }] } : s)));
  const addSection = () => change((all) => [...all, { uid: uid(), category: labels.newSection, items: [{ uid: uid(), id: null, title: "", instructions: "", included: true }] }]);
  const loadSample = () => {
    if (secs.some((s) => s.items.some((i) => i.title.trim())) && !window.confirm(labels.confirmSample)) return;
    const chosen = samples.find((x) => x.key === pick) ?? samples[0];
    if (chosen) { setSecs(fromServer(chosen.sections)); if (!intro.trim()) setIntro(chosen.notice); touch(); }
  };

  async function importImage(file: File | undefined) {
    if (!file) return;
    if (secs.some((s) => s.items.some((i) => i.title.trim())) && !window.confirm(labels.confirmSample)) { if (fileInput.current) fileInput.current.value = ""; return; }
    setImporting(true); setImportError(null);
    const fd = new FormData();
    fd.set("image", file);
    try {
      const r = await importChecklistFromImage(fd);
      if (r.ok) {
        setSecs(fromServer(r.data.sections));
        if (r.data.notice) setIntro(r.data.notice);
        if (!name.trim() && r.data.title) setName(r.data.title);
        touch();
      } else setImportError(labels.importFailed[r.error]);
    } catch { setImportError(labels.importFailed.failed); }
    setImporting(false);
    if (fileInput.current) fileInput.current.value = "";
  }

  return (
    <div className="space-y-3">
      <article className="rounded-2xl border border-line bg-surface px-4 py-4 shadow-card sm:px-6 sm:py-5">
        <input
          value={name} onChange={(e) => { setName(e.target.value); touch(); }} maxLength={120} placeholder={labels.name} aria-label={labels.name}
          className="w-full rounded-lg border border-transparent bg-transparent text-center text-2xl font-extrabold uppercase tracking-[0.08em] text-fg placeholder:text-muted hover:border-line focus:border-line sm:text-3xl"
        />
        <p className="mt-1 text-center text-xs text-muted">{labels.hint}</p>
        {secs.length === 0 && <p className="mt-4 text-center text-sm text-muted">{labels.empty}</p>}

        <div className="mt-3 grid items-start gap-x-5 gap-y-4 md:grid-cols-2">
          {secs.map((s, si) => (
            <section
              key={s.uid} data-sec
              onDragOver={(e) => {
                const d = drag.current;
                if (!d) return;
                e.preventDefault();
                if (d.kind === "sec") { const r = e.currentTarget.getBoundingClientRect(); setOver({ kind: "sec", sec: s.uid, after: e.clientY > r.top + r.height / 2 }); }
                else if (!(e.target as HTMLElement).closest("[data-item]")) setOver({ kind: "end", sec: s.uid });
              }}
              onDrop={(e) => {
                const d = drag.current;
                if (!d) return;
                e.preventDefault();
                if (d.kind === "sec" && over?.kind === "sec") {
                  moveSection(d.sec, over.after ? secs[si + 1]?.uid ?? null : s.uid);
                } else if (d.kind === "item") {
                  if (over?.kind === "item") {
                    const target = s.items.findIndex((x) => x.uid === over.item);
                    moveItem(d, s.uid, over.after ? s.items[target + 1]?.uid ?? null : over.item);
                  } else moveItem(d, s.uid, null);
                }
                end();
              }}
              className={cn(
                "min-w-0 rounded-2xl",
                over?.kind === "sec" && over.sec === s.uid && (over.after ? "border-b-4 border-b-primary pb-1" : "border-t-4 border-t-primary pt-1"),
                over?.kind === "end" && over.sec === s.uid && "ring-2 ring-primary/40 ring-offset-2 ring-offset-surface",
              )}
            >
              <div className="flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-white" style={{ backgroundImage: headFor(si) }}>
                <button
                  type="button" draggable aria-label={labels.dragSection} title={labels.dragSection}
                  onDragStart={(e) => { drag.current = { kind: "sec", sec: s.uid }; e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", s.uid); const el = e.currentTarget.closest("[data-sec]"); if (el) e.dataTransfer.setDragImage(el, 20, 20); }}
                  onDragEnd={end}
                  className="flex h-7 w-7 shrink-0 cursor-grab items-center justify-center rounded-full text-white/90 hover:bg-white/20 active:cursor-grabbing"
                ><GripVertical className="h-4 w-4" aria-hidden /></button>
                <input
                  value={s.category} onChange={(e) => change((all) => all.map((x) => (x.uid === s.uid ? { ...x, category: e.target.value } : x)))}
                  maxLength={80} placeholder={labels.general} aria-label={labels.section}
                  className="h-7 min-w-0 flex-1 rounded-full border border-transparent bg-transparent px-2 text-center text-[13px] font-bold uppercase tracking-[0.1em] text-white placeholder:text-white/70 hover:border-white/40 focus:border-white"
                />
                <button
                  type="button" aria-label={labels.deleteSection} title={labels.deleteSection}
                  onClick={() => { if (window.confirm(labels.confirmDeleteSection)) change((all) => all.filter((x) => x.uid !== s.uid)); }}
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-white/90 hover:bg-white/20"
                ><Trash2 className="h-3.5 w-3.5" aria-hidden /></button>
              </div>

              <ul className="mt-1.5">
                {s.items.map((it, idx) => (
                  <li
                    key={it.uid} data-item
                    onDragOver={(e) => {
                      if (drag.current?.kind !== "item") return;
                      e.preventDefault(); e.stopPropagation();
                      const r = e.currentTarget.getBoundingClientRect();
                      setOver({ kind: "item", item: it.uid, after: e.clientY > r.top + r.height / 2 });
                    }}
                    className={cn(
                      "group flex items-start gap-1 rounded-md border-y-2 border-transparent px-0.5 hover:bg-surface-2/60 focus-within:bg-surface-2/60",
                      over?.kind === "item" && over.item === it.uid && (over.after ? "border-b-primary" : "border-t-primary"),
                    )}
                  >
                    <button
                      type="button" draggable aria-label={labels.dragTask} title={labels.dragTask}
                      onDragStart={(e) => { drag.current = { kind: "item", sec: s.uid, item: it.uid }; e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", it.uid); const el = e.currentTarget.closest("[data-item]"); if (el) e.dataTransfer.setDragImage(el, 20, 16); }}
                      onDragEnd={end}
                      className={cn(icon, "mt-0.5 h-7 w-5 cursor-grab active:cursor-grabbing")}
                    ><GripVertical className="h-3.5 w-3.5" aria-hidden /></button>
                    <button
                      type="button" aria-pressed={it.included} aria-label={it.included ? labels.included : labels.excluded} title={it.included ? labels.included : labels.excluded}
                      onClick={() => patchItem(s.uid, it.uid, { included: !it.included })}
                      className={cn("mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md hover:bg-surface-2", it.included ? "text-fg" : "text-muted")}
                    >{it.included ? <Check className="h-4 w-4" strokeWidth={3} aria-hidden /> : <X className="h-4 w-4" strokeWidth={3} aria-hidden />}</button>
                    <div className="min-w-0 flex-1">
                      <input
                        value={it.title} onChange={(e) => patchItem(s.uid, it.uid, { title: e.target.value })} maxLength={200} placeholder={labels.task} aria-label={labels.task}
                        className={cn("h-7 w-full rounded-md border border-transparent bg-transparent px-1.5 text-[15px] hover:border-line focus:border-line", it.included ? "text-fg" : "text-muted line-through")}
                      />
                      <input
                        value={it.instructions} onChange={(e) => patchItem(s.uid, it.uid, { instructions: e.target.value })} maxLength={1000} placeholder={labels.note} aria-label={labels.note}
                        className={cn("h-6 w-full rounded-md border border-transparent bg-transparent px-1.5 text-xs italic text-muted underline underline-offset-2 placeholder:text-muted/60 placeholder:no-underline hover:border-line focus:border-line", !it.instructions && "hidden group-hover:block group-focus-within:block")}
                      />
                    </div>
                    <div className="mt-0.5 flex shrink-0 items-center pointer-fine:opacity-0 pointer-fine:group-hover:opacity-100 pointer-fine:group-focus-within:opacity-100">
                      <button type="button" aria-label={labels.moveUp} title={labels.moveUp} disabled={idx === 0} onClick={() => nudge(s.uid, it.uid, -1)} className={cn(icon, "h-7 w-6")}><ArrowUp className="h-3.5 w-3.5" aria-hidden /></button>
                      <button type="button" aria-label={labels.moveDown} title={labels.moveDown} disabled={idx === s.items.length - 1} onClick={() => nudge(s.uid, it.uid, 1)} className={cn(icon, "h-7 w-6")}><ArrowDown className="h-3.5 w-3.5" aria-hidden /></button>
                      <button type="button" aria-label={labels.deleteTask} title={labels.deleteTask} onClick={() => change((all) => all.map((x) => (x.uid === s.uid ? { ...x, items: x.items.filter((i) => i.uid !== it.uid) } : x)))} className={cn(icon, "h-7 w-7 text-danger hover:bg-danger-soft hover:text-danger")}><Trash2 className="h-3.5 w-3.5" aria-hidden /></button>
                    </div>
                  </li>
                ))}
              </ul>
              <button type="button" onClick={() => addTask(s.uid)} className="mt-0.5 inline-flex h-7 items-center gap-1 rounded-md px-2 text-xs font-medium text-primary hover:bg-primary-soft">
                <Plus className="h-3.5 w-3.5" aria-hidden />{labels.addTask}
              </button>
            </section>
          ))}
        </div>

        <div className="mt-4 flex flex-wrap justify-center gap-2">
          <button type="button" onClick={addSection} className="inline-flex h-8 items-center gap-1.5 rounded-full border border-dashed border-line px-4 text-xs font-medium hover:border-primary hover:bg-primary-soft">
            <Plus className="h-4 w-4" aria-hidden />{labels.addSection}
          </button>
          <span className="inline-flex h-8 items-center overflow-hidden rounded-full border border-line text-xs">
            <select value={pick} onChange={(e) => setPick(e.target.value)} aria-label={labels.samplePicker} className="h-full border-0 bg-surface pl-3 pr-1 text-xs font-medium text-fg">
              {samples.map((x) => <option key={x.key} value={x.key}>{x.name}</option>)}
            </select>
            <button type="button" onClick={loadSample} className="h-full border-l border-line px-3 font-medium hover:bg-primary-soft hover:text-primary">{labels.loadSample}</button>
          </span>
          <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => importImage(e.target.files?.[0])} />
          <button type="button" disabled={importing} onClick={() => fileInput.current?.click()} className="inline-flex h-8 items-center gap-1.5 rounded-full border border-line px-4 text-xs font-medium hover:border-primary hover:bg-primary-soft disabled:opacity-60">
            <ImageUp className="h-3.5 w-3.5" aria-hidden />{importing ? labels.importing : labels.importImage}
          </button>
        </div>
        {importError && <p role="alert" className="mt-2 text-center text-xs text-danger">{importError}</p>}

        <div className="mt-4 rounded-xl bg-primary-soft p-3">
          <textarea
            value={intro} onChange={(e) => { setIntro(e.target.value); touch(); }} maxLength={2000} rows={4} placeholder={labels.notice} aria-label={labels.notice}
            className="block w-full resize-y rounded-lg border border-transparent bg-transparent px-2 py-1 text-center text-xs leading-relaxed text-fg placeholder:text-muted hover:border-line focus:border-line"
          />
        </div>
        {contact.length > 0 && (
          <div className="mt-3 flex flex-wrap justify-around gap-x-6 gap-y-1 border-t border-fg/30 pt-3 text-xs font-semibold text-fg">
            {contact.map((c) => <span key={c.label}>{c.label}: {c.value}</span>)}
          </div>
        )}
      </article>

      <div className="sticky bottom-2 z-10 flex flex-wrap items-center gap-3 rounded-xl border border-line bg-surface px-3 py-2 shadow-lg">
        <Button type="button" onClick={save} disabled={pending || !dirty || name.trim() === ""}>{pending ? labels.saving : labels.save}</Button>
        <span role="status" className={cn("text-sm", state === "error" ? "text-danger" : state === "saved" ? "text-success" : "text-muted")}>
          {state === "error" ? labels.error : state === "saved" && !dirty ? labels.saved : dirty ? labels.unsaved : ""}
        </span>
      </div>
    </div>
  );
}
