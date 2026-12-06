/** Ready-made checklists to load into any sheet from the editor. `off` = shown crossed out (not part of this service). */
type Row = [title: string, opts?: { off?: boolean; note?: string }];
type Sec = [category: string, rows: Row[]];

const OFF = { off: true } as const;

// ───────── English (copied from the reference sheets) ─────────
const STANDARD_EN: Sec[] = [
  ["Kitchen & Dining Area", [
    ["Dishwasher: clean outside", { note: "Note: we don't wash dishes, we will load dishwasher if empty." }],
    ["Wipe down/ dust blinds /or curtains", OFF], ["Clean switch plates", OFF],
    ["Wipe down countertops"], ["Wipe down outside cabinets and drawers"], ["Clean sink and faucet"], ["Stove: clean top & front"],
    ["Microwave: clean outside"], ["Refrigerator: clean outside"], ["Dust baseboard"], ["Dust all doors"], ["Vacuum/Sweep & mop floor"],
  ]],
  ["Laundry", [
    ["Dust blinds/curtains", OFF], ["Clean switch plates", OFF], ["Dust baseboard"], ["Wipe down washer and dryer outside only"],
    ["Straighten items"], ["Empty trash can"], ["Dust all doors"], ["Vacuum/Sweep & mop floor"],
  ]],
  ["Living Room", [
    ["Dust baseboards"], ["Wipe down surfaces (tables, shelves, etc.)"], ["Wipe down window sills"],
    ["Wipe down blinds / dust curtains", OFF], ["Clean switch plates", OFF], ["Dust light fixtures"], ["Fluff and arrange cushions"],
    ["Trash removal/disposal"], ["Dust all doors"], ["Vacuum/Sweep & mop floor"],
  ]],
  ["All Bedrooms", [
    ["Wipe down surfaces (furniture, table, shelves)"], ["Dust blinds or curtains", OFF], ["Clean switch plates", OFF],
    ["Dust baseboards"], ["Trash removal/disposal"], ["Dust all doors"], ["Vacuum/Sweep & mop floor"],
  ]],
  ["All Bathrooms", [
    ["Dust blinds/curtains", OFF], ["Clean switch plates", OFF], ["Dust baseboards"], ["Dust light fixtures"],
    ["Clean toilets (including bowl, seat and base)"], ["Light scrub shower/tub(including tiles, grout and showerhead)"],
    ["Clean sink and faucet"], ["Wipe down mirrors"], ["Wipe down counters & outside cabinets"], ["Trash removal/disposal"],
    ["Dust all doors"], ["Vacuum/Sweep & mop floor"],
  ]],
];

const DEEP_EN: Sec[] = [
  ["Kitchen & Dining Area", [
    ["Clean countertops"], ["Clean outside cabinets and drawers"], ["Clean sink and faucet"], ["Stove: clean top & front"], ["Oven: clean outside"],
    ["Microwave: clean inside and outside"], ["Refrigerator: clean outside"], ["Dishwasher: clean outside"], ["Clean switch plates"],
    ["Trash removal/disposal"], ["Vacuum/Sweep and mop floor"], ["Clean doors"], ["Note: we can load the dishwasher if empty"],
  ]],
  ["All Bedrooms", [
    ["Wipe down/Dust surfaces"], ["Clean blinds or curtains"], ["Clean baseboards"], ["Clean all interior windows, doors, trims & baseboards"],
    ["Trash removal/disposal"], ["Clean switch plates"], ["Clean doors"], ["Vacuum/Sweep and mop the floors"],
  ]],
  ["Laundry", [
    ["Clean washer and dryer outside only"], ["Clean baseboards"], ["Straighten items"], ["Trash removal/disposal"], ["Clean switch plates"],
    ["Clean doors"], ["Vacuum & mop floors"],
  ]],
  ["Living Room", [
    ["Wipe down surfaces (tables, shelves, etc.)"], ["Clean window sills"], ["Wipe down blinds / dust curtains"], ["Dust light fixtures"],
    ["Clean baseboards"], ["Clean all windows (inside only)"], ["Clean ceiling fans"], ["Fluff and arrange cushions"], ["Trash removal/disposal"],
    ["Clean doors"], ["Clean switch plates"], ["Vacuum & mop floors"],
  ]],
  ["All Bathrooms", [
    ["Clean toilets (including bowl, seat and base)"], ["Scrub shower/tub (including tiles, grout, and showerhead)"], ["Clean sink and faucet"],
    ["Wipe down mirrors & interior windows"], ["Clean light fixtures"], ["Clean counters, cabinets (outside)"], ["Clean exhaust fan"],
    ["Clean baseboards"], ["Trash removal/disposal"], ["Clean switch plates"], ["Clean doors"], ["Vacuum/Sweep and mop floor"],
  ]],
];

