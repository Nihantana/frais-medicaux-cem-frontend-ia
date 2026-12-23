import { useState } from "react";
import { focusAdjacentEditableCell } from "../../utils/editableCellNavigation";

type Props = {
  value: string;
  isLocked?: boolean;
  placeholder?: string;
  className?: string;
  emptyValue?: string;
  onSave: (value: string) => void;
};

export default function EditableStringCell({
  value,
  isLocked = false,
  placeholder,
  className = "",
  emptyValue = "",
  onSave,
}: Props) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);

  const startEditing = () => {
    if (isLocked || editing) return;
    setDraft(value);
    setEditing(true);
  };

  const commit = () => {
    onSave(draft);
    setEditing(false);
  };

  const cancel = () => setEditing(false);

  const closeIfUnchanged = () => {
    if (draft === value) setEditing(false);
  };

  return (
    <td
      data-editable-cell="true"
      data-editable-cell-locked={isLocked ? "true" : undefined}
      className={`relative h-full max-w-20 truncate px-3 text-xs ${isLocked ? "cursor-not-allowed bg-slate-100 text-slate-400" : "cursor-text hover:bg-red-50/40"} ${className}`}
      onClick={startEditing}
      onMouseLeave={closeIfUnchanged}
    >
      {editing ? (
        <>
          <input type="text"
            autoFocus
            className="h-9 w-full rounded-md border border-slate-300 bg-white px-2 text-xs text-slate-800 shadow-sm transition focus:border-red-400 focus:outline-none focus:ring-2 focus:ring-red-100"
            placeholder={placeholder}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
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
        value || (emptyValue && <span className="absolute inset-0 flex items-center justify-center">{emptyValue}</span>)
      )}
    </td>
  );
}
