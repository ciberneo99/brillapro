import { Document, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import type { TemplateItem } from "./queries";

const L = {
  en: { customer: "Customer", date: "Date", team: "Team", page: "Page", of: "of", notIncluded: "Not included in this service" },
  es: { customer: "Cliente", date: "Fecha", team: "Equipo", page: "Página", of: "de", notIncluded: "No incluido en este servicio" },
} as const;

const INK = "#111827";
const MUTED = "#6b7280";

/** Soft section colors on a white page: tinted fill, darker text and border. They still read well in black and white. */
const TONES = [
  { bg: "#e6f4f1", fg: "#0b5d57", bd: "#a7d8d2" },
  { bg: "#ede9fe", fg: "#5b21b6", bd: "#c4b5fd" },
  { bg: "#e0f2fe", fg: "#075985", bd: "#7dd3fc" },
  { bg: "#fef3c7", fg: "#92400e", bd: "#fcd34d" },
  { bg: "#fce7f3", fg: "#9d174d", bd: "#f9a8d4" },
  { bg: "#dcfce7", fg: "#166534", bd: "#86efac" },
] as const;

const s = StyleSheet.create({
  page: { paddingTop: 28, paddingBottom: 40, paddingHorizontal: 34, fontSize: 10, fontFamily: "Helvetica", color: INK, backgroundColor: "#ffffff" },
  title: { fontSize: 26, fontFamily: "Helvetica-Bold", textAlign: "center", letterSpacing: 1.5, textTransform: "uppercase" },
  sub: { fontSize: 10, textAlign: "center", color: MUTED, marginTop: 4 },
  rule: { borderBottomWidth: 1.5, borderBottomColor: INK, marginTop: 8, marginBottom: 8 },
  fields: { flexDirection: "row", marginBottom: 10 },
  field: { flex: 1, flexDirection: "row", alignItems: "flex-end", marginRight: 14 },
  fieldLabel: { fontSize: 9, color: MUTED, marginRight: 5 },
  fieldLine: { flex: 1, borderBottomWidth: 0.75, borderBottomColor: MUTED, height: 12 },
  cols: { flexDirection: "row" },
  col: { flex: 1 },
  section: { marginBottom: 8 },
  head: { borderWidth: 1, borderRadius: 9, paddingVertical: 4, paddingHorizontal: 10, marginBottom: 6 },
  headText: { fontSize: 9.5, fontFamily: "Helvetica-Bold", letterSpacing: 0.8, textAlign: "center", textTransform: "uppercase" },
  item: { flexDirection: "row", alignItems: "flex-start", paddingVertical: 1.6 },
  box: { width: 9, height: 9, borderWidth: 1, borderColor: INK, borderRadius: 2, marginTop: 1.5, marginRight: 7 },
  cross: { width: 9, marginRight: 7, fontSize: 11, color: MUTED, fontFamily: "Helvetica-Bold", marginTop: -1, textAlign: "center" },
  text: { flex: 1, fontSize: 10, lineHeight: 1.2 },
  off: { color: MUTED, textDecoration: "line-through" },
  note: { fontSize: 8.5, color: MUTED, fontFamily: "Helvetica-Oblique", marginLeft: 16, marginTop: -1, marginBottom: 2, lineHeight: 1.25 },
  foot: { position: "absolute", bottom: 22, left: 34, right: 34, flexDirection: "row", justifyContent: "space-between", fontSize: 8, color: MUTED },
  legend: { fontSize: 8, color: MUTED, marginTop: 6 },
  notice: { marginTop: 8, backgroundColor: "#f1f5f4", borderRadius: 6, paddingVertical: 8, paddingHorizontal: 12 },
  noticeText: { fontSize: 8.5, textAlign: "center", lineHeight: 1.4, marginBottom: 3 },
  contact: { flexDirection: "row", justifyContent: "space-around", borderTopWidth: 0.75, borderTopColor: MUTED, marginTop: 10, paddingTop: 7 },
  contactText: { fontSize: 8.5, fontFamily: "Helvetica-Bold" },
});

type Group = { category: string; items: TemplateItem[] };

/** Two columns, each new section goes under the shorter one, keeping the on-screen order. */
function balance(groups: Group[]): Group[][] {
  const cols: Group[][] = [[], []];
  const weight = [0, 0];
  for (const g of groups) {
    const w = 2 + g.items.reduce((n, i) => n + 1 + (i.instructions ? 0.7 : 0), 0);
    const k = weight[0] <= weight[1] ? 0 : 1;
    cols[k].push(g);
    weight[k] += w;
  }
  return cols;
}

export function ChecklistPdf({ name, serviceName, groups, business, locale, generalLabel, notice, contact }: {
  name: string; serviceName: string; groups: Group[]; business: string; locale: "en" | "es"; generalLabel: string; notice?: string | null; contact?: { label: string; value: string }[];
}) {
  const t = L[locale];
  const tone = new Map(groups.map((g, i) => [g, TONES[i % TONES.length]]));
  const hasOff = groups.some((g) => g.items.some((i) => !i.included));
  return (
    <Document title={name} author={business}>
      <Page size="LETTER" style={s.page}>
        <Text style={s.title}>{name}</Text>
        {serviceName ? <Text style={s.sub}>{serviceName}</Text> : null}
        <View style={s.rule} />
        <View style={s.fields}>
          {[t.customer, t.date, t.team].map((l) => (
            <View key={l} style={s.field}><Text style={s.fieldLabel}>{l}</Text><View style={s.fieldLine} /></View>
          ))}
        </View>

        <View style={s.cols}>
          {balance(groups).map((col, ci) => (
            <View key={ci} style={[s.col, ci === 0 ? { marginRight: 14 } : {}]}>
              {col.map((g) => {
                const c = tone.get(g)!;
                return (
                  <View key={g.category || "_"} style={s.section}>
                    <View style={[s.head, { backgroundColor: c.bg, borderColor: c.bd }]} wrap={false}>
                      <Text style={[s.headText, { color: c.fg }]}>{g.category || generalLabel}</Text>
                    </View>
                    {g.items.map((it) => (
                      <View key={it.id} wrap={false}>
                        <View style={s.item}>
                          {it.included ? <View style={s.box} /> : <Text style={s.cross}>×</Text>}
                          <Text style={it.included ? s.text : [s.text, s.off]}>{it.title}</Text>
                        </View>
                        {it.instructions ? <Text style={s.note}>{it.instructions}</Text> : null}
                      </View>
                    ))}
                  </View>
                );
              })}
            </View>
          ))}
        </View>
        {hasOff ? <Text style={s.legend}>× {t.notIncluded}</Text> : null}

        {notice ? (
          <View style={s.notice} wrap={false}>
            {notice.split("\n").filter(Boolean).map((l, i) => <Text key={i} style={s.noticeText}>{l}</Text>)}
          </View>
        ) : null}
        {contact && contact.length > 0 ? (
          <View style={s.contact} wrap={false}>
            {contact.map((c) => <Text key={c.label} style={s.contactText}>{c.label}: {c.value}</Text>)}
          </View>
        ) : null}

        <View style={s.foot} fixed>
          <Text>{business}</Text>
          <Text render={({ pageNumber, totalPages }) => `${t.page} ${pageNumber} ${t.of} ${totalPages}`} />
        </View>
      </Page>
    </Document>
  );
}