const MOVE_OUT_EN: Sec[] = [
  ["Living Room", [
    ["Dust all surfaces (tables, shelves, etc.)"], ["Clean windowsills"], ["Wipe down blinds / dust curtains"], ["Dust light fixtures"],
    ["Clean/wipe down baseboards"], ["Clean all windows (inside only)"], ["Clean ceiling fans"], ["Trash removal/disposal"], ["Clean switch plates"],
    ["Clean doors"], ["Vacuum & mop floors"],
  ]],
  ["All Bedrooms", [
    ["Dust all surfaces"], ["Clean blinds or curtains"], ["Clean baseboards"], ["Clean all interior windows, doors, trims & baseboards"],
    ["Clean inside closets"], ["Trash removal/disposal"], ["Clean switch plates"], ["Clean doors"], ["Vacuum & mop floors"],
  ]],
  ["All Bathrooms", [
    ["Clean toilets (including bowl, seat and base)"], ["Scrub shower/tub (including tiles, grout, and showerhead)"], ["Clean sink and faucet"],
    ["Wipe down mirrors & interior windows"], ["Clean light fixtures"], ["Clean counters, cabinets (inside and outside)"], ["Check exhaust fan"],
    ["Clean walls and baseboards"], ["Trash removal/disposal"], ["Clean switch plates"], ["Clean doors"], ["Vacuum/Sweep and mop floor"],
  ]],
  ["Kitchen & Dining Area", [
    ["Clean countertops"], ["Clean inside and outside cabinets and drawers"], ["Clean sink and faucet"], ["Stove: clean top, front & inside"],
    ["Oven: clean inside and outside"], ["Microwave: clean inside and outside"], ["Refrigerator: clean inside and outside"],
    ["Dishwasher: clean inside and outside"], ["Vacuum/Sweep and mop floor"], ["Clean switch plates"], ["Clean doors"],
    ["Note: we can load the dishwasher if empty", OFF],
  ]],
  ["Laundry", [
    ["Clean washer and dryer inside and outside"], ["Clean baseboards"], ["Straighten items"], ["Trash removal/disposal"], ["Clean switch plates"],
    ["Clean doors"], ["Vacuum & mop floors"],
  ]],
];

// ───────── Spanish (translation of the same sheets) ─────────
const STANDARD_ES: Sec[] = [
  ["Cocina y comedor", [
    ["Lavavajillas: limpiar por fuera", { note: "Nota: no lavamos platos, cargamos el lavavajillas si está vacío." }],
    ["Limpiar/sacudir persianas o cortinas", OFF], ["Limpiar placas de interruptores", OFF],
    ["Limpiar encimeras"], ["Limpiar gabinetes y cajones por fuera"], ["Limpiar fregadero y grifo"], ["Estufa: limpiar parte superior y frente"],
    ["Microondas: limpiar por fuera"], ["Refrigerador: limpiar por fuera"], ["Sacudir zoclos"], ["Sacudir todas las puertas"], ["Aspirar/barrer y trapear el piso"],
  ]],
  ["Lavandería", [
    ["Sacudir persianas/cortinas", OFF], ["Limpiar placas de interruptores", OFF], ["Sacudir zoclos"], ["Limpiar lavadora y secadora solo por fuera"],
    ["Acomodar objetos"], ["Vaciar bote de basura"], ["Sacudir todas las puertas"], ["Aspirar/barrer y trapear el piso"],
  ]],
  ["Sala", [
    ["Sacudir zoclos"], ["Limpiar superficies (mesas, repisas, etc.)"], ["Limpiar repisas de ventanas"],
    ["Limpiar persianas / sacudir cortinas", OFF], ["Limpiar placas de interruptores", OFF], ["Sacudir lámparas"], ["Esponjar y acomodar cojines"],
    ["Retirar la basura"], ["Sacudir todas las puertas"], ["Aspirar/barrer y trapear el piso"],
  ]],
  ["Todas las recámaras", [
    ["Limpiar superficies (muebles, mesas, repisas)"], ["Sacudir persianas o cortinas", OFF], ["Limpiar placas de interruptores", OFF],
    ["Sacudir zoclos"], ["Retirar la basura"], ["Sacudir todas las puertas"], ["Aspirar/barrer y trapear el piso"],
  ]],
  ["Todos los baños", [
    ["Sacudir persianas/cortinas", OFF], ["Limpiar placas de interruptores", OFF], ["Sacudir zoclos"], ["Sacudir lámparas"],
    ["Limpiar inodoros (incluyendo taza, asiento y base)"], ["Tallar ligeramente regadera/tina (incluyendo azulejos, juntas y regadera)"],
    ["Limpiar lavabo y grifo"], ["Limpiar espejos"], ["Limpiar encimeras y gabinetes por fuera"], ["Retirar la basura"],
    ["Sacudir todas las puertas"], ["Aspirar/barrer y trapear el piso"],
  ]],
];

