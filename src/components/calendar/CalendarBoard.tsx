"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { CustomerLabel } from "@/components/CustomerLabel";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { ExternalLink, MapPin, X } from "lucide-react";
import { Button, Card, cn } from "@/components/ui";
import { DatePicker } from "@/components/ui/DatePicker";
import { TimeBox } from "@/components/ui/TimeRange";
import { formatDateOnly } from "@/lib/dates";
import { mapsUrl } from "@/lib/maps";
import { formatMoney } from "@/lib/money";
import { formatTime } from "@/lib/time";
import { rescheduleJob } from "@/modules/jobs/actions";
import type { CalendarJob } from "@/modules/jobs/queries";

export type CalendarLabels = {
  allDay: string; more: string; noJobsDay: string; noJobsAgenda: string; addJob: string; today: string; openJob: string;
  customer: string; when: string; address: string; price: string; access: string; notes: string; reschedule: string;
  date: string; start: string; end: string; save: string; close: string; dragHint: string; noTime: string;
  moveFailed: string; moveTime: string; moveLocked: string; status: Record<string, string>;
};

type Mode = "move" | "resize";
type Preview = { id: string; mode: Mode; date: string; start: number | null; end: number | null; x: number; y: number; title: string; kind: "grid" | "day" };

const HOUR = 52; // px per hour in the time grid
const SNAP = 15; // minutes
const DEFAULT_LEN = 60; // minutes drawn for a job with a start but no end
const NEW_LEN = 120; // length given to an all-day job dropped on the time grid
const FIRST = 6 * 60; // the time grid shows 6 AM ...
const LAST = 19 * 60; // ... to 7 PM
const SPAN = LAST - FIRST;
const TIME_OPTIONS = Array.from({ length: 96 }, (_, i) => i * 15);

const TONE: Record<string, string> = {
  scheduled: "bg-todo text-todo-fg border-todo-edge",
  in_progress: "bg-warning-soft text-warning border-warning",
  completed: "bg-success-soft text-success border-success",
  cancelled: "bg-surface-2 text-muted border-line line-through",
};
const BADGE: Record<string, string> = {
  scheduled: "bg-todo text-todo-fg", in_progress: "bg-warning-soft text-warning",
  completed: "bg-success-soft text-success", cancelled: "bg-surface-2 text-muted line-through",
};

const toMin = (t: string | null): number | null => {
  const m = /^(\d{1,2}):(\d{2})/.exec(t ?? "");
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};
const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
const snap = (m: number) => Math.round(m / SNAP) * SNAP;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const range = (s: number, e: number | null) => `${formatTime(hhmm(s))}${e != null ? ` – ${formatTime(hhmm(e))}` : ""}`;

/** Side-by-side lanes for jobs that overlap in time within one day column. */
function layoutLanes(list: { id: string; s: number; e: number }[]) {
  const out = new Map<string, { lane: number; count: number }>();
  const sorted = [...list].sort((a, b) => a.s - b.s || a.e - b.e);
  let cluster: { id: string; lane: number }[] = [];
  let laneEnds: number[] = [];
  let clusterEnd = -1;
  const flush = () => { for (const c of cluster) out.set(c.id, { lane: c.lane, count: laneEnds.length }); cluster = []; laneEnds = []; };
  for (const j of sorted) {
    if (cluster.length && j.s >= clusterEnd) flush();
    let lane = laneEnds.findIndex((end) => end <= j.s);
    if (lane === -1) { lane = laneEnds.length; laneEnds.push(j.e); } else laneEnds[lane] = j.e;
    cluster.push({ id: j.id, lane });
    clusterEnd = Math.max(clusterEnd, j.e);
  }
  flush();
  return out;
}

