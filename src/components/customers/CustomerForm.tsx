"use client";

import { useActionState, useState, type ReactNode } from "react";
import Link from "next/link";
import { ChevronDown, ExternalLink, MapPin, PawPrint, Phone, Plus, Star, StickyNote, User, UserPlus, CalendarDays, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { Alert, Button, Field, Input, Select, cn, type Accent } from "@/components/ui";
import { GroupedNumberInput, MoneyInput, SmartTextarea, ZipInput } from "@/components/ui/fields";
import { PhoneInput } from "@/components/ui/PhoneInput";
import { DatePicker } from "@/components/ui/DatePicker";
import { EmailInput } from "@/components/ui/EmailInput";
import { SmartTextInput } from "@/components/ui/SmartTextInput";
import { RichTextBox } from "@/components/notebook/RichTextBox";
import { isRichNote, noteToPlain, sanitizeNoteHtml } from "@/lib/note-html";
import type { TextMode } from "@/lib/text";
import type { CustomerFormState } from "@/modules/customers/actions";
import { mapsUrl } from "@/lib/maps";
import { FREQUENCIES, PHONE_LABELS, PROPERTY_TYPES } from "@/modules/customers/schema";

export type CustomerFormValues = Record<string, string>;

/** Tinted section with an icon chip and an uppercase title. Color is decoration; the title is mixed toward the text color for contrast. */
function Section({ accent, icon: Icon, title, children, className, action }: { accent: Accent; icon: typeof User; title: string; children: ReactNode; className?: string; action?: ReactNode }) {
  return (
    <section
      className={cn("rounded-xl border p-3", className)}
      style={{ background: `color-mix(in srgb, var(--c-${accent}) 7%, var(--surface))`, borderColor: `color-mix(in srgb, var(--c-${accent}) 35%, var(--line))` }}
    >
      <div className="mb-2 flex items-center justify-between gap-2">
      <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide" style={{ color: `color-mix(in srgb, var(--c-${accent}) 65%, var(--fg))` }}>
        <span aria-hidden className="inline-flex h-6 w-6 items-center justify-center rounded-md" style={{ background: `color-mix(in srgb, var(--c-${accent}) 16%, transparent)` }}>
          <Icon className="h-3.5 w-3.5" />
        </span>
        {title}
      </h2>
      {action}
      </div>
      {children}
    </section>
  );
}

/** Cell / Work / Spouse / Other as small radio pills (same `name` the old drop-down used). */
function PhoneLabelPills({ name, value, label, t }: { name: string; value: string; label: string; t: (k: string) => string }) {
  return (
    <div role="radiogroup" aria-label={label} className="mt-1.5 flex flex-wrap gap-1.5">
      {PHONE_LABELS.map((l) => (
        <label key={l} className="cursor-pointer">
          <input type="radio" name={name} value={l} defaultChecked={value === l} className="peer sr-only" />
          <span className="inline-flex h-7 items-center rounded-full border border-line bg-surface px-3 text-xs text-muted peer-checked:border-primary peer-checked:bg-primary-soft peer-checked:font-semibold peer-checked:text-primary peer-focus-visible:ring-2 peer-focus-visible:ring-primary">
            {t(`phoneLabel.${l}`)}
          </span>
        </label>
      ))}
    </div>
  );
}

/** Clickable 1–5 stars. Clicking the current rating clears it. Submits through a hidden input named `rating`. */
function StarRating({ defaultValue, label, starLabel }: { defaultValue: number; label: string; starLabel: (n: number) => string }) {
  const [value, setValue] = useState(defaultValue);
  return (
    <div role="radiogroup" aria-label={label} className="flex items-center gap-0.5">
      <input type="hidden" name="rating" value={value || ""} />
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n} type="button" role="radio" aria-checked={value === n} aria-label={starLabel(n)}
          onClick={() => setValue(value === n ? 0 : n)}
          className="inline-flex h-9 w-9 items-center justify-center rounded-md hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:h-8 sm:w-8"
        >
          <Star className={n <= value ? "h-6 w-6 fill-[#f5b301] text-[#f5b301]" : "h-6 w-6 text-line"} aria-hidden />
        </button>
      ))}
    </div>
  );
}