const DEEP_ES: Sec[] = [
  ["Cocina y comedor", [
    ["Limpiar encimeras"], ["Limpiar gabinetes y cajones por fuera"], ["Limpiar fregadero y grifo"], ["Estufa: limpiar parte superior y frente"], ["Horno: limpiar por fuera"],
    ["Microondas: limpiar por dentro y por fuera"], ["Refrigerador: limpiar por fuera"], ["Lavavajillas: limpiar por fuera"], ["Limpiar placas de interruptores"],
    ["Retirar la basura"], ["Aspirar/barrer y trapear el piso"], ["Limpiar puertas"], ["Nota: podemos cargar el lavavajillas si está vacío"],
  ]],
  ["Todas las recámaras", [
    ["Limpiar/sacudir superficies"], ["Limpiar persianas o cortinas"], ["Limpiar zoclos"], ["Limpiar todas las ventanas interiores, puertas, molduras y zoclos"],
    ["Retirar la basura"], ["Limpiar placas de interruptores"], ["Limpiar puertas"], ["Aspirar/barrer y trapear los pisos"],
  ]],
  ["Lavandería", [
    ["Limpiar lavadora y secadora solo por fuera"], ["Limpiar zoclos"], ["Acomodar objetos"], ["Retirar la basura"], ["Limpiar placas de interruptores"],
    ["Limpiar puertas"], ["Aspirar y trapear los pisos"],
  ]],
  ["Sala", [
    ["Limpiar superficies (mesas, repisas, etc.)"], ["Limpiar repisas de ventanas"], ["Limpiar persianas / sacudir cortinas"], ["Sacudir lámparas"],
    ["Limpiar zoclos"], ["Limpiar todas las ventanas (solo por dentro)"], ["Limpiar ventiladores de techo"], ["Esponjar y acomodar cojines"], ["Retirar la basura"],
    ["Limpiar puertas"], ["Limpiar placas de interruptores"], ["Aspirar y trapear los pisos"],
  ]],
  ["Todos los baños", [
    ["Limpiar inodoros (incluyendo taza, asiento y base)"], ["Tallar regadera/tina (incluyendo azulejos, juntas y regadera)"], ["Limpiar lavabo y grifo"],
    ["Limpiar espejos y ventanas interiores"], ["Limpiar lámparas"], ["Limpiar encimeras y gabinetes (por fuera)"], ["Limpiar extractor"],
    ["Limpiar zoclos"], ["Retirar la basura"], ["Limpiar placas de interruptores"], ["Limpiar puertas"], ["Aspirar/barrer y trapear el piso"],
  ]],
];

