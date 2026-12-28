import { useState, type ChangeEvent } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  FileSpreadsheet,
  RefreshCw,
  Upload,
} from "lucide-react";
import {
  applyOrganizationalStructureImport,
  previewOrganizationalStructureImport,
  type DirectionImportPreviewRow,
  type OrganizationalImportRowStatus,
  type OrganizationalStructureImportPreview,
  type OrganizationalStructureImportResult,
  type ServiceImportPreviewRow,
} from "../../../services/organizational-structure-import-api";
import { errorMessage } from "../../../utils/errors";

const STATUS_LABELS: Record<OrganizationalImportRowStatus, string> = {
  A_CREER: "À créer",
  DEJA_PRESENTE: "Déjà présent",
  BLOQUE: "À corriger",
};

function DirectionRows({
  rows,
}: {
  rows: DirectionImportPreviewRow[];
}) {
  return (
    <div className="max-h-64 overflow-auto rounded-lg border border-slate-200">
      <table className="w-full border-collapse text-left text-sm">
        <thead className="sticky top-0 bg-slate-100 text-xs uppercase text-slate-600">
          <tr>
            <th className="px-3 py-2">Ligne</th>
            <th className="px-3 py-2">Code Direction</th>
            <th className="px-3 py-2">Nom Direction</th>
            <th className="px-3 py-2">Résultat</th>
            <th className="px-3 py-2">Erreurs</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((row) => (
            <tr
              key={row.ligneExcel}
              className={row.statut === "BLOQUE" ? "bg-red-50/60" : "bg-white"}
            >
              <td className="px-3 py-2 tabular-nums">{row.ligneExcel}</td>
              <td className="px-3 py-2 font-mono text-xs">
                {row.codeDirection || "—"}
              </td>
              <td className="px-3 py-2">{row.nomDirection || "—"}</td>
              <td className="px-3 py-2 font-semibold">
                {STATUS_LABELS[row.statut]}
              </td>
              <td className="px-3 py-2 text-xs text-red-800">
                {row.erreurs.join(" ") || "—"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ServiceRows({ rows }: { rows: ServiceImportPreviewRow[] }) {
  return (
    <div className="max-h-64 overflow-auto rounded-lg border border-slate-200">
      <table className="w-full border-collapse text-left text-sm">
        <thead className="sticky top-0 bg-slate-100 text-xs uppercase text-slate-600">
          <tr>
            <th className="px-3 py-2">Ligne</th>
            <th className="px-3 py-2">Code Service</th>
            <th className="px-3 py-2">Nom Service</th>
            <th className="px-3 py-2">Code Direction lié</th>
            <th className="px-3 py-2">Résultat</th>
            <th className="px-3 py-2">Erreurs</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((row) => (
            <tr
              key={row.ligneExcel}
              className={row.statut === "BLOQUE" ? "bg-red-50/60" : "bg-white"}
            >
              <td className="px-3 py-2 tabular-nums">{row.ligneExcel}</td>
              <td className="px-3 py-2 font-mono text-xs">
                {row.codeService || "—"}
              </td>
              <td className="px-3 py-2">{row.nomService || "—"}</td>
              <td className="px-3 py-2 font-mono text-xs">
                {row.codeDirection || "—"}
              </td>
              <td className="px-3 py-2 font-semibold">
                {STATUS_LABELS[row.statut]}
              </td>
              <td className="px-3 py-2 text-xs text-red-800">
                {row.erreurs.join(" ") || "—"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function sheetCounts(
  label: string,
  sheet: {
    total: number;
    aCreer: number;
    dejaPresentes: number;
    bloques: number;
  },
) {
  return (
    <p className="text-sm text-slate-600">
      {label} : {sheet.total} · {sheet.aCreer} à créer ·{" "}
      {sheet.dejaPresentes} déjà présents · {sheet.bloques} à corriger
    </p>
  );
}

export function OrganizationalStructureImportSection() {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] =
    useState<OrganizationalStructureImportPreview | null>(null);
  const [result, setResult] =
    useState<OrganizationalStructureImportResult | null>(null);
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
      setPreview(await previewOrganizationalStructureImport(file));
    } catch (cause) {
      setPreview(null);
      setError(errorMessage(cause, "Impossible d'analyser le fichier Excel."));
    } finally {
      setBusy(false);
    }
  }

  async function handleApply(): Promise<void> {
    if (!file || !preview || previewHasBlocks(preview)) return;
    setBusy(true);
    setError(null);
    try {
      setResult(
        await applyOrganizationalStructureImport(file, preview.sha256),
      );
    } catch (cause) {
      setError(
        errorMessage(cause, "L'import des directions et services a échoué."),
      );
    } finally {
      setBusy(false);
    }
  }

  const canCreate =
    preview !== null &&
    (preview.directions.aCreer > 0 || preview.services.aCreer > 0);

  return (
    <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-start gap-3">
        <FileSpreadsheet className="mt-1 text-emerald-700" size={22} />
        <div>
          <h2 className="font-semibold text-slate-900">
            Import des directions et services
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Un fichier .xlsx avec deux onglets : « Directions » (Code Direction,
            Nom Direction) et « Services » (Code Service, Nom Service, Code
            Direction). Le code de chaque service doit exister dans l’onglet
            Directions.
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
        <div className="space-y-4">
          <div className="space-y-1">
            {sheetCounts("Directions", preview.directions)}
            {sheetCounts("Services", preview.services)}
          </div>
          {previewHasBlocks(preview) && (
            <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
              L’import est bloqué tant que des lignes contiennent des erreurs.
              Corrigez le fichier puis relancez l’analyse.
            </p>
          )}
          <div className="space-y-2">
            <h3 className="font-medium text-slate-800">Directions</h3>
            <DirectionRows rows={preview.directions.lignes} />
          </div>
          <div className="space-y-2">
            <h3 className="font-medium text-slate-800">Services</h3>
            {preview.services.lignes.length > 0 ? (
              <ServiceRows rows={preview.services.lignes} />
            ) : (
              <p className="text-sm text-slate-500">
                Aucun service à importer.
              </p>
            )}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-slate-500">
              Empreinte SHA-256 :{" "}
              <span className="font-mono">{preview.sha256}</span>
            </p>
            <button
              type="button"
              onClick={() => void handleApply()}
              disabled={
                busy ||
                result !== null ||
                previewHasBlocks(preview) ||
                !canCreate
              }
              className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busy && <RefreshCw size={16} className="animate-spin" />}
              Confirmer l’import
            </button>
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
            Import terminé : {result.directionsCreees} direction(s) et{" "}
            {result.servicesCrees} service(s) créé(s). Les éléments existants
            n’ont pas été modifiés.
          </span>
        </div>
      )}
    </section>
  );
}

function previewHasBlocks(
  preview: OrganizationalStructureImportPreview,
): boolean {
  return preview.directions.bloques > 0 || preview.services.bloques > 0;
}
