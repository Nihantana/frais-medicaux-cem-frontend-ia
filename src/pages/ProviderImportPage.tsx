import { useRef, useState, type ChangeEvent } from "react";
import {
  ArrowDown,
  AlertTriangle,
  Building2,
  CheckCircle2,
  ClipboardList,
  FileSpreadsheet,
  FolderOpen,
  Network,
  RefreshCw,
  Stethoscope,
  Tags,
  Upload,
  UserRound,
  Users,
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

const IMPORT_GROUPS = [
  {
    title: "Agents et bénéficiaires",
    description:
      "Importer les personnes et leurs informations de rattachement.",
    items: [
      {
        id: "import-agents",
        title: "Agents",
        detail: "Agents, rattachements et bénéficiaires titulaires",
        icon: Users,
      },
      {
        id: "import-beneficiaires",
        title: "Bénéficiaires",
        detail: "Titulaires, conjoints et enfants depuis la Base IDP",
        icon: UserRound,
      },
    ],
  },
  {
    title: "Référentiels",
    description:
      "Préparer les données utilisées dans les fiches et traitements.",
    items: [
      {
        id: "import-prestataires",
        title: "Prestataires",
        detail: "Établissements, localités, catégories et conventions",
        icon: Building2,
      },
      {
        id: "import-structures",
        title: "Directions et services",
        detail: "Structures organisationnelles et rattachements",
        icon: Network,
      },
      {
        id: "import-categories-agents",
        title: "Catégories agents",
        detail: "Codes de catégories utilisés dans les dossiers agents",
        icon: Tags,
      },
      {
        id: "import-actes",
        title: "Actes et prestations",
        detail: "Catalogue médical, régimes et plafonds",
        icon: Stethoscope,
      },
    ],
  },
] as const;

export default function ProviderImportPage() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<ProviderImportPreview | null>(null);
  const [result, setResult] = useState<ProviderImportResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function selectFile(event: ChangeEvent<HTMLInputElement>): void {
    const selected = event.target.files?.[0] ?? null;
    event.target.value = "";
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
    <div className="mx-auto max-w-[1440px] space-y-8 pb-10">
      <PageHeader
        title="Imports de données"
        description="Importez les données de l’application à partir de classeurs Excel. Chaque import commence par une prévisualisation avant confirmation."
      />

      <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <div className="bg-gradient-to-br from-slate-950 via-slate-900 to-red-950 px-6 py-7 text-white sm:px-8">
          <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
            <div className="max-w-2xl">
              <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-semibold tracking-wide text-red-100">
                <FileSpreadsheet size={14} />
                CENTRE D’IMPORTS
              </span>
              <h2 className="mt-4 text-2xl font-bold tracking-tight sm:text-3xl">
                Quel type de données souhaitez-vous importer ?
              </h2>
              <p className="mt-2 max-w-xl text-sm leading-6 text-slate-300">
                Choisissez un parcours ci-dessous. Les fichiers sont analysés
                avant toute écriture et les erreurs sont signalées dans
                l’aperçu.
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2 text-sm text-slate-200">
              <span className="flex size-8 items-center justify-center rounded-full bg-white text-sm font-bold text-slate-900">
                1
              </span>
              <span>Choisir</span>
              <span className="mx-1 h-px w-6 bg-white/30" />
              <span className="flex size-8 items-center justify-center rounded-full bg-white/15 text-sm font-bold">
                2
              </span>
              <span>Analyser</span>
              <span className="mx-1 h-px w-6 bg-white/30" />
              <span className="flex size-8 items-center justify-center rounded-full bg-white/15 text-sm font-bold">
                3
              </span>
              <span>Confirmer</span>
            </div>
          </div>
        </div>

        <div className="space-y-7 p-5 sm:p-8">
          {IMPORT_GROUPS.map((group) => (
            <div key={group.title}>
              <div className="mb-3">
                <h3 className="font-semibold text-slate-900">{group.title}</h3>
                <p className="mt-0.5 text-sm text-slate-500">
                  {group.description}
                </p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {group.items.map(({ id, title, detail, icon: Icon }) => (
                  <a
                    key={id}
                    href={`#${id}`}
                    className="group flex min-h-24 items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 transition hover:-translate-y-0.5 hover:border-red-200 hover:bg-red-50/40 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-700 focus-visible:ring-offset-2"
                  >
                    <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700 transition group-hover:bg-red-100 group-hover:text-red-800">
                      <Icon size={21} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold text-slate-900">
                        {title}
                      </span>
                      <span className="mt-1 block text-xs leading-5 text-slate-500">
                        {detail}
                      </span>
                    </span>
                    <ArrowDown
                      size={16}
                      className="shrink-0 -rotate-90 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-red-700"
                    />
                  </a>
                ))}
              </div>
            </div>
          ))}
          <div className="flex items-start gap-3 rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
            <ClipboardList
              size={18}
              className="mt-0.5 shrink-0 text-slate-500"
            />
            <p>
              <span className="font-semibold text-slate-800">
                Parcours sécurisé :
              </span>{" "}
              un aperçu vous permet de contrôler les lignes et les éventuelles
              erreurs avant de confirmer l’import.
            </p>
          </div>
        </div>
      </section>

      <div className="space-y-3 scroll-mt-6" id="import-prestataires">
        <div className="flex items-start gap-3 border-b border-slate-200 pb-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-800">
            <Building2 size={20} />
          </span>
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Import des prestataires
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Établissements, catégories, localités et informations de
              convention.
            </p>
          </div>
        </div>
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
            <div className="max-w-2xl">
              <h3 className="font-semibold text-slate-900">Classeur source</h3>
              <p className="mt-1 text-sm leading-6 text-slate-600">
                Sélectionnez un fichier Excel .xlsx de 10 Mo maximum. Il est
                analysé en mémoire et n’est pas conservé sur le serveur.
              </p>
            </div>
            <details className="group w-full rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm lg:max-w-xl">
              <summary className="cursor-pointer list-none font-semibold text-slate-800 marker:hidden">
                <span className="flex items-center justify-between gap-3">
                  Règles et format du fichier
                  <ArrowDown
                    size={16}
                    className="shrink-0 text-slate-500 transition group-open:rotate-180"
                  />
                </span>
              </summary>
              <ul className="mt-3 list-disc space-y-2 border-t border-slate-200 pt-3 pl-5 text-slate-600">
                <li>
                  L’onglet « Liste » doit inclure les entêtes requis. Les
                  échéances de renouvellement et de résiliation ainsi que « Obs
                  » doivent être présentes, mais leurs cellules peuvent rester
                  vides.
                </li>
                <li>
                  L’adresse, les prestations, le statut et les dates de
                  convention sont obligatoires. NIF et NSTAT sont facultatifs.
                </li>
                <li>
                  Formats de date acceptés : dates Excel, AAAA-MM-JJ et
                  JJ/MM/AAAA.
                </li>
                <li>
                  Le classeur doit aussi contenir les onglets « Localité » et «
                  Catégorie ». Les valeurs en colonne A sont ajoutées si
                  nécessaire; la colonne « Exemples » est ignorée.
                </li>
                <li>
                  Sans NIF ni NSTAT, le système ne pourra pas dédoublonner
                  automatiquement le prestataire lors d’un nouvel import.
                </li>
                <li>
                  Les conventions en fichier joint sont facultatives. Les
                  prestataires existants ne sont ni modifiés ni supprimés.
                </li>
              </ul>
            </details>
          </div>

          <div className="mt-5 flex flex-col gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:items-center">
            <label className="flex min-h-12 flex-1 cursor-pointer items-center gap-3 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-3 transition hover:border-red-300 hover:bg-red-50/40 focus-within:ring-2 focus-within:ring-red-700 focus-within:ring-offset-2">
              <FolderOpen size={20} className="shrink-0 text-slate-500" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-slate-800">
                  {file ? file.name : "Choisir un classeur Excel"}
                </span>
                <span className="block text-xs text-slate-500">
                  {file
                    ? `${(file.size / (1024 * 1024)).toFixed(2)} Mo`
                    : ".xlsx · 10 Mo maximum"}
                </span>
              </span>
              <span className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700">
                Parcourir
              </span>
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                onChange={selectFile}
                className="sr-only"
              />
            </label>
            <button
              type="button"
              onClick={() => void handlePreview()}
              disabled={!file || busy}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-red-700 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-red-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-700 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500 disabled:shadow-none"
            >
              {busy ? (
                <RefreshCw size={16} className="animate-spin" />
              ) : (
                <Upload size={16} />
              )}
              {busy ? "Analyse en cours…" : "Analyser le fichier"}
            </button>
          </div>
          {file && (
            <button
              type="button"
              onClick={() => {
                if (fileInputRef.current) fileInputRef.current.value = "";
                setFile(null);
                setPreview(null);
                setResult(null);
                setError(null);
              }}
              className="mt-2 text-xs font-medium text-slate-500 underline decoration-slate-300 underline-offset-2 hover:text-red-700"
            >
              Retirer le fichier sélectionné
            </button>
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
                      <td className="px-3 py-2 tabular-nums">
                        {row.ligneExcel}
                      </td>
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
      </div>

      <section className="space-y-4 scroll-mt-6" id="import-agents">
        <div className="flex items-start gap-3 border-b border-slate-200 pb-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-800">
            <Users size={20} />
          </span>
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Agents et bénéficiaires
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Importez les agents avant les bénéficiaires pour garantir leurs
              rattachements.
            </p>
          </div>
        </div>
        <div className="space-y-4">
          <AgentImportSection />
          <div id="import-beneficiaires" className="scroll-mt-6">
            <BeneficiaryImportSection />
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex items-start gap-3 border-b border-slate-200 pb-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-800">
            <FolderOpen size={20} />
          </span>
          <div>
            <h2 className="text-lg font-bold text-slate-900">Référentiels</h2>
            <p className="mt-1 text-sm text-slate-500">
              Les référentiels sont importés séparément et n’écrasent pas les
              éléments existants.
            </p>
          </div>
        </div>
        <div className="space-y-4">
          <div id="import-structures" className="scroll-mt-6">
            <OrganizationalStructureImportSection />
          </div>
          <div id="import-categories-agents" className="scroll-mt-6">
            <AgentCategoryImportSection />
          </div>
          <div id="import-actes" className="scroll-mt-6">
            <ActeImportSection />
          </div>
        </div>
      </section>
    </div>
  );
}
