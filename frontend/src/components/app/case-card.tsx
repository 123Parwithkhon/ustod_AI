import type { AppDictionary } from "@/i18n/app/ru";
import type { PracticalCase } from "@/lib/api/schemas";
import { ActionButton } from "./action-button";
import { Card, Disclosure, RichText } from "./blocks";
import { CaseEditor } from "./case-editor";

export function CaseCard({ item, t, teacher }: { item: PracticalCase; t: AppDictionary; teacher: boolean }) {
  return (
    <Card title={item.title}>
      <p className="-mt-3 mb-4 text-sm text-muted-foreground">{t.cases.from}: {item.document_title}</p>
      <RichText text={item.description} />
      {item.expected_solution && (
        <div className="mt-4 rounded-lg bg-muted p-4">
          <h3 className="mb-1 font-semibold">{t.cases.solution}</h3>
          <RichText text={item.expected_solution} />
        </div>
      )}
      <h3 className="mt-5 mb-2 font-semibold">{t.cases.criteria}</h3>
      <ul className="space-y-2">
        {item.evaluation_criteria.map((criterion, index) => (
          <li key={index} className="flex justify-between gap-4 border-b pb-2 last:border-0">
            <span>
              {criterion.name}
              {criterion.description && <span className="block text-sm text-muted-foreground">{criterion.description}</span>}
            </span>
            <span className="font-semibold tabular-nums">{criterion.weight}%</span>
          </li>
        ))}
      </ul>
      {teacher && (
        <div className="mt-5 flex flex-wrap items-start gap-3">
          <Disclosure label={t.ui.edit}>
            <CaseEditor item={item} t={t.cases} titleLabel={t.labels.title} />
          </Disclosure>
          <ActionButton label={t.ui.delete} method="DELETE" path={`/cases/${item.id}`} confirm={t.cases.deleteConfirm} variant="destructive" />
        </div>
      )}
    </Card>
  );
}
