"use client";

import { useEffect, useRef, useState } from "react";
import { Sparkles } from "lucide-react";
import { CategoryPicker, type CategoryChoice } from "@/components/bank/CategoryPicker";
import { Field } from "@/components/ui";
import { SmartTextInput } from "@/components/ui/SmartTextInput";
import { suggestExpenseCategory } from "@/modules/expenses/actions";

/**
 * Category + vendor of an expense. When a vendor is typed and no category has been chosen yet, the category this company
 * picked for that vendor before is filled in and flagged as a suggestion. Choosing a category by hand always wins.
 */
export function VendorCategoryFields({
  choices, defaultCategory, defaultVendor, labels,
}: {
  choices: CategoryChoice[]; defaultCategory: string; defaultVendor: string;
  labels: { category: string; chooseCategory: string; vendor: string; suggested: string };
}) {
  const [category, setCategory] = useState(defaultCategory);
  const [suggested, setSuggested] = useState(false);
  const decided = useRef(Boolean(defaultCategory)); // a category is already there (editing, or chosen by hand): never overwrite it
  const asked = useRef(0);

  // The receipt reader fills the category through this event.
  useEffect(() => {
    const on = (e: Event) => {
      const id = (e as CustomEvent<{ id: string }>).detail?.id;
      if (id && choices.some((c) => c.id === id)) { decided.current = true; setSuggested(false); setCategory(id); }
    };
    window.addEventListener("bp:set-category", on);
    return () => window.removeEventListener("bp:set-category", on);
  }, [choices]);

  async function ask(vendor: string) {
    if (decided.current || vendor.trim().length < 2) return;
    const ticket = ++asked.current;
    const id = await suggestExpenseCategory(vendor).catch(() => null);
    if (ticket !== asked.current || decided.current || !id || !choices.some((c) => c.id === id)) return;
    setCategory(id);
    setSuggested(true);
  }

  return (
    <>
      <Field label={labels.category} htmlFor="category_id">
        <CategoryPicker
          name="category_id" value={category} choices={choices} placeholder={labels.chooseCategory} ariaLabel={labels.category}
          onChange={(id) => { decided.current = true; setSuggested(false); setCategory(id); }}
        />
        {suggested && <p className="mt-1 flex items-center gap-1 text-xs font-medium text-primary"><Sparkles className="h-3.5 w-3.5" aria-hidden />{labels.suggested}</p>}
      </Field>
      <Field label={labels.vendor} htmlFor="vendor">
        <div onBlur={(e) => void ask((e.target as HTMLInputElement).value)}>
          <SmartTextInput id="vendor" name="vendor" mode="name" maxLength={120} defaultValue={defaultVendor} />
        </div>
      </Field>
    </>
  );
}
