import { useState, type ChangeEvent } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  FileSpreadsheet,
  RefreshCw,
  Upload,
} from "lucide-react";
import {
  applyBeneficiaryImport,
  previewBeneficiaryImport,
  type BeneficiaryImportPreview,
  type BeneficiaryImportResult,
} from "../../../services/beneficiary-import-api";
import { errorMessage } from "../../../utils/errors";

const STATUS_LABELS = {
  A_IMPORTER: "À importer",
  DEJA_PRESENT: "Déjà présent",
  BLOQUE: "À corriger",
} as const;

const PHOTO_LABELS = {
  TROUVEE: "Trouvée",
  ABSENTE: "Absente (facultative)",
  NOM_ABSENT: "Nom non renseigné",
  AMBIGUE: "Ambiguë",
} as const;

function displayDate(value: string): string {
  const date = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return date ? `${date[3]}/${date[2]}/${date[1]}` : value;
}

export function BeneficiaryImportSection() {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<BeneficiaryImportPreview | null>(null);
  const [result, setResult] = useState<BeneficiaryImportResult | null>(null);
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
      setPreview(await previewBeneficiaryImport(file));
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
      setResult(await applyBeneficiaryImport(file, preview.sha256));
    } catch (cause) {
      setError(errorMessage(cause, "L'import des bénéficiaires a échoué."));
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
            Import des bénéficiaires
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Classeur .xlsx contenant l’onglet « Base IDP » (les autres onglets
            sont ignorés). Colonnes requises : IDP, Nom Bénéficiaire, Prénom
            Bénéficiaire, Code_Fam, Né(e) le, Sexe et IM.
            Code_Fam accepte Agent, Conjoint ou Enfant. Les lignes Agent déjà
            importées ne sont pas recréées. L’IDP du fichier est conservé; les
            lignes conjoint/enfant sont rattachées à l’agent par IM. La date de
            naissance, le prénom et les photos peuvent être absents. « Nom sur
            la photo » correspond au nom du fichier, sans renommage; l’extension .jpg ou
            .jpeg peut être présente ou non dans la cellule. Déposez les images
            dans les dossiers serveur configurés pour les cartes professionnelles
            ou sociales; une photo absente n’empêche pas l’import.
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
              {preview.resume.total} ligne(s) · {preview.resume.aImporter} à
              importer · {preview.resume.dejaPresents} déjà présent(s) ·{" "}
              {preview.resume.bloques} à corriger ·{" "}
              {preview.resume.photosTrouvees} photo(s) trouvée(s) ·{" "}
              {preview.resume.observationsAAssocier} observation(s) à mettre à jour
            </p>
            <button
              type="button"
              onClick={() => void handleApply()}
              disabled={
                busy ||
                result !== null ||
                preview.resume.bloques > 0 ||
                (preview.resume.aImporter === 0 &&
                  preview.resume.photosAAssocier === 0 &&
                  preview.resume.observationsAAssocier === 0)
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
            <table className="min-w-[1700px] w-full border-collapse text-left text-sm">
              <thead className="sticky top-0 bg-slate-100 text-xs uppercase text-slate-600">
                <tr>
                  <th className="px-3 py-2">Ligne</th>
                  <th className="px-3 py-2">IDP</th>
                  <th className="px-3 py-2">Code famille</th>
                  <th className="px-3 py-2">IM</th>
                  <th className="px-3 py-2">Nom bénéficiaire</th>
                  <th className="px-3 py-2">Prénom</th>
                  <th className="px-3 py-2">Nom agent titulaire</th>
                  <th className="px-3 py-2">Naissance</th>
                  <th className="px-3 py-2">Sexe</th>
                  <th className="px-3 py-2">Observation IDP</th>
                  <th className="px-3 py-2">Photo</th>
                  <th className="px-3 py-2">Résultat</th>
                  <th className="px-3 py-2">Erreurs</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {preview.lignes.map((row) => (
                  <tr
                    key={`${row.ligneExcel}-${row.idp || "invalid"}`}
                    className={
                      row.statut === "BLOQUE" ? "bg-red-50/60" : "bg-white"
                    }
                  >
                    <td className="px-3 py-2 tabular-nums">{row.ligneExcel}</td>
                    <td className="px-3 py-2 font-mono">{row.idp || "—"}</td>
                    <td className="px-3 py-2">{row.codeFamille || "—"}</td>
                    <td className="px-3 py-2 font-mono">
                      {row.matricule ?? "—"}
                    </td>
                    <td className="px-3 py-2">{row.nom || "—"}</td>
                    <td className="px-3 py-2">{row.prenom || "—"}</td>
                    <td className="px-3 py-2">{row.nomAgent || "—"}</td>
                    <td className="whitespace-nowrap px-3 py-2">
                      {displayDate(row.dateNaissance) || "—"}
                    </td>
                    <td className="px-3 py-2">{row.sexe || "—"}</td>
                    <td className="px-3 py-2">{row.observation || "—"}</td>
                    <td className="px-3 py-2">{PHOTO_LABELS[row.photo]}</td>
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
            Import terminé : {result.crees} bénéficiaire(s) créé(s),{" "}
            {result.dejaPresents} déjà présent(s) et{" "}
            {result.photosAssociees} photo(s) associée(s),{" "}
            {result.observationsMisesAJour} observation(s) mise(s) à jour.
          </span>
        </div>
      )}
    </section>
  );
}
