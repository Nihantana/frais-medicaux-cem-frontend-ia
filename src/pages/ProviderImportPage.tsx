import { useState, type ChangeEvent } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  FileSpreadsheet,
  RefreshCw,
  Upload,
} from "lucide-react";
import { PageHeader } from "../components/ui/PageHeader";
import { BeneficiaryImportSection } from "../features/referentials/components/BeneficiaryImportSection";
import { AgentCategoryImportSection } from "../features/referentials/components/AgentCategoryImportSection";
import { AgentImportSection } from "../features/referentials/components/AgentImportSection";
import { OrganizationalStructureImportSection } from "../features/referentials/components/OrganizationalStructureImportSection";
import { ActeImportSection } from "../features/referentials/components/ActeImportSection";
import {
  applyProviderImport,
  previewProviderImport,
  type ProviderImportPreview,
  type ProviderImportResult,
} from "../services/provider-import-api";
import { errorMessage } from "../utils/errors";

const STATUS_LABELS = {
  A_IMPORTER: "À importer",
  DEJA_PRESENT: "Déjà présent",
  BLOQUE: "À corriger",
} as const;

export default function ProviderImportPage() {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<ProviderImportPreview | null>(null);
  const [result, setResult] = useState<ProviderImportResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function selectFile(event: ChangeEvent<HTMLInputElement>): void {
    const selected = event.target.files?.[0] ?? null;
    setFile(selected);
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
      setPreview(await previewProviderImport(file));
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
      setResult(await applyProviderImport(file, preview.sha256));
    } catch (cause) {
      setError(errorMessage(cause, "L'import des prestataires a échoué."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Imports Excel"
        description="Prévisualisez les fichiers, puis confirmez l’import des agents, bénéficiaires, prestataires et référentiels."
      />

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-start gap-3">
          <FileSpreadsheet className="mt-1 text-emerald-700" size={22} />
          <div className="space-y-2">
            <h2 className="font-semibold text-slate-900">Fichier source</h2>
            <p className="text-sm text-slate-600">
              Seuls les fichiers .xlsx sont acceptés (10 Mo maximum). Le fichier
              est analysé en mémoire et n’est pas conservé sur le serveur.
            </p>
            <ul className="list-disc space-y-1 pl-5 text-sm text-slate-600">
              <li>
                L’adresse, les prestations, le statut et les dates doivent être
                renseignés. NIF et NSTAT sont facultatifs.
              </li>
              <li>
                Formats de date acceptés : dates Excel, AAAA-MM-JJ et
                JJ/MM/AAAA.
              </li>
              <li>
                Si NIF et NSTAT sont tous deux absents, le système ne pourra pas
                dédoublonner automatiquement cette ligne lors d’un nouvel
                import.
              </li>
              <li>
                Les conventions sont facultatives et pourront être ajoutées
                ultérieurement depuis la fiche prestataire.
              </li>
              <li>
                L’import ne modifie ni ne supprime les prestataires déjà
                enregistrés.
              </li>
              <li>
                Les trois onglets sont importés : les valeurs de la colonne A
                des onglets « Localité » et « Catégorie » sont ajoutées si
                nécessaire ; la colonne « Exemples » est ignorée.
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-3">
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
            Analyser le fichier
          </button>
        </div>
        {file && (
          <p className="mt-2 text-xs text-slate-500">
            Fichier sélectionné : {file.name}
          </p>
        )}
      </section>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
        >
          <div className="flex items-start gap-2">
            <AlertTriangle size={18} className="mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        </div>
      )}

      {result && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900"
        >
          <div className="flex items-start gap-2">
            <CheckCircle2 size={18} className="mt-0.5 shrink-0" />
            <span>
              Import terminé : {result.crees} prestataire(s) créé(s),{" "}
              {result.dejaPresents} déjà présent(s), {result.localitesCreees}{" "}
              localité(s) et {result.categoriesCreees} catégorie(s) créée(s).
              Les données existantes n’ont pas été modifiées.
            </span>
          </div>
        </div>
      )}

      {preview && (
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="font-semibold text-slate-900">
                Résultat de l’analyse
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                {preview.nomFichier} · aucune donnée n’a encore été écrite.
              </p>
            </div>
            <div className="flex flex-wrap gap-2 text-xs font-semibold">
              <span className="rounded-full bg-emerald-50 px-3 py-1.5 text-emerald-800">
                {preview.resume.aImporter} à importer
              </span>
              <span className="rounded-full bg-slate-100 px-3 py-1.5 text-slate-700">
                {preview.resume.dejaPresents} déjà présents
              </span>
              <span className="rounded-full bg-red-50 px-3 py-1.5 text-red-800">
                {preview.resume.bloques} à corriger
              </span>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {(
              [
                ["Localités", preview.referentiels.localites],
                ["Catégories (colonne A)", preview.referentiels.categories],
              ] as const
            ).map(([label, summary]) => (
              <div
                key={label}
                className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm"
              >
                <h3 className="font-semibold text-slate-800">{label}</h3>
                <p className="mt-1 text-slate-600">
                  {summary.total} dans le fichier · {summary.aCreer} à créer ·{" "}
                  {summary.dejaPresentes} déjà présentes
                </p>
              </div>
            ))}
          </div>

          {preview.resume.bloques > 0 && (
            <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
              L’import est bloqué tant qu’une ligne contient une erreur.
              Corrigez le fichier Excel puis relancez l’analyse.
            </p>
          )}

          <div className="max-w-full max-h-[55vh] overflow-x-auto overflow-y-auto rounded-lg border border-slate-200">
            <table className="min-w-[1600px] w-full border-collapse text-left text-sm">
              <thead className="sticky top-0 bg-slate-100 text-xs uppercase text-slate-600">
                <tr>
                  <th className="px-3 py-2">Ligne</th>
                  <th className="px-3 py-2">Localité</th>
                  <th className="px-3 py-2">Prestataire</th>
                  <th className="px-3 py-2">Adresse</th>
                  <th className="px-3 py-2">Catégorie</th>
                  <th className="px-3 py-2">Acte / Prestation</th>
                  <th className="px-3 py-2">Statut (Public/Privé)</th>
                  <th className="px-3 py-2">NIF</th>
                  <th className="px-3 py-2">NSTAT</th>
                  <th className="px-3 py-2">Date début convention</th>
                  <th className="px-3 py-2">Date fin convention</th>
                  <th className="px-3 py-2">Résultat</th>
                  <th className="px-3 py-2">Erreurs</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {preview.lignes.map((row) => (
                  <tr
                    key={row.ligneExcel}
                    className={
                      row.statut === "BLOQUE" ? "bg-red-50/60" : "bg-white"
                    }
                  >
                    <td className="px-3 py-2 tabular-nums">{row.ligneExcel}</td>
                    <td className="px-3 py-2">{row.localite || "—"}</td>
                    <td className="px-3 py-2 font-medium text-slate-900">
                      {row.nom || "—"}
                    </td>
                    <td
                      className="max-w-[220px] truncate px-3 py-2"
                      title={row.adresse}
                    >
                      {row.adresse || "—"}
                    </td>
                    <td className="px-3 py-2">{row.categorie || "—"}</td>
                    <td className="max-w-[240px] whitespace-normal px-3 py-2">
                      {row.actePrestation || "—"}
                    </td>
                    <td className="px-3 py-2">
                      {row.statutPrestataire || "—"}
                    </td>
                    <td className="px-3 py-2 font-mono text-xs">
                      {row.nif || "—"}
                    </td>
                    <td className="px-3 py-2 font-mono text-xs">
                      {row.nstat || "—"}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2">
                      {row.dateDebutConvention || "—"}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2">
                      {row.dateFinConvention || "—"}
                    </td>
                    <td className="px-3 py-2 font-semibold">
                      {STATUS_LABELS[row.statut]}
                    </td>
                    <td className="max-w-[360px] whitespace-normal px-3 py-2 text-xs text-red-800">
                      {row.erreurs.length > 0 ? row.erreurs.join(" ") : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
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
                preview.resume.bloques > 0 ||
                (preview.resume.aImporter === 0 &&
                  preview.referentiels.localites.aCreer === 0 &&
                  preview.referentiels.categories.aCreer === 0)
              }
              className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busy && <RefreshCw size={16} className="animate-spin" />}
              Confirmer l’import
            </button>
          </div>
        </section>
      )}

      <AgentImportSection />
      <BeneficiaryImportSection />
      <AgentCategoryImportSection />
      <OrganizationalStructureImportSection />
      <ActeImportSection />
    </div>
  );
}