const MOVE_OUT_ES: Sec[] = [
  ["Sala", [
    ["Sacudir todas las superficies (mesas, repisas, etc.)"], ["Limpiar repisas de ventanas"], ["Limpiar persianas / sacudir cortinas"], ["Sacudir lámparas"],
    ["Limpiar zoclos"], ["Limpiar todas las ventanas (solo por dentro)"], ["Limpiar ventiladores de techo"], ["Retirar la basura"], ["Limpiar placas de interruptores"],
    ["Limpiar puertas"], ["Aspirar y trapear los pisos"],
  ]],
  ["Todas las recámaras", [
    ["Sacudir todas las superficies"], ["Limpiar persianas o cortinas"], ["Limpiar zoclos"], ["Limpiar todas las ventanas interiores, puertas, molduras y zoclos"],
    ["Limpiar clósets por dentro"], ["Retirar la basura"], ["Limpiar placas de interruptores"], ["Limpiar puertas"], ["Aspirar y trapear los pisos"],
  ]],
  ["Todos los baños", [
    ["Limpiar inodoros (incluyendo taza, asiento y base)"], ["Tallar regadera/tina (incluyendo azulejos, juntas y regadera)"], ["Limpiar lavabo y grifo"],
    ["Limpiar espejos y ventanas interiores"], ["Limpiar lámparas"], ["Limpiar encimeras y gabinetes (por dentro y por fuera)"], ["Revisar el extractor"],
    ["Limpiar paredes y zoclos"], ["Retirar la basura"], ["Limpiar placas de interruptores"], ["Limpiar puertas"], ["Aspirar/barrer y trapear el piso"],
  ]],
  ["Cocina y comedor", [
    ["Limpiar encimeras"], ["Limpiar gabinetes y cajones por dentro y por fuera"], ["Limpiar fregadero y grifo"], ["Estufa: limpiar parte superior, frente e interior"],
    ["Horno: limpiar por dentro y por fuera"], ["Microondas: limpiar por dentro y por fuera"], ["Refrigerador: limpiar por dentro y por fuera"],
    ["Lavavajillas: limpiar por dentro y por fuera"], ["Aspirar/barrer y trapear el piso"], ["Limpiar placas de interruptores"], ["Limpiar puertas"],
    ["Nota: podemos cargar el lavavajillas si está vacío", OFF],
  ]],
  ["Lavandería", [
    ["Limpiar lavadora y secadora por dentro y por fuera"], ["Limpiar zoclos"], ["Acomodar objetos"], ["Retirar la basura"], ["Limpiar placas de interruptores"],
    ["Limpiar puertas"], ["Aspirar y trapear los pisos"],
  ]],
];

export const SAMPLE_KEYS = ["standard", "deep", "move_out", "move_in"] as const;
export type SampleKey = (typeof SAMPLE_KEYS)[number];

// Move In has no reference sheet of its own yet: it starts from the Move Out list.
const SETS: Record<SampleKey, { en: Sec[]; es: Sec[]; name: { en: string; es: string } }> = {
  standard: { en: STANDARD_EN, es: STANDARD_ES, name: { en: "Standard Clean", es: "Limpieza estándar" } },
  deep: { en: DEEP_EN, es: DEEP_ES, name: { en: "Deep Cleaning", es: "Limpieza profunda" } },
  move_out: { en: MOVE_OUT_EN, es: MOVE_OUT_ES, name: { en: "Move Out", es: "Mudanza (salida)" } },
  move_in: { en: MOVE_OUT_EN, es: MOVE_OUT_ES, name: { en: "Move In", es: "Mudanza (entrada)" } },
};

/** The note shown in the box under every sheet. */
const NOTICE = {
  en: "To ensure we provide the best possible cleaning service, we kindly ask that your home is prepared prior to our arrival.\nPlease take a few moments to tidy up and remove any personal items, clutter, or dishes, so our team can focus on giving your home a thorough and efficient cleaning.\nThank you for your cooperation and support. We look forward to making your home shine!",
  es: "Para brindarle el mejor servicio de limpieza posible, le pedimos amablemente que su hogar esté preparado antes de nuestra llegada.\nDedique unos minutos a ordenar y retirar objetos personales, desorden o platos, para que nuestro equipo pueda enfocarse en dejar su hogar limpio a fondo y de forma eficiente.\n¡Gracias por su cooperación y apoyo! Esperamos hacer que su hogar brille.",
} as const;

const lang = (locale: string) => (locale === "es" ? "es" : "en");

export type SampleSection = { category: string; items: { id: null; title: string; instructions: string; included: boolean }[] };

export const sampleName = (key: SampleKey, locale: string) => SETS[key].name[lang(locale)];
export const sampleNotice = (locale: string) => NOTICE[lang(locale)];

export function sampleSections(key: SampleKey, locale: string): SampleSection[] {
  return SETS[key][lang(locale)].map(([category, rows]) => ({
    category,
    items: rows.map(([title, o]) => ({ id: null, title, instructions: o?.note ?? "", included: !o?.off })),
  }));
}

/** The sample that matches a service type code (standard, deep, move_out, move_in), if any. */
export const sampleForService = (code: string | null | undefined): SampleKey =>
  (SAMPLE_KEYS as readonly string[]).includes(code ?? "") ? (code as SampleKey) : "standard";
