import { useState, type ChangeEvent } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  FileSpreadsheet,
  RefreshCw,
  Upload,
} from "lucide-react";
import {
  applyActeImport,
  previewActeImport,
  type ActeImportPreview,
  type ActeImportResult,
} from "../../../services/acte-import-api";
import { errorMessage } from "../../../utils/errors";

const STATUS_LABELS = {
  A_IMPORTER: "À importer",
  DEJA_PRESENT: "Déjà présent",
  BLOQUE: "À corriger",
} as const;

export function ActeImportSection() {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<ActeImportPreview | null>(null);
  const [result, setResult] = useState<ActeImportResult | null>(null);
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
      setPreview(await previewActeImport(file));
    } catch (cause) {
      setPreview(null);
      setError(errorMessage(cause, "Impossible d'analyser le fichier Excel."));
    } finally {
      setBusy(false);
    }
  }

  async function handleApply(): Promise<void> {
    if (!file || !preview || preview.resume.bloques > 0) return;
    setBusy(true);
    setError(null);
    try {
      setResult(
        await applyActeImport(file, preview.sha256, preview.dateEffet),
      );
    } catch (cause) {
      setError(errorMessage(cause, "L'import des actes a échoué."));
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
            Import des actes et prestations
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Classeur .xlsx avec l’onglet « Acte et Prestation »; les catégories
            peuvent être dans une colonne « Catégorie » ou dans l’onglet
            « Catégorie ». Les plafonds annuels répétés à l’identique sur tous
            les actes d’une catégorie sont importés comme plafond partagé; les
            autres restent individuels. « Exclu », « DG » et le nombre maximal
            de séances sont interprétés selon le régime et l’unité du modèle.
            Toute incohérence bloque l’ensemble de l’import. Les actes
            existants ne sont jamais écrasés.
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
              {preview.resume.total} acte(s) · {preview.resume.aImporter} à
              importer · {preview.resume.dejaPresents} déjà présent(s) ·{" "}
              {preview.resume.bloques} à corriger ·{" "}
              {preview.resume.categoriesACreer} catégorie(s) à créer ·{" "}
              {preview.resume.plafondsACreer} plafond(s) à créer · effet au{" "}
              {preview.dateEffet}
            </p>
            <button
              type="button"
              onClick={() => void handleApply()}
              disabled={
                busy ||
                result !== null ||
                preview.resume.bloques > 0 ||
                (preview.resume.aImporter === 0 &&
                  preview.resume.categoriesACreer === 0 &&
                  preview.resume.plafondsACreer === 0)
              }
              className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busy && <RefreshCw size={16} className="animate-spin" />}
              Confirmer l’import
            </button>
          </div>

          {preview.resume.bloques > 0 && (
            <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
              Corrigez les lignes bloquées dans Excel puis relancez l’analyse.
              Aucune donnée ne sera importée tant qu’il reste des erreurs.
            </p>
          )}

          <div className="max-w-full max-h-[55vh] overflow-auto rounded-lg border border-slate-200">
            <table className="min-w-[1550px] w-full border-collapse text-left text-sm">
              <thead className="sticky top-0 bg-slate-100 text-xs uppercase text-slate-600">
                <tr>
                  <th className="px-3 py-2">Ligne</th>
                  <th className="px-3 py-2">Catégorie</th>
                  <th className="px-3 py-2">Code</th>
                  <th className="px-3 py-2">Acte / prestation</th>
                  <th className="px-3 py-2">Libellés facture</th>
                  <th className="px-3 py-2">Régime</th>
                  <th className="px-3 py-2">Plafond / acte</th>
                  <th className="px-3 py-2">Plafond annuel</th>
                  <th className="px-3 py-2">Portée annuelle</th>
                  <th className="px-3 py-2">Résultat</th>
                  <th className="px-3 py-2">Erreurs</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {preview.lignes.map((row) => (
                  <tr
                    key={`${row.ligneExcel}-${row.code || "invalid"}`}
                    className={
                      row.statut === "BLOQUE" ? "bg-red-50/60" : "bg-white"
                    }
                  >
                    <td className="px-3 py-2 tabular-nums">{row.ligneExcel}</td>
                    <td className="px-3 py-2">{row.categorie || "—"}</td>
                    <td className="px-3 py-2 font-mono">{row.code || "—"}</td>
                    <td className="px-3 py-2">{row.nomActe || "—"}</td>
                    <td className="px-3 py-2">{row.listeLibelle || "—"}</td>
                    <td className="px-3 py-2">{row.regime}</td>
                    <td className="px-3 py-2">{row.plafondParActe || "—"}</td>
                    <td className="px-3 py-2">{row.plafondParAn || "—"}</td>
                    <td className="px-3 py-2">{row.porteeAnnuelle || "—"}</td>
                    <td className="px-3 py-2 font-semibold">
                      {STATUS_LABELS[row.statut]}
                    </td>
                    <td className="max-w-[360px] whitespace-normal px-3 py-2 text-xs text-red-800">
                      {row.erreurs.length ? row.erreurs.join(" ") : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-slate-500">
            Empreinte SHA-256 :{" "}
            <span className="font-mono">{preview.sha256}</span>
          </p>
        </div>
      )}

      {result && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900"
        >
          <CheckCircle2 size={18} className="mt-0.5 shrink-0" />
          <span>
            Import terminé : {result.categoriesCreees} catégorie(s),{" "}
            {result.actesCrees} acte(s) et {result.plafondsCrees} plafond(s)
            créé(s); {result.dejaPresents} acte(s) déjà présent(s).
          </span>
        </div>
      )}
    </section>
  );
}
