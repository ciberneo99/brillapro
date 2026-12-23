import Link from "next/link";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { Select, cn } from "@/components/ui";
import { autoCompletePastJobs } from "@/modules/jobs/queries";
import { tasksInRange } from "@/modules/notebook/queries";
import { CalendarBoard, type CalendarLabels } from "@/components/calendar/CalendarBoard";
import { addDays, addMonths, isIsoDate, monthGrid, startOfWeek, todayIso, weekDays } from "@/lib/calendar";
import { formatDateOnly } from "@/lib/dates";
import { can } from "@/lib/permissions";
import { requireContext } from "@/lib/session";
import { listEmployees } from "@/modules/employees/module";
import { jobsInRange } from "@/modules/jobs/queries";

export const metadata = { title: "Calendar" };
type SP = { view?: string; date?: string; employee?: string; cancelled?: string };

const VIEWS = ["month", "week", "day", "agenda"] as const;
type View = (typeof VIEWS)[number];
const AGENDA_DAYS = 30;

export default async function CalendarPage({ searchParams }: { searchParams: Promise<SP> }) {
  const ctx = await requireContext();
  if (!can(ctx.role, "calendar:read")) redirect("/dashboard");
  const sp = await searchParams;
  const t = await getTranslations("calendar");
  const locale = await getLocale();
  const staff = can(ctx.role, "jobs:write");
  const fmt = ctx.settings.date_format;
  const today = todayIso(ctx.settings.timezone);
  const view: View = (VIEWS as readonly string[]).includes(sp.view ?? "") ? (sp.view as View) : "week";
  const date = isIsoDate(sp.date) ? sp.date : today;
  const employees = staff ? await listEmployees({ activeOnly: true }) : [];
  const employee = employees.find((e) => e.id === sp.employee)?.id;

  const weeks = view === "month" ? monthGrid(date) : view === "week" ? [weekDays(date)] : [];
  const from = view === "day" ? date : view === "agenda" ? date : weeks[0][0];
  const to = view === "day" ? date : view === "agenda" ? addDays(date, AGENDA_DAYS - 1) : weeks.at(-1)!.at(-1)!;
  const showCancelled = sp.cancelled === "1";
  if (staff) await autoCompletePastJobs(ctx.tenant.id);
  const jobs = await jobsInRange(from, to, employee, showCancelled);
  const canTask = can(ctx.role, "notebook:write");
  const tasks = can(ctx.role, "notebook:read") ? await tasksInRange(from, to) : [];

  const href = (o: { view?: string; date?: string }) => {
    const p = new URLSearchParams({ view: o.view ?? view, date: o.date ?? date });
    if (employee) p.set("employee", employee);
    if (showCancelled) p.set("cancelled", "1");
    return `/calendar?${p.toString()}`;
  };
  const step = { month: () => [addMonths(date, -1), addMonths(date, 1)], week: () => [addDays(startOfWeek(date), -7), addDays(startOfWeek(date), 7)],
    day: () => [addDays(date, -1), addDays(date, 1)], agenda: () => [addDays(date, -AGENDA_DAYS), addDays(date, AGENDA_DAYS)] }[view]();
  const [prev, next] = step;
  const tj = await getTranslations("jobs");
  const labels: CalendarLabels = {
    allDay: t("allDay"), more: t("more", { count: "{count}" }), noJobsDay: t("noJobsDay"), noJobsAgenda: t("noJobsAgenda", { days: AGENDA_DAYS }), addJob: t("addJob"),
    today: t("today"), openJob: t("openJob"), customer: t("detailsCustomer"), when: t("detailsWhen"), address: t("detailsAddress"), price: t("detailsPrice"),
    access: t("detailsAccess"), notes: t("detailsNotes"), reschedule: t("reschedule"), date: tj("date"), start: tj("start"), end: tj("end"), save: t("saveTime"),
    addTitle: t("addTitle"), addChoose: t("addChoose"), newJob: t("newJob"), newJobHint: t("newJobHint"), newTask: t("newTask"), newTaskHint: t("newTaskHint"),
    taskTitle: t("taskTitle"), taskTitlePlaceholder: t("taskTitlePlaceholder"), taskNotes: t("taskNotes"), taskDate: t("taskDate"), taskPriority: t("taskPriority"),
    priorityLow: t("priorityLow"), priorityNormal: t("priorityNormal"), priorityHigh: t("priorityHigh"), taskSave: t("taskSave"), taskBack: t("taskBack"),
    taskFailed: t("taskFailed"), taskToggle: t("taskToggle"), taskLabel: t("taskLabel"),
    close: t("close"), dragHint: t("dragHint"), noTime: t("noTime"), moveFailed: t("moveFailed"), moveTime: t("moveTime"), moveLocked: t("moveLocked"),
    status: Object.fromEntries(["scheduled", "in_progress", "completed", "cancelled"].map((k) => [k, tj(`status.${k}`)])),
  };
  const dayDates = new Set<string>([...weeks.flat(), date, ...jobs.map((j) => j.scheduled_date)]);
  const dayHrefs: Record<string, string> = {};
  for (const d of dayDates) dayHrefs[d] = href({ view: "day", date: d });

  const utc = (d: string) => new Date(`${d}T00:00:00Z`);
  const fmtLong = new Intl.DateTimeFormat(locale, { weekday: "long", month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
  const heading =
    view === "month" ? new Intl.DateTimeFormat(locale, { month: "long", year: "numeric", timeZone: "UTC" }).format(utc(date))
    : view === "day" ? fmtLong.format(utc(date))
    : `${formatDateOnly(from, fmt)} – ${formatDateOnly(to, fmt)}`;

  const btn = "inline-flex h-9 items-center rounded-lg border px-3 text-sm";
  const idle = "border-line bg-surface text-fg hover:bg-surface-2";
  const on = "border-primary bg-primary font-medium text-primary-fg hover:bg-primary-hover";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold capitalize tracking-tight">{heading}</h1>
        <div className="flex flex-wrap items-center gap-2">
          <Link href={href({ date: prev })} className={cn(btn, idle)} aria-label={t("prev")}>‹</Link>
          <Link href={href({ date: today })} className={cn(btn, idle)}>{t("today")}</Link>
          <Link href={href({ date: next })} className={cn(btn, idle)} aria-label={t("next")}>›</Link>
          <span className="mx-1 border-l border-line" />
          {VIEWS.map((v) => (
            <Link key={v} href={href({ view: v })} aria-current={view === v ? "page" : undefined} className={cn(btn, view === v ? on : idle)}>{t(v)}</Link>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 text-sm">
        {staff && employees.length > 0 && (
          <form action="/calendar" className="flex items-center gap-2">
            <input type="hidden" name="view" value={view} />
            <input type="hidden" name="date" value={date} />
            {showCancelled && <input type="hidden" name="cancelled" value="1" />}
            <label htmlFor="employee" className="text-muted">{t("employee")}</label>
            <Select id="employee" name="employee" defaultValue={employee ?? ""} className="h-9 w-48">
              <option value="">{t("everyone")}</option>
              {employees.map((e) => <option key={e.id} value={e.id}>{e.full_name}</option>)}
            </Select>
            <button type="submit" className={cn(btn, idle)}>{t("filter")}</button>
          </form>
        )}
        <Link href={showCancelled ? href({}).replace(/&cancelled=1/, "") : `${href({})}&cancelled=1`} className="text-primary hover:underline">{showCancelled ? t("hideCancelled") : t("showCancelled")}</Link>
        {staff && <Link href="/jobs/recurring" className="text-primary hover:underline">{t("recurring")}</Link>}
        {!staff && <span className="text-muted">{t("employeeNote")}</span>}
      </div>

      <CalendarBoard
        view={view} date={date} today={today} locale={locale} weeks={view === "day" ? [[date]] : weeks} jobs={jobs} tasks={tasks} timezone={ctx.settings.timezone} canTask={canTask} canEdit={staff}
        dayHrefs={dayHrefs} newJobHref="/jobs/new?date=" currency={ctx.settings.currency} dateFormat={fmt} labels={labels}
      />
    </div>
  );
}
