import { useEffect, useMemo, useRef, useState } from "react";
import EditableDateCell from "./editableDateCell";
import { EditableNumberCell } from "../../../../components/ui";
import { t5ParAnColumns as columns } from "../../data/tableColumn";
import type { T5ParAnTableProps } from "../../types/t5ParAn";
import T5RefSocialFilterHeader from "./T5RefSocialFilterHeader";
import T5LibelleCell from "./T5LibelleCell";

const cellClass = "border-b border-slate-100 px-4 py-3 text-slate-700";
const moneyFormatter = new Intl.NumberFormat("fr-FR", {
  maximumFractionDigits: 0,
});

export default function T5ParAnTable({
  rows,
  onCellChange,
  focusRefSocial,
  activeRowId = null,
  canEditRows = true,
  targetType,
  targetLabel,
  actes = [],
}: T5ParAnTableProps) {
  const focusedRowRef = useRef<HTMLTableRowElement>(null);
  const [refSocialFilter, setRefSocialFilter] = useState("");
  const targetRowId = rows.reduce<number | undefined>(
    (lastId, row) =>
      row.refSocial === focusRefSocial ? row.id : lastId,
    undefined,
  );
  const focusedRowId = activeRowId ?? targetRowId;
  const visibleRows = useMemo(() => {
    const query = refSocialFilter.trim().toLocaleLowerCase();
    return rows.filter(
      (row) =>
        row.id === activeRowId ||
        !query ||
        row.refSocial.toLocaleLowerCase().includes(query),
    );
  }, [rows, activeRowId, refSocialFilter]);

  useEffect(() => {
    if (!focusedRowRef.current) return;
    focusedRowRef.current.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
    focusedRowRef.current.focus({ preventScroll: true });
  }, [focusedRowId]);

  return (
    <div className="min-h-0 flex-1 overflow-auto">
      <table className="h-fit w-max min-w-full table-fixed border-collapse text-[15px]">
        <thead className="sticky top-0 z-10 bg-slate-50 text-left">
          <tr>
            {columns.map((column) =>
              column.key === "refSocial" ? (
                <T5RefSocialFilterHeader
                  key={column.key}
                  label={column.label}
                  width={column.width}
                  value={refSocialFilter}
                  onChange={setRefSocialFilter}
                />
              ) : (
                <th
                  key={column.key}
                  className={`border-b border-slate-200 bg-slate-50 px-4 py-3 text-left text-xs font-bold uppercase text-slate-600 ${column.width}`}
                >
                  {column.label}
                </th>
              ),
            )}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {visibleRows.map((row) => (
            <tr
              key={row.id}
              ref={row.id === focusedRowId ? focusedRowRef : undefined}
              tabIndex={row.id === focusedRowId ? -1 : undefined}
              className={`h-12 bg-white transition-colors hover:bg-slate-50/70 ${row.id === activeRowId ? "relative z-[1] bg-blue-50 [&>td]:border-y-2 [&>td]:border-blue-600 [&>td:first-child]:border-l-2 [&>td:last-child]:border-r-2 [&>td:first-child]:border-l-blue-600 [&>td:last-child]:border-r-blue-600" : ""} ${row.id === targetRowId && activeRowId === null ? "focus:outline focus:outline-2 focus:outline-red-400" : ""}`}
            >
              {columns.map((column) => {
                const className = `${cellClass} ${column.width}`;
                const isLocked = activeRowId !== null && activeRowId !== row.id;

                if (column.key === "refSocial") {
                  return (
                    <td
                      key={column.key}
                      className={`${className} truncate ${isLocked ? "cursor-not-allowed bg-slate-100 text-slate-400" : ""}`}
                    >
                      {row.refSocial || "—"}
                    </td>
                  );
                }

                if (column.key === "libelle") {
                  return (
                    <T5LibelleCell
                      key={column.key}
                      value={row.libelle}
                      className={className}
                      isLocked={isLocked}
                      canEditRows={canEditRows}
                      targetType={targetType}
                      targetLabel={targetLabel}
                      actes={actes}
                      onSave={(value) => onCellChange(row.id, "libelle", value)}
                      onActeSelect={(acte) =>
                        onCellChange(row.id, "libelle", {
                          libelle: acte.label,
                          acteId: acte.id,
                        })
                      }
                    />
                  );
                }

                if (!canEditRows) {
                  const value = row[column.key];
                  return (
                    <td key={column.key} className={`${className} truncate`}>
                      {typeof value === "number"
                        ? moneyFormatter.format(value)
                        : (value ?? "—")}
                    </td>
                  );
                }

                if (column.key === "dateActe") {
                  return (
                    <EditableDateCell
                      key={column.key}
                      value={row.dateActe}
                      className={className}
                      isLocked={isLocked}
                      onSave={(nextValue) =>
                        onCellChange(row.id, "dateActe", nextValue)
                      }
                    />
                  );
                }

                if (column.key === "montantActe") {
                  return (
                    <EditableNumberCell
                      key={column.key}
                      value={row.montantActe}
                      className={className}
                      isLocked={isLocked}
                      onSave={(nextValue) =>
                        onCellChange(row.id, "montantActe", nextValue)
                      }
                    />
                  );
                }

                const value = row[column.key];
                const displayValue =
                  typeof value === "number"
                    ? moneyFormatter.format(value)
                    : (value ?? "");
                return (
                  <td
                    key={column.key}
                    className={`${className} truncate ${isLocked ? "cursor-not-allowed bg-slate-100 text-slate-400" : ""}`}
                  >
                    {displayValue}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