export function CustomerForm({
  action, values = {}, cancelHref, submitLabel, dateFormat, currency,
}: {
  currency?: string;
  dateFormat?: string;
  action: (state: CustomerFormState, formData: FormData) => Promise<CustomerFormState>;
  values?: CustomerFormValues;
  cancelHref: string;
  submitLabel: string;
}) {
  const t = useTranslations("customers");
  const tc = useTranslations("common");
  const [state, formAction, pending] = useActionState(action, undefined);
  const v = (k: string) => values[k] ?? "";
  const bad = (k: string) => state?.fields?.includes(k);
  const [showSecond, setShowSecond] = useState(Boolean(values.secondary_phone));
  const [isCompany, setIsCompany] = useState(Boolean(v("company_name")));
  const [hasPets, setHasPets] = useState(Boolean(v("pets")));
  const [richNotes, setRichNotes] = useState(isRichNote(v("notes")));
  // The editor keeps its content in the DOM; carry it over when the mode is switched.
  const [notesSeed, setNotesSeed] = useState(v("notes"));
  const switchNotes = (rich: boolean) => {
    if (rich === richNotes) return;
    const el = rich ? (document.getElementById("notes") as HTMLTextAreaElement | null) : (document.querySelector('input[type="hidden"][name="notes"]') as HTMLInputElement | null);
    const cur = el?.value ?? "";
    setNotesSeed(!cur.trim() ? "" : rich ? sanitizeNoteHtml(cur) : noteToPlain(cur));
    setRichNotes(rich);
  };
  const hasMore = Boolean(v("preferred_service") || v("estimated_price") || v("special_instructions") || v("billing_address"));

  const openMap = () => {
    const get = (id: string) => (document.getElementById(id) as HTMLInputElement | null)?.value.trim() ?? "";
    const q = [get("service_address"), get("city"), [get("state"), get("zip_code")].filter(Boolean).join(" ")].filter(Boolean).join(", ");
    if (q) window.open(mapsUrl(q), "_blank", "noopener,noreferrer");
  };

  const input = (name: string, label: string, opts: { type?: string; autoComplete?: string; inputMode?: "numeric" | "decimal"; hint?: string; smart?: TextMode; kind?: "zip" | "money" | "grouped"; placeholder?: string } = {}) => (
    <Field label={label} hint={opts.hint} htmlFor={name}>
      {opts.kind === "zip" ? (
        <ZipInput id={name} name={name} defaultValue={v(name)} invalid={bad(name)} />
      ) : opts.kind === "money" ? (
        <MoneyInput id={name} name={name} defaultValue={v(name)} invalid={bad(name)} currency={currency} />
      ) : opts.kind === "grouped" ? (
        <GroupedNumberInput id={name} name={name} defaultValue={v(name)} invalid={bad(name)} />
      ) : opts.smart ? (
        <SmartTextInput id={name} name={name} mode={opts.smart} defaultValue={v(name)} autoComplete={opts.autoComplete} invalid={bad(name)} />
      ) : opts.type === "tel" ? (
        <PhoneInput id={name} name={name} defaultValue={v(name)} invalid={bad(name)} />
      ) : opts.type === "email" ? (
        <EmailInput id={name} name={name} defaultValue={v(name)} invalid={bad(name)} />
      ) : opts.type === "date" ? (
        <DatePicker id={name} name={name} defaultValue={v(name)} dateFormat={dateFormat} />
      ) : (
        <Input
          id={name} name={name} type={opts.type ?? "text"} defaultValue={v(name)} autoComplete={opts.autoComplete} inputMode={opts.inputMode} placeholder={opts.placeholder}
          aria-invalid={bad(name) || undefined} className={bad(name) ? "border-danger" : undefined}
        />
      )}
    </Field>
  );
  const area = (name: string, label: string, rows = 2, placeholder?: string) => (
    <Field label={label} htmlFor={name}>
      <SmartTextarea id={name} name={name} defaultValue={v(name)} rows={rows} placeholder={placeholder} />
    </Field>
  );

  const message =
    state?.error === "notAllowed" ? tc("notAllowed")
    : state?.error === "identityRequired" ? t("errors.identityRequired")
    : state?.error === "invalid" ? t("errors.invalid")
    : state?.error === "customerLimit" ? t("errors.customerLimit")
    : state?.error ? t("errors.saveFailed") : null;

  const removeBtn = "inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-line bg-surface text-muted hover:text-danger";

  return (
    <form action={formAction} className="bp-compact space-y-2.5 pb-2">
      {message && <Alert>{message}</Alert>}

      <Section accent="blue" icon={User} title={t("form.basicInfo")}>
        <p className="mb-2 text-xs text-muted">{t("form.identityHint")}</p>
        <div className="grid grid-cols-2 gap-x-2.5 gap-y-2">
          <div className="col-span-2">
            <Field label={t("form.type")} htmlFor="customer_type">
              <Select id="customer_type" value={isCompany ? "company" : "individual"} onChange={(e) => setIsCompany(e.target.value === "company")}>
                <option value="individual">{t("form.typeIndividual")}</option>
                <option value="company">{t("form.typeCompany")}</option>
              </Select>
            </Field>
          </div>
          {isCompany && <div className="col-span-2">{input("company_name", t("form.companyName"))}</div>}
          {input("first_name", t("form.firstName"), { autoComplete: "off", smart: "name" })}
          {input("last_name", t("form.lastName"), { autoComplete: "off", smart: "name" })}
        </div>
      </Section>

      <Section accent="violet" icon={Phone} title={t("contact")}>
        <div className="grid grid-cols-1 gap-x-2.5 gap-y-2 sm:grid-cols-2">
          <div>
            <Field label={t("form.primaryPhone")} htmlFor="phone"><PhoneInput id="phone" name="phone" defaultValue={v("phone")} invalid={bad("phone")} /></Field>
            <PhoneLabelPills name="phone_label" value={v("phone_label") || "cell"} label={t("form.phoneType")} t={t} />
            {!showSecond && (
              <button type="button" onClick={() => setShowSecond(true)} className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">
                <Plus className="h-3.5 w-3.5" aria-hidden />{t("form.addPhone")}
              </button>
            )}
          </div>
          {showSecond && (
            <div>
              <Field label={t("form.secondaryPhone")} htmlFor="secondary_phone">
                <div className="flex gap-2">
                  <div className="min-w-0 flex-1"><PhoneInput id="secondary_phone" name="secondary_phone" defaultValue={v("secondary_phone")} invalid={bad("secondary_phone")} /></div>
                  <button type="button" onClick={() => { setShowSecond(false); const el = document.getElementById("secondary_phone") as HTMLInputElement | null; if (el) el.value = ""; }}
                    aria-label={t("form.removePhone")} title={t("form.removePhone")} className={removeBtn}><X className="h-4 w-4" aria-hidden /></button>
                </div>
              </Field>
              <PhoneLabelPills name="secondary_phone_label" value={v("secondary_phone_label") || "cell"} label={t("form.phoneType")} t={t} />
            </div>
          )}
          <div className={showSecond ? "sm:col-span-2" : undefined}>{input("email", t("form.email"), { type: "email" })}</div>
        </div>
      </Section>

      <Section accent="green" icon={MapPin} title={t("form.addressProperty")}>
        <div className="grid grid-cols-6 gap-x-2.5 gap-y-2">
          <div className="col-span-6">
            <Field label={t("form.serviceAddress")} htmlFor="service_address">
              <div className="flex gap-2">
                <div className="min-w-0 flex-1"><SmartTextInput id="service_address" name="service_address" mode="address" defaultValue={v("service_address")} invalid={bad("service_address")} /></div>
                <button type="button" onClick={openMap} aria-label={t("form.openMap")} className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-sm text-muted hover:text-fg">
                  <ExternalLink className="h-4 w-4" aria-hidden /><span className="hidden min-[380px]:inline">{t("form.openMap")}</span>
                </button>
              </div>
            </Field>
          </div>
          <div className="col-span-6 sm:col-span-2">{input("city", t("form.city"), { smart: "address" })}</div>
          <div className="col-span-3 sm:col-span-2">{input("state", t("form.state"), { smart: "state" })}</div>
          <div className="col-span-3 sm:col-span-2">{input("zip_code", t("form.zipCode"), { kind: "zip" })}</div>
          <div className="col-span-3">
            <Field label={t("form.propertyType")} htmlFor="property_type">
              <Select id="property_type" name="property_type" defaultValue={v("property_type")}>
                <option value="">{t("form.choose")}</option>
                {PROPERTY_TYPES.map((p) => <option key={p} value={p}>{t(`propertyType.${p}`)}</option>)}
              </Select>
            </Field>
          </div>
          <div className="col-span-3">
            <Field label={t("form.frequency")} htmlFor="cleaning_frequency">
              <Select id="cleaning_frequency" name="cleaning_frequency" defaultValue={v("cleaning_frequency")}>
                <option value="">{t("form.choose")}</option>
                {FREQUENCIES.map((f) => <option key={f} value={f}>{t(`frequency.${f}`)}</option>)}
              </Select>
            </Field>
          </div>
          <div className="col-span-2">{input("bedrooms", t("form.bedrooms"), { inputMode: "numeric" })}</div>
          <div className="col-span-2">{input("bathrooms", t("form.bathrooms"), { inputMode: "decimal" })}</div>
          <div className="col-span-2">{input("square_footage", t("form.squareFootage"), { kind: "grouped" })}</div>
          <div className="col-span-6">{area("access_instructions", t("form.accessInstructions"), 2, t("form.accessPlaceholder"))}</div>
        </div>
      </Section>

      <Section accent="amber" icon={PawPrint} title={t("form.petsRating")}>
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <label className="flex shrink-0 cursor-pointer items-center gap-2 text-sm">
              <input type="checkbox" checked={hasPets} onChange={(e) => setHasPets(e.target.checked)} className="h-4 w-4 accent-[var(--primary)]" />
              {t("form.hasPets")}
            </label>
            {hasPets && (
              <div className="min-w-0 flex-1">
                <SmartTextInput id="pets" name="pets" mode="sentence" defaultValue={v("pets")} invalid={bad("pets")} />
              </div>
            )}
          </div>
          <div>
            <span className="mb-0.5 block text-xs font-medium">{t("form.rating")}</span>
            <StarRating defaultValue={Number(v("rating")) || 0} label={t("form.rating")} starLabel={(n) => t("form.rateStar", { n })} />
          </div>
        </div>
      </Section>

      <div className="grid gap-2.5 sm:grid-cols-2">
        <Section accent="teal" icon={UserPlus} title={t("form.referredBy")}>
          {input("referred_by", t("form.referralHint"), { smart: "sentence" })}
        </Section>
        <Section accent="teal" icon={CalendarDays} title={t("form.customerSince")}>
          {input("customer_since", t("form.customerSince"), { type: "date" })}
        </Section>
      </div>

      <Section
        accent="rose" icon={StickyNote} title={t("form.quickNotes")}
        action={
          <div role="group" aria-label={t("form.quickNotes")} className="inline-flex overflow-hidden rounded-full border border-line bg-surface text-xs">
            {([false, true] as const).map((rich) => (
              <button
                key={String(rich)} type="button" aria-pressed={richNotes === rich} onClick={() => switchNotes(rich)}
                className={cn("px-2.5 py-1 font-medium", richNotes === rich ? "bg-primary-soft text-primary" : "text-muted hover:text-fg")}
              >
                {rich ? t("form.richText") : t("form.plainText")}
              </button>
            ))}
          </div>
        }
      >
        {richNotes
          ? <RichTextBox key="rich" name="notes" initialHtml={notesSeed} placeholder={t("form.notesPlaceholder")} minHeight="min-h-24" />
          : <SmartTextarea key="plain" id="notes" name="notes" defaultValue={notesSeed} rows={3} placeholder={t("form.notesPlaceholder")} />}
      </Section>

      <details className="group rounded-xl border border-line bg-surface p-3" open={hasMore}>
        <summary className="flex cursor-pointer list-none items-center justify-between text-xs font-bold uppercase tracking-wide text-muted">
          {t("form.moreDetails")}
          <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" aria-hidden />
        </summary>
        <div className="mt-2 grid grid-cols-2 gap-x-2.5 gap-y-2">
          <div className="col-span-2 sm:col-span-1">{input("preferred_service", t("form.preferredService"), { smart: "sentence" })}</div>
          <div className="col-span-2 sm:col-span-1">{input("estimated_price", t("form.estimatedPrice"), { kind: "money" })}</div>
          <div className="col-span-2">{input("billing_address", t("form.billingAddress"), { smart: "address" })}</div>
          <div className="col-span-2">{area("special_instructions", t("form.specialInstructions"))}</div>
        </div>
      </details>

      <div className="sticky bottom-0 z-10 -mx-1 flex items-center gap-3 border-t border-line bg-bg/95 px-1 py-2 backdrop-blur">
        <Button type="submit" disabled={pending} className="flex-1 sm:flex-none">{pending ? tc("loading") : submitLabel}</Button>
        <Link href={cancelHref} className="px-2 text-sm text-muted hover:text-fg">{tc("cancel")}</Link>
      </div>
    </form>
  );
}
