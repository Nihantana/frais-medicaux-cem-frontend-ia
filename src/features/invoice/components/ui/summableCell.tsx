import { useLayoutEffect, useRef, useState } from "react";
import { focusAdjacentEditableCell } from "../../../../utils/editableCellNavigation";

type Props = {
  value: number;
  isLocked?: boolean;
  placeholder?: string;
  className?: string;
  emptyValue?: string;
  onSave: (value: number) => void;
};

// Chiffres uniquement, avec un séparateur décimal optionnel (. ou ,)
const NUMERIC_PATTERN = /^\d*[.,]?\d*$/;

const formatter = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 });

// Remplace l'espace insécable (U+202F / U+00A0) de fr-FR par un espace normal
const formatNumber = (n: number) =>
  formatter.format(n).replace(/\u202f|\u00a0/g, " ");

// Formate une saisie brute ("30000,5") en "30 000,5"
const formatDraft = (raw: string) => {
  if (raw === "") return "";
  const [int, dec] = raw.split(/[.,]/);
  const intFormatted = int.replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  const hasSeparator = /[.,]/.test(raw);
  return hasSeparator ? `${intFormatted},${dec ?? ""}` : intFormatted;
};

export default function SummableNumberCell({
  value,
  isLocked = false,
  placeholder = "Montant à ajouter",
  className = "",
  emptyValue = "",
  onSave,
}: Props) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(""); // chiffres bruts, sans espaces

  const inputRef = useRef<HTMLInputElement>(null);
  // Nombre de caractères (hors espaces) situés avant le curseur
  const caretRef = useRef<number | null>(null);

  // Après chaque changement du draft, on replace le curseur
  // au même endroit logique malgré les espaces ajoutés ou retirés
  useLayoutEffect(() => {
    const input = inputRef.current;
    if (!input || caretRef.current === null) return;

    const formatted = input.value;
    let count = 0;
    let pos = 0;
    while (pos < formatted.length && count < caretRef.current) {
      if (formatted[pos] !== " ") count++;
      pos++;
    }
    input.setSelectionRange(pos, pos);
    caretRef.current = null;
  }, [draft]);

  const startEditing = () => {
    if (isLocked || editing) return;
    setDraft("");
    setEditing(true);
  };

  const commit = () => {
    const added = parseFloat(draft.replace(",", "."));
    if (!Number.isNaN(added)) {
      onSave(added);
    }
    setEditing(false);
  };

  const cancel = () => setEditing(false);

  return (
    <td
      data-editable-cell="true"
      data-editable-cell-locked={isLocked ? "true" : undefined}
      className={`relative h-full cursor-pointer truncate px-3 text-xs hover:bg-slate-50 ${className}`}
      onClick={startEditing}
    >
      {editing ? (
        <>
          <input
            ref={inputRef}
            type="text"
            inputMode="decimal"
            autoFocus
            className="h-full w-full"
            placeholder={placeholder}
            value={formatDraft(draft)}
            onChange={(e) => {
              const el = e.target;
              const caret = el.selectionStart ?? el.value.length;
              const raw = el.value.replace(/\s/g, "");

              if (NUMERIC_PATTERN.test(raw)) {
                caretRef.current = el.value
                  .slice(0, caret)
                  .replace(/\s/g, "").length;
                setDraft(raw);
              }
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                commit();
              }
              if (e.key === "Tab") {
                if (focusAdjacentEditableCell(e.currentTarget, e.shiftKey ? -1 : 1)) {
                  e.preventDefault();
                }
                commit();
              }
              if (e.key === "Escape") cancel();
            }}
          />
        </>
      ) : (
        value === 0 && emptyValue
          ? <span className="absolute inset-0 flex items-center justify-center">{emptyValue}</span>
          : formatNumber(value)
      )}
    </td>
  );
}
