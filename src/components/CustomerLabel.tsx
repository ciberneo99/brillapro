/** Customer name for lists and the calendar: company first and bold (when there is one), then the contact person. */
export function CustomerLabel({ name, company, className }: { name: string; company?: string | null; className?: string }) {
  const co = company?.trim() || "";
  const person = name.trim();
  if (!co) return <span className={className}>{person}</span>;
  const showPerson = person && person.toLowerCase() !== co.toLowerCase();
  return <span className={className}><strong>{co}</strong>{showPerson && <span className="font-normal"> · {person}</span>}</span>;
}
