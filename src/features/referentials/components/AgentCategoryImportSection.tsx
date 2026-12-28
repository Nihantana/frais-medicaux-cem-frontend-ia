import { useState, type ChangeEvent } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  FileSpreadsheet,
  RefreshCw,
  Upload,
} from "lucide-react";
import {
  applyAgentCategoryImport,
  previewAgentCategoryImport,
  type AgentCategoryImportPreview,
  type AgentCategoryImportResult,
} from "../../../services/agent-category-import-api";
import { errorMessage } from "../../../utils/errors";

export function AgentCategoryImportSection() {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<AgentCategoryImportPreview | null>(
    null,
  );
  const [result, setResult] = useState<AgentCategoryImportResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function selectFile(event: ChangeEvent<HTMLInputElement>): void {
    setFile(event.target.files?.[0] ?? null);
    setPreview(null);
    setResult(null);
    setError(null);
  }

  async function handlePreview(): Promise<void> {
    if (!file) return;
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      setPreview(await previewAgentCategoryImport(file));
    } catch (cause) {
      setPreview(null);
      setError(errorMessage(cause, "Impossible d'analyser le fichier Excel."));
    } finally {
      setBusy(false);
    }
  }

  async function handleApply(): Promise<void> {
    if (!file || !preview || preview.aCreer === 0) return;
    setBusy(true);
    setError(null);
    try {
      setResult(await applyAgentCategoryImport(file, preview.sha256));
    } catch (cause) {
      setError(errorMessage(cause, "L'import des catégories agents a échoué."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-start gap-3">
        <FileSpreadsheet className="mt-1 text-emerald-700" size={22} />
        <div>
          <h2 className="font-semibold text-slate-900">
            Import des catégories agents
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Fichier .xlsx à un seul onglet. La cellule A1 doit contenir
            « Catégorie Agent » et les codes doivent être dans la colonne A.
            Seules les catégories absentes seront ajoutées.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <input
          type="file"
          accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          onChange={selectFile}
          className="block w-full max-w-xl rounded-lg border border-slate-300 bg-white text-sm text-slate-700 file:mr-4 file:border-0 file:bg-slate-100 file:px-4 file:py-2.5 file:font-semibold file:text-slate-700 hover:file:bg-slate-200"
        />
        <button
          type="button"
          onClick={() => void handlePreview()}
          disabled={!file || busy}
          className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-red-700 px-4 py-2 text-sm font-semibold text-white hover:bg-red-800 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busy ? (
            <RefreshCw size={16} className="animate-spin" />
          ) : (
            <Upload size={16} />
          )}
          Analyser
        </button>
      </div>
      {file && <p className="text-xs text-slate-500">{file.name}</p>}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
        >
          <AlertTriangle size={18} className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {preview && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
            <p className="font-medium text-slate-800">
              {preview.total} catégorie(s) · {preview.aCreer} à créer ·{" "}
              {preview.dejaPresentes} déjà présente(s)
            </p>
            <button
              type="button"
              onClick={() => void handleApply()}
              disabled={busy || result !== null || preview.aCreer === 0}
              className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busy && <RefreshCw size={16} className="animate-spin" />}
              Confirmer l’import
            </button>
          </div>

          <div className="max-h-64 overflow-auto rounded-lg border border-slate-200">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="sticky top-0 bg-slate-100 text-xs uppercase text-slate-600">
                <tr>
                  <th className="px-3 py-2">Ligne</th>
                  <th className="px-3 py-2">Catégorie Agent</th>
                  <th className="px-3 py-2">Résultat</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {preview.lignes.map((row) => (
                  <tr key={row.ligneExcel}>
                    <td className="px-3 py-2 tabular-nums">{row.ligneExcel}</td>
                    <td className="px-3 py-2 font-medium text-slate-900">
                      {row.codeCategory}
                    </td>
                    <td className="px-3 py-2">
                      {row.statut === "A_CREER"
                        ? "À créer"
                        : "Déjà présente"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {result && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900"
        >
          <CheckCircle2 size={18} className="mt-0.5 shrink-0" />
          <span>
            Import terminé : {result.creees} catégorie(s) créée(s),{" "}
            {result.dejaPresentes} déjà présente(s). Aucune catégorie existante
            n’a été modifiée.
          </span>
        </div>
      )}
    </section>
  );
}
