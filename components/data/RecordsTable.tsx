import { ActionButton } from "@/components/ActionButton";
import { deleteRecord } from "@/app/actions/data";
import { MetricFieldDTO, DataRecordDTO } from "@/lib/dataTypes";
import { Chip } from "@/components/ui";

function fmt(field: MetricFieldDTO, v: unknown): string {
  if (v === undefined || v === null || v === "") return "";
  if (field.valueType === "boolean") return v ? "Yes" : "No";
  if (field.valueType === "rating") return `${v}/${field.ratingMax ?? 10}`;
  return String(v);
}

export function RecordsTable({
  fields,
  records,
}: {
  fields: MetricFieldDTO[];
  records: DataRecordDTO[];
}) {
  if (records.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-line2 bg-surface/50 p-8 text-center text-sm text-faint">
        No entries yet. Add one above or import a CSV.
      </div>
    );
  }
  return (
    <div className="overflow-x-auto rounded-xl border border-line">
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr className="bg-panel">
            <th className="whitespace-nowrap p-2 text-left font-medium text-faint">Date</th>
            <th className="whitespace-nowrap p-2 text-left font-medium text-faint">Location</th>
            {fields.map((f) => (
              <th key={f.key} className="whitespace-nowrap p-2 text-left font-medium text-faint">
                {f.label}
                {f.unit ? <span className="text-faint/70"> ({f.unit})</span> : null}
              </th>
            ))}
            <th className="whitespace-nowrap p-2 text-left font-medium text-faint">Notes</th>
            <th className="p-2"></th>
          </tr>
        </thead>
        <tbody>
          {records.map((r) => (
            <tr key={r.id} className="border-t border-line align-top">
              <td className="whitespace-nowrap p-2 font-medium text-ink">
                {r.recordedAt}
                {r.source !== "MANUAL" && (
                  <span className="ml-1 align-middle text-[0.65rem] text-faint">({r.source.toLowerCase()})</span>
                )}
              </td>
              <td className="whitespace-nowrap p-2">
                {r.scope === "COURSE" ? (
                  <span className="text-faint">Course</span>
                ) : (
                  <Chip>{r.locationLabel}</Chip>
                )}
              </td>
              {fields.map((f) => (
                <td key={f.key} className="whitespace-nowrap p-2 text-muted">
                  {fmt(f, r.values[f.key])}
                </td>
              ))}
              <td className="max-w-[16rem] p-2 text-muted">{r.notes}</td>
              <td className="p-2 text-right">
                <ActionButton
                  action={deleteRecord}
                  args={[r.id]}
                  className="btn-ghost"
                  confirm="Delete this entry?"
                >
                  ×
                </ActionButton>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