export function CalendarBoard({
  view, date, today, locale, weeks, jobs, canEdit, dayHrefs, newJobHref, currency, dateFormat, labels,
}: {
  view: "month" | "week" | "day" | "agenda"; date: string; today: string; locale: string; weeks: string[][]; jobs: CalendarJob[];
  canEdit: boolean; dayHrefs: Record<string, string>; newJobHref: string; currency: string; dateFormat: string; labels: CalendarLabels;
}) {
  const [items, setItems] = useState(jobs);
  // Fresh data from the server replaces the local (optimistic) copy.
  const [seen, setSeen] = useState(jobs);
  if (seen !== jobs) { setSeen(jobs); setItems(jobs); }
  const [openId, setOpenId] = useState<string | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const router = useRouter();

  const latest = useRef({ items, view });
  useEffect(() => { latest.current = { items, view }; }, [items, view]);
  const live = useRef<Preview | null>(null);
  const press = useRef<{ job: CalendarJob; mode: Mode; sx: number; sy: number; moved: boolean; grab: number } | null>(null);
  const suppressClick = useRef(false);

  /** To-do jobs are strong green; anything already past (completed, or its day has gone by) keeps the soft green. */
  const tone = (j: CalendarJob) => (j.status === "scheduled" && j.scheduled_date < today ? TONE.completed : TONE[j.status] ?? TONE.scheduled);
  const editable = useCallback((j: CalendarJob) => canEdit && (j.status === "scheduled" || j.status === "in_progress"), [canEdit]);

  const fail = (code: string) => setError(code === "time" ? labels.moveTime : code === "locked" ? labels.moveLocked : labels.moveFailed);

  /** Optimistic move; the server is the judge and the change is rolled back if it refuses. */
  const commit = useCallback((job: CalendarJob, date: string, start: number | null, end: number | null, startRaw?: string | null, endRaw?: string | null) => {
    const nextStart = start != null ? hhmm(start) : startRaw ?? null;
    const nextEnd = end != null ? hhmm(end) : endRaw ?? null;
    if (date === job.scheduled_date && nextStart?.slice(0, 5) === job.start_time?.slice(0, 5) && nextEnd?.slice(0, 5) === job.end_time?.slice(0, 5)) return;
    const before = job;
    setItems((cur) => cur.map((j) => (j.id === job.id ? { ...j, scheduled_date: date, start_time: nextStart, end_time: nextEnd } : j)));
    setError(null);
    startTransition(async () => {
      const r = await rescheduleJob(job.id, date, nextStart, nextEnd);
      if (!r.ok) {
        setItems((cur) => cur.map((j) => (j.id === before.id ? before : j)));
        setError(r.error === "time" ? labels.moveTime : r.error === "locked" ? labels.moveLocked : labels.moveFailed);
      }
    });
  }, [labels.moveFailed, labels.moveLocked, labels.moveTime]);

  const stop = useRef<() => void>(() => {});
  const onMove = useCallback((ev: PointerEvent) => {
    const p = press.current;
    if (!p) return;
    if (!p.moved && Math.hypot(ev.clientX - p.sx, ev.clientY - p.sy) < 4) return;
    p.moved = true;
    const job = p.job;
    const s0 = toMin(job.start_time);
    const e0 = toMin(job.end_time);
    const base = { id: job.id, x: ev.clientX, y: ev.clientY, title: job.title };

    if (p.mode === "resize") {
      const col = document.querySelector<HTMLElement>(`[data-col="${job.scheduled_date}"]`);
      if (!col || s0 == null) return;
      const m = snap(((ev.clientY - col.getBoundingClientRect().top) / HOUR) * 60 + FIRST);
      const next: Preview = { ...base, mode: "resize", date: job.scheduled_date, start: s0, end: clamp(m, s0 + SNAP, LAST), kind: "grid" };
      live.current = next; setPreview(next);
      return;
    }
    const target = document.elementFromPoint(ev.clientX, ev.clientY)?.closest<HTMLElement>("[data-col],[data-allday],[data-cell]") ?? null;
    if (!target) {
      const keep = live.current ?? { ...base, mode: "move" as Mode, date: job.scheduled_date, start: s0, end: e0, kind: "day" as const };
      const next = { ...keep, x: ev.clientX, y: ev.clientY };
      live.current = next; setPreview(next);
      return;
    }
    if (target.dataset.col) {
      const len = s0 != null && e0 != null ? e0 - s0 : s0 != null ? null : NEW_LEN;
      const shown = len ?? DEFAULT_LEN;
      const raw = ((ev.clientY - target.getBoundingClientRect().top) / HOUR) * 60 + FIRST - p.grab;
      const start = clamp(snap(raw), FIRST, LAST - shown);
      const next: Preview = { ...base, mode: "move", date: target.dataset.col, start, end: len != null ? start + len : null, kind: "grid" };
      live.current = next; setPreview(next);
      return;
    }
    const date = (target.dataset.allday ?? target.dataset.cell)!;
    const next: Preview = { ...base, mode: "move", date, start: s0, end: e0, kind: "day" };
    live.current = next; setPreview(next);
  }, []);

  const onUp = useCallback(() => {
    const p = press.current;
    const pv = live.current;
    stop.current();
    if (!p || !p.moved || !pv) return;
    suppressClick.current = true;
    setTimeout(() => { suppressClick.current = false; }, 0);
    commit(p.job, pv.date, pv.kind === "grid" ? pv.start : null, pv.kind === "grid" ? pv.end : null, p.job.start_time, p.job.end_time);
  }, [commit]);

  const onKey = useCallback((ev: KeyboardEvent) => { if (ev.key === "Escape") { if (press.current) press.current.moved = false; stop.current(); } }, []);

  useEffect(() => {
    stop.current = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      window.removeEventListener("keydown", onKey);
      press.current = null; live.current = null; setPreview(null);
    };
  }, [onMove, onUp, onKey]);
  useEffect(() => () => stop.current(), []);

  const begin = (e: React.PointerEvent, job: CalendarJob, mode: Mode) => {
    // Touch screens scroll with the finger: they use the "Change date and time" fields in the job window instead.
    if (!editable(job) || e.button !== 0 || e.pointerType === "touch") return;
    if (mode === "resize") e.stopPropagation();
    const col = (e.currentTarget as HTMLElement).closest<HTMLElement>("[data-col]");
    const s0 = toMin(job.start_time);
    const grab = mode === "move" && col && s0 != null ? ((e.clientY - col.getBoundingClientRect().top) / HOUR) * 60 + FIRST - s0 : 0;
    press.current = { job, mode, sx: e.clientX, sy: e.clientY, moved: false, grab };
    live.current = null;
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    window.addEventListener("keydown", onKey);
  };

  const open = (id: string) => { if (!suppressClick.current) setOpenId(id); };
  /** Left click on an empty spot of the calendar: open the New job form for that day (and time, in the time grid). */
  const addAt = (e: React.MouseEvent, d: string, startMin?: number) => {
    if (!canEdit || suppressClick.current || e.button !== 0 || (e.target as HTMLElement).closest("a,button,[data-job]")) return;
    router.push(`${newJobHref}${d}${startMin != null ? `&start=${startMin}` : ""}`);
  };
  const eventProps = (j: CalendarJob) => ({
    role: "button" as const, tabIndex: 0, "data-job": j.id,
    onPointerDown: (e: React.PointerEvent) => begin(e, j, "move"),
    onClick: () => open(j.id),
    onKeyDown: (e: React.KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setOpenId(j.id); } },
  });

  const byDay = useMemo(() => {
    const m = new Map<string, CalendarJob[]>();
    for (const j of items) m.set(j.scheduled_date, [...(m.get(j.scheduled_date) ?? []), j]);
    for (const list of m.values()) list.sort((a, b) => (a.start_time ?? "99").localeCompare(b.start_time ?? "99"));
    return m;
  }, [items]);

  const utc = (d: string) => new Date(`${d}T00:00:00Z`);
  const fmtWeekday = new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: "UTC" });
  const fmtLong = new Intl.DateTimeFormat(locale, { weekday: "long", month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
  const month = date.slice(0, 7);
  const dragging = preview?.id ?? null;

  /* ───────── Month ───────── */
  const monthView = (
    <Card accent="blue" className="overflow-x-auto p-0">
      <div className="min-w-[44rem]">
        <div className="grid grid-cols-7 border-b border-line bg-surface-2 text-center text-xs font-medium uppercase text-muted">
          {weeks[0].map((d) => <div key={d} className="p-2">{fmtWeekday.format(utc(d))}</div>)}
        </div>
        {weeks.map((w) => (
          <div key={w[0]} className="grid grid-cols-7 border-b border-line last:border-b-0">
            {w.map((d) => {
              const list = byDay.get(d) ?? [];
              const outside = d.slice(0, 7) !== month;
              const target = preview?.kind === "day" && preview.date === d;
              return (
                <div key={d} data-cell={d} onClick={(e) => addAt(e, d)} className={cn(canEdit && "cursor-cell", "min-h-28 border-r border-line p-1.5 last:border-r-0", outside && "bg-surface-2/60", target && "bg-primary-soft ring-2 ring-inset ring-primary")}>
                  <div className="flex items-center justify-between">
                    <Link href={dayHrefs[d]} className={cn("flex h-6 min-w-6 items-center justify-center rounded-full px-1 text-xs hover:underline", d === today ? "bg-primary font-semibold text-primary-fg" : outside ? "text-muted" : "")}>{Number(d.slice(8))}</Link>
                    {canEdit && <Link href={`${newJobHref}${d}`} className="text-xs text-muted hover:text-primary" aria-label={labels.addJob}>+</Link>}
                  </div>
                  <ul className="mt-1 space-y-1">
                    {list.slice(0, 3).map((j) => (
                      <li key={j.id}>
                        <div {...eventProps(j)} title={`${j.title} · ${j.customer_name}`}
                          className={cn("block truncate rounded px-1.5 py-0.5 text-xs", tone(j), "border-l-2", editable(j) ? "cursor-grab active:cursor-grabbing" : "cursor-pointer", dragging === j.id && "opacity-40")}>
                          {j.start_time && <strong>{formatTime(j.start_time)} </strong>}{j.customer_company ? <><strong>{j.customer_company}</strong> · </> : null}{j.title}
                        </div>
                      </li>
                    ))}
                    {list.length > 3 && <li><Link href={dayHrefs[d]} className="px-1.5 text-xs text-muted hover:text-primary">{labels.more.replace("{count}", String(list.length - 3))}</Link></li>}
                  </ul>
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </Card>
  );

  /* ───────── Week / Day (time grid) ───────── */
  const days = view === "day" ? [date] : weeks[0] ?? [];
  const gridScroll = useRef<HTMLDivElement>(null);
  useEffect(() => { if (gridScroll.current && (view === "week" || view === "day")) gridScroll.current.scrollTop = 0; }, [view, date]);

  const block = (j: CalendarJob, laneInfo: { lane: number; count: number }, p?: Preview) => {
    const s = p ? p.start! : toMin(j.start_time)!;
    const e = p ? p.end : toMin(j.end_time);
    const endShown = e ?? s + DEFAULT_LEN;
    const top = (Math.max(0, s - FIRST) / 60) * HOUR;
    const height = Math.max(22, ((endShown - Math.max(s, FIRST)) / 60) * HOUR - 2);
    const pct = 100 / laneInfo.count;
    const can = editable(j);
    const common = {
      style: { top, height, left: `calc(${laneInfo.lane * pct}% + 1px)`, width: `calc(${pct}% - 3px)` },
      className: cn("absolute overflow-hidden rounded-md border-l-4 px-1.5 py-0.5 text-xs leading-tight shadow-sm", tone(j)),
    };
    if (p) {
      return (
        <div key={`p-${j.id}`} {...common} className={cn(common.className, "pointer-events-none z-30 ring-2 ring-primary")}>
          <span className="block font-semibold">{range(s, e)}</span>
          <CustomerLabel className="block truncate font-semibold" name={j.customer_name} company={j.customer_company} />
        </div>
      );
    }
    return (
      <div key={j.id} {...eventProps(j)} style={common.style} title={`${j.title} · ${j.customer_name}`}
        className={cn(common.className, can ? "cursor-grab active:cursor-grabbing" : "cursor-pointer", dragging === j.id && "opacity-40", "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary")}>
        <span className="block text-[11px] font-semibold opacity-80">{range(s, e)}</span>
        <CustomerLabel className="block truncate font-semibold" name={j.customer_name} company={j.customer_company} />
        {height > 52 && <span className="block truncate opacity-80">{j.title}</span>}
        {can && (
          <span onPointerDown={(e) => begin(e, j, "resize")} aria-hidden className="absolute inset-x-0 bottom-0 flex h-2.5 cursor-ns-resize items-end justify-center">
            <span className="mb-0.5 h-0.5 w-6 rounded bg-current opacity-40" />
          </span>
        )}
      </div>
    );
  };

  const gridView = (
    <Card accent="blue" className="overflow-x-auto p-0">
      <div className={view === "week" ? "min-w-[44rem]" : ""}>
        <div className="grid border-b border-line bg-surface-2 text-center text-xs font-medium text-muted" style={{ gridTemplateColumns: `3.25rem repeat(${days.length}, minmax(0, 1fr))` }}>
          <div />
          {days.map((d) => (
            <Link key={d} href={dayHrefs[d]} className={cn("p-2 hover:text-primary", d === today && "text-primary")}>
              <span className="block uppercase">{fmtWeekday.format(utc(d))}</span>
              <span className={cn("mx-auto mt-0.5 flex h-7 w-7 items-center justify-center rounded-full text-sm font-semibold", d === today ? "bg-primary text-primary-fg" : "text-fg")}>{Number(d.slice(8))}</span>
            </Link>
          ))}
        </div>
        <div className="grid border-b border-line" style={{ gridTemplateColumns: `3.25rem repeat(${days.length}, minmax(0, 1fr))` }}>
          <div className="flex items-center justify-center px-1 text-[10px] uppercase text-muted">{labels.allDay}</div>
          {days.map((d) => {
            const allDay = (byDay.get(d) ?? []).filter((j) => !j.start_time);
            const target = preview?.kind === "day" && preview.date === d;
            return (
              <div key={d} data-allday={d} onClick={(e) => addAt(e, d)} className={cn(canEdit && "cursor-cell", "min-h-8 space-y-1 border-l border-line p-1", target && "bg-primary-soft ring-2 ring-inset ring-primary")}>
                {allDay.map((j) => (
                  <div key={j.id} {...eventProps(j)} title={`${j.title} · ${j.customer_name}`}
                    className={cn("truncate rounded border-l-4 px-1.5 py-0.5 text-xs font-semibold", tone(j), editable(j) ? "cursor-grab active:cursor-grabbing" : "cursor-pointer", dragging === j.id && "opacity-40")}>
                    <CustomerLabel name={j.customer_name} company={j.customer_company} /> · {j.title}
                  </div>
                ))}
              </div>
            );
          })}
        </div>
        <div ref={gridScroll} className="relative max-h-[68vh] overflow-y-auto">
          <div className="grid" style={{ gridTemplateColumns: `3.25rem repeat(${days.length}, minmax(0, 1fr))` }}>
            <div className="relative" style={{ height: SPAN / 60 * HOUR }}>
              {Array.from({ length: LAST / 60 - FIRST / 60 }, (_, i) => FIRST / 60 + i).slice(1).map((h) => (
                <span key={h} className="absolute right-1.5 -translate-y-1/2 text-[10px] text-muted" style={{ top: (h - FIRST / 60) * HOUR }}>{formatTime(hhmm(h * 60)).replace(":00", "")}</span>
              ))}
            </div>
            {days.map((d) => {
              const timed = (byDay.get(d) ?? []).filter((j) => j.start_time);
              const lanes = layoutLanes(timed.map((j) => ({ id: j.id, s: toMin(j.start_time)!, e: Math.max(toMin(j.end_time) ?? toMin(j.start_time)! + DEFAULT_LEN, toMin(j.start_time)! + 30) })));
              const pj = preview?.kind === "grid" && preview.date === d ? items.find((j) => j.id === preview.id) : undefined;
              return (
                <div key={d} data-col={d} onClick={(e) => addAt(e, d, Math.floor(clamp((e.clientY - e.currentTarget.getBoundingClientRect().top) / HOUR * 60 + FIRST, FIRST, LAST - SNAP) / SNAP) * SNAP)} className={cn("relative overflow-hidden border-l border-line", canEdit && "cursor-cell")}
                  style={{ height: SPAN / 60 * HOUR, backgroundImage: `repeating-linear-gradient(to bottom, var(--line) 0, var(--line) 1px, transparent 1px, transparent ${HOUR}px)` }}>
                  {timed.map((j) => block(j, lanes.get(j.id) ?? { lane: 0, count: 1 }))}
                  {pj && preview && block(pj, { lane: 0, count: 1 }, preview)}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </Card>
  );

  /* ───────── Agenda ───────── */
  const agendaDays = [...byDay.entries()].sort(([a], [b]) => a.localeCompare(b));
  const agendaView = (
    <div className="space-y-4">
      {items.length === 0 && <Card className="text-center text-sm text-muted">{labels.noJobsAgenda}</Card>}
      {agendaDays.map(([d, list]) => (
        <Card key={d} accent={d === today ? "green" : "blue"} className="space-y-2">
          <h2 className="flex items-center justify-between text-base font-semibold capitalize">
            <Link href={dayHrefs[d]} className="hover:text-primary">{fmtLong.format(utc(d))}</Link>
            {d === today && <span className="rounded-full bg-success-soft px-2 py-0.5 text-xs font-medium normal-case text-success">{labels.today}</span>}
          </h2>
          <ul className="space-y-2">
            {list.map((j) => (
              <li key={j.id}>
                <div {...eventProps(j)} className="flex cursor-pointer flex-wrap items-center gap-x-4 gap-y-1 rounded-lg border border-line p-3 hover:bg-surface-2">
                  <span className="w-32 shrink-0 text-sm font-medium">{j.start_time ? range(toMin(j.start_time)!, toMin(j.end_time)) : labels.allDay}</span>
                  <span className="min-w-0 flex-1"><span className="block truncate font-medium">{j.title}</span><CustomerLabel className="block truncate text-sm text-muted" name={j.customer_name} company={j.customer_company} /></span>
                  <span className={cn("inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium", BADGE[j.status] ?? BADGE.scheduled)}>{labels.status[j.status] ?? j.status}</span>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      ))}
    </div>
  );

  const current = openId ? items.find((j) => j.id === openId) : undefined;

  return (
    <div className="space-y-2">
      {error && (
        <div role="alert" className="flex items-center justify-between gap-3 rounded-lg bg-danger-soft px-3 py-2 text-sm text-danger">
          <span>{error}</span>
          <button type="button" onClick={() => setError(null)} aria-label={labels.close}><X className="h-4 w-4" aria-hidden /></button>
        </div>
      )}
      {canEdit && view !== "agenda" && <p className="hidden text-xs text-muted md:block">{labels.dragHint}</p>}
      {view === "month" && monthView}
      {(view === "week" || view === "day") && gridView}
      {view === "agenda" && agendaView}
      {view === "day" && items.length === 0 && <p className="text-sm text-muted">{labels.noJobsDay}</p>}

      {preview && preview.kind === "day" && (
        <div className="pointer-events-none fixed z-50 max-w-48 truncate rounded-md border border-primary bg-surface px-2 py-1 text-xs font-medium text-fg shadow-lg" style={{ left: preview.x + 12, top: preview.y + 12 }}>
          {preview.title}
        </div>
      )}

      {current && (
        <JobDetails
          key={current.id} job={current} labels={labels} currency={currency} dateFormat={dateFormat} editable={editable(current)}
          onClose={() => setOpenId(null)}
          onSave={(d, s, e) => { commit(current, d, null, null, s, e); setOpenId(null); }}
          fail={fail}
        />
      )}
    </div>
  );
}

/** Details window: just the facts about the job (no checklist, no team). Staff can also change the date and time here. */
function JobDetails({
  job, labels, currency, dateFormat, editable, onClose, onSave, fail,
}: {
  job: CalendarJob; labels: CalendarLabels; currency: string; dateFormat: string; editable: boolean; onClose: () => void;
  onSave: (date: string, start: string | null, end: string | null) => void; fail: (code: string) => void;
}) {
  const [date, setDate] = useState(job.scheduled_date);
  const [start, setStart] = useState<number | null>(toMin(job.start_time));
  const [end, setEnd] = useState<number | null>(toMin(job.end_time));
  const [editing, setEditing] = useState(false);
  const s0 = toMin(job.start_time);
  const when = `${formatDateOnly(job.scheduled_date, dateFormat)} · ${s0 != null ? range(s0, toMin(job.end_time)) : labels.allDay}`;
  const row = (label: string, value: React.ReactNode) => (
    <div><dt className="text-xs text-muted">{label}</dt><dd className="mt-0.5 whitespace-pre-wrap break-words text-sm">{value}</dd></div>
  );

  const save = () => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return;
    if (end != null && start == null) return fail("time");
    if (start != null && end != null && end <= start) return fail("time");
    onSave(date, start != null ? hhmm(start) : null, end != null ? hhmm(end) : null);
  };

  return createPortal(
    <dialog
      ref={(el) => { if (el && !el.open) el.showModal(); }} onClose={onClose}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }} aria-labelledby="job-details-title"
      className="m-auto max-h-[calc(100dvh-2rem)] w-[min(28rem,calc(100vw-2rem))] overflow-y-auto rounded-2xl border border-line bg-surface p-0 text-fg shadow-xl backdrop:bg-black/40"
    >
      <div className="space-y-4 p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 id="job-details-title" className="text-lg font-semibold leading-snug">{job.title}</h2>
            <span className={cn("mt-1 inline-block rounded-full px-2.5 py-0.5 text-xs font-medium", BADGE[job.status] ?? BADGE.scheduled)}>{labels.status[job.status] ?? job.status}</span>
          </div>
          <button type="button" onClick={onClose} aria-label={labels.close} className="rounded-md p-1 text-muted hover:bg-surface-2 hover:text-fg"><X className="h-5 w-5" aria-hidden /></button>
        </div>

        <dl className="space-y-3">
          {row(labels.when, when)}
          {row(labels.customer, <Link href={`/customers/${job.customer_id}`} className="text-primary hover:underline"><CustomerLabel name={job.customer_name} company={job.customer_company} /></Link>)}
          {job.address && row(labels.address, <a href={mapsUrl(job.address)} target="_blank" rel="noopener noreferrer" className="inline-flex items-start gap-1 text-primary hover:underline"><MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />{job.address}</a>)}
          {job.price_cents > 0 && row(labels.price, formatMoney(job.price_cents, currency))}
          {job.access_notes && row(labels.access, job.access_notes)}
          {job.notes && row(labels.notes, job.notes)}
        </dl>

        {editable && (
          <div className="rounded-lg border border-line bg-surface-2 p-3">
            {!editing ? (
              <button type="button" onClick={() => setEditing(true)} className="text-sm font-medium text-primary hover:underline">{labels.reschedule}</button>
            ) : (
              <div className="space-y-3">
                <div className="space-y-3">
                  <div className="space-y-1"><label htmlFor="job-date" className="text-xs font-medium">{labels.date}</label>
                    <DatePicker id="job-date" name="scheduled_date" defaultValue={date} dateFormat={dateFormat} onChange={setDate} /></div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1"><label htmlFor="job-start" className="text-xs font-medium">{labels.start}</label>
                      <TimeBox id="job-start" name="start_time" value={start} onChange={setStart} options={TIME_OPTIONS} placeholder={labels.start} ariaLabel={labels.start} /></div>
                    <div className="space-y-1"><label htmlFor="job-end" className="text-xs font-medium">{labels.end}</label>
                      <TimeBox id="job-end" name="end_time" value={end} onChange={setEnd} options={TIME_OPTIONS} placeholder={labels.end} ariaLabel={labels.end} /></div>
                  </div>
                </div>
                <Button type="button" onClick={save} className="w-full sm:w-auto">{labels.save}</Button>
              </div>
            )}
          </div>
        )}

        <Link href={`/jobs/${job.id}`} className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-line bg-surface text-sm font-medium hover:border-primary hover:bg-primary-soft">
          <ExternalLink className="h-4 w-4" aria-hidden />{labels.openJob}
        </Link>
      </div>
    </dialog>,
    document.body,
  );
}
