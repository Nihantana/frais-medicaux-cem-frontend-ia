import {
	Copy,
	Camera,
	Download,
	MessageSquare,
	Plus,
	RefreshCw,
	Search,
	Trash2,
} from "lucide-react";
import { useCallback, useMemo, useState, type FormEvent } from "react";
import {
	BeneficiaryEditForm,
	BeneficiaryObservationForm,
	FamilyMemberCreateForm,
} from "../features/beneficiaries/components/BeneficiaryForm";
import { BeneficiaryCardForm } from "../features/beneficiaries/components/BeneficiaryCardForm";
import { Badge } from "../components/ui/Badge";
import { DataTable, type Column } from "../components/ui/DataTable";
import { ErrorBlock, LoadingBlock } from "../components/ui/Feedback";
import { ImageThumb } from "../components/ui/ImageThumb";
import { Modal } from "../components/ui/Modal";
import { PageHeader } from "../components/ui/PageHeader";
import { ToastViewport } from "../components/ui/Toast";
import { useAsyncLoader } from "../hooks/useAsyncLoader";
import { listAgents, updateAgentInformation } from "../features/agents/services/agents";
import {
	getBeneficiaryByIdp,
	listAllBeneficiaries,
	listBeneficiariesByMatricule,
	updateBeneficiaryObservation,
} from "../features/beneficiaries/services/beneficiaries";
import {
	createFamilyMember,
	listFamilyMembers,
	resolveFamilyMember,
	updateFamilyMemberCard,
	updateFamilyMemberInformation,
} from "../features/beneficiaries/services/family";
import { requestDeletion } from "../features/deletions/services/deletions";
import type {
	AgentItem,
	Beneficiary,
	CreateFamilyMemberInput,
	FamilyKind,
	UpdateFamilyMemberInput,
} from "../types/api";
import { errorMessage, explainKnownBackendDefect } from "../utils/errors";
import { notify } from "../utils/notify";
import { useAuth } from "../features/auth";
import {
	formatDate,
	calculateAge,
	labelCodeFamille,
	labelSexe,
	orDash,
} from "../utils/format";
import { exportToExcel } from "../utils/exportExcel";

type BeneficiaryRow = Beneficiary & { id: string };

type SearchMode = "matricule" | "idp" | "nom";
type FamilyFilter = "all" | Beneficiary["codeFamille"];
type SexFilter = "all" | Beneficiary["sexe"];
type AgentStatusFilter = "all" | Beneficiary["agentType"];
type BeneficiarySort =
	| "name-asc"
	| "name-desc"
	| "idp-asc"
	| "matricule-asc"
	| "matricule-desc"
	| "birth-date-asc";

type BeneficiaryCache = {
	agents: AgentItem[];
	beneficiaries: Beneficiary[];
	failedMatricules: string[];
	cachedAt: number;
};

const BENEFICIARY_CACHE_TTL_MS = 60_000;
const beneficiaryCacheByUser = new Map<number, BeneficiaryCache>();

function getCachedBeneficiaries(userId: number | null): BeneficiaryCache | null {
	if (userId === null) return null;
	const cached = beneficiaryCacheByUser.get(userId);
	if (!cached) return null;
	if (Date.now() - cached.cachedAt >= BENEFICIARY_CACHE_TTL_MS) {
		beneficiaryCacheByUser.delete(userId);
		return null;
	}
	return cached;
}

const beneficiarySortCollator = new Intl.Collator("fr", {
	numeric: true,
	sensitivity: "base",
});

const FAMILLE_TONES: Record<string, "blue" | "green" | "amber"> = {
	AGENT: "blue",
	CONJOINT: "green",
	ENFANT: "amber",
};

function normaliserRecherche(value: string): string {
	return value
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "")
		.toLocaleLowerCase()
		.trim();
}

function correspondAuNom(beneficiary: Beneficiary, query: string): boolean {
	const terms = normaliserRecherche(query).split(/\s+/).filter(Boolean);
	const fullName = normaliserRecherche(
		`${beneficiary.nom} ${beneficiary.prenom}`,
	);
	return terms.every((term) => fullName.includes(term));
}

function sortBeneficiaries(
	rows: BeneficiaryRow[],
	sortBy: BeneficiarySort,
): BeneficiaryRow[] {
	return [...rows].sort((left, right) => {
		const byName = beneficiarySortCollator.compare(left.nom, right.nom);
		const byFirstName = beneficiarySortCollator.compare(
			left.prenom,
			right.prenom,
		);
		const byIdp = beneficiarySortCollator.compare(left.idp, right.idp);
		const byMatricule = beneficiarySortCollator.compare(
			left.matricule,
			right.matricule,
		);

		switch (sortBy) {
			case "name-desc":
				return -byName || -byFirstName || byIdp;
			case "idp-asc":
				return byIdp || byName || byFirstName;
			case "matricule-asc":
				return byMatricule || byName || byFirstName || byIdp;
			case "matricule-desc":
				return -byMatricule || byName || byFirstName || byIdp;
			case "birth-date-asc":
				return (
					(left.dateNaissance ?? "").localeCompare(
						right.dateNaissance ?? "",
					) ||
					byName ||
					byFirstName ||
					byIdp
				);
			default:
				return byName || byFirstName || byIdp;
		}
	});
}

export default function BeneficiairePage() {
	const { hasPermission, user } = useAuth();
	const cacheKey = user?.id ?? null;
	const cachedAtMount = getCachedBeneficiaries(cacheKey);
	const canWriteBeneficiaries = hasPermission("beneficiaries.write");
	const canManageDeletions = hasPermission("deletions.manage");
	const [rows, setRows] = useState<BeneficiaryRow[]>(
		() =>
			cachedAtMount?.beneficiaries.map((item) => ({
				...item,
				id: item.idp,
			})) ?? [],
	);
	const [agents, setAgents] = useState<AgentItem[]>(
		() => cachedAtMount?.agents ?? [],
	);
	const [loading, setLoading] = useState(cachedAtMount === null);
	const [error, setError] = useState<string | null>(null);
	const [failedMatricules, setFailedMatricules] = useState<string[]>(
		() => cachedAtMount?.failedMatricules ?? [],
	);
	const [progress, setProgress] = useState<{
		loaded: number;
		total: number;
	} | null>(null);
	const [searchMode, setSearchMode] = useState<SearchMode>("matricule");
	const [searchDraft, setSearchDraft] = useState("");
	const [appliedSearch, setAppliedSearch] = useState("");
	const [familyFilter, setFamilyFilter] = useState<FamilyFilter>("all");
	const [sexFilter, setSexFilter] = useState<SexFilter>("all");
	const [agentStatusFilter, setAgentStatusFilter] =
		useState<AgentStatusFilter>("all");
	const [sortBy, setSortBy] = useState<BeneficiarySort>("name-asc");

	const [createOpen, setCreateOpen] = useState(false);
	const [editTarget, setEditTarget] = useState<BeneficiaryRow | null>(null);
	const [cardTarget, setCardTarget] = useState<BeneficiaryRow | null>(null);
	const [observationTarget, setObservationTarget] =
		useState<BeneficiaryRow | null>(null);
	const [submitting, setSubmitting] = useState(false);

	/**
	 * Loads the beneficiaries of the current view.
	 * Network results are applied only after awaiting them and checking
	 * `isStale()`, so a slow aggregation cannot overwrite a newer search.
	 */
	const fetchBeneficiaries = useCallback(
		async (isStale: () => boolean) => {
			try {
				if (appliedSearch && searchMode !== "nom") {
					if (
						searchMode === "matricule" &&
						!/^\d+$/.test(appliedSearch)
					) {
						setRows([]);
						setFailedMatricules([]);
						setError("Le matricule agent doit être numérique.");
						return;
					}
					if (searchMode === "idp") {
						const found = await getBeneficiaryByIdp(appliedSearch);
						if (isStale()) return;
						setRows([{ ...found, id: found.idp }]);
					} else {
						const found = await listBeneficiariesByMatricule(appliedSearch);
						if (isStale()) return;
						setRows(found.map((item) => ({ ...item, id: item.idp })));
					}
					setFailedMatricules([]);
					setError(null);
					return;
				}

				let cached = getCachedBeneficiaries(cacheKey);
				if (!cached) {
					// No "list all beneficiaries" route exists: aggregate from agents.
					const agentList = await listAgents();
					if (isStale()) return;
					setProgress({ loaded: 0, total: agentList.length });
					const result = await listAllBeneficiaries(
						agentList.map((agent) => agent.matricule),
						{
							onProgress: (loaded, total) => {
								if (!isStale()) setProgress({ loaded, total });
							},
						},
					);
					if (isStale()) return;
					cached = {
						agents: agentList,
						...result,
						cachedAt: Date.now(),
					};
					if (cacheKey !== null) {
						beneficiaryCacheByUser.set(cacheKey, cached);
					}
				}
				setAgents(cached.agents);
				setFailedMatricules(cached.failedMatricules);
				const filteredBeneficiaries = appliedSearch
					? cached.beneficiaries.filter((item) =>
							correspondAuNom(item, appliedSearch),
						)
					: cached.beneficiaries;
				setRows(filteredBeneficiaries.map((item) => ({ ...item, id: item.idp })));
				setError(null);
			} catch (caught) {
				if (isStale()) return;
				setRows([]);
				setError(
					errorMessage(caught, "Impossible de charger les bénéficiaires."),
				);
			} finally {
				if (!isStale()) {
					setProgress(null);
					setLoading(false);
				}
			}
		},
		[appliedSearch, cacheKey, searchMode],
	);

	const reloadBeneficiaries = useCallback(async () => {
		if (cacheKey !== null) beneficiaryCacheByUser.delete(cacheKey);
		setLoading(true);
		setError(null);
		await fetchBeneficiaries(() => false);
	}, [cacheKey, fetchBeneficiaries]);

	/** Manual refresh: re-displays the spinner before loading again. */
	const refresh = useCallback(async () => {
		await reloadBeneficiaries();
	}, [reloadBeneficiaries]);

	useAsyncLoader(fetchBeneficiaries);

	async function handleCreate(
		kind: FamilyKind,
		input: CreateFamilyMemberInput,
		image: File,
	): Promise<void> {
		setSubmitting(true);
		try {
			await createFamilyMember(kind, input, image);
			notify("Bénéficiaire créé avec succès.");
			setCreateOpen(false);
			await reloadBeneficiaries();
		} catch (caught) {
			notify(
				explainKnownBackendDefect(
					caught,
					kind === "enfant" ? "enfant" : "generic",
				) ?? errorMessage(caught, "Création impossible."),
				"error",
			);
		} finally {
			setSubmitting(false);
		}
	}

	async function handleEdit(input: UpdateFamilyMemberInput): Promise<void> {
		if (!editTarget) return;
		setSubmitting(true);
		try {
			if (editTarget.codeFamille === "AGENT") {
				await updateAgentInformation(editTarget.matricule, input);
			} else {
				// `/agent-families/<kind>/:id` needs the person id, which is
				// only exposed by the family listing of the agent.
				const members = await listFamilyMembers(editTarget.matricule);
				const member = resolveFamilyMember(members, editTarget);
				if (!member) {
					throw new Error(
						"Identifiant de la personne introuvable : le membre n'apparaît pas dans la famille de l'agent.",
					);
				}
				await updateFamilyMemberInformation(
					editTarget.codeFamille === "CONJOINT" ? "conjoint" : "enfant",
					member.id,
					input,
				);
			}
			notify("Bénéficiaire mis à jour.");
			setEditTarget(null);
			await reloadBeneficiaries();
		} catch (caught) {
			notify(errorMessage(caught, "Mise à jour impossible."), "error");
		} finally {
			setSubmitting(false);
		}
	}

	async function handleCardUpload(image: File): Promise<void> {
		const target = cardTarget;
		if (!target || target.codeFamille === "AGENT") return;
		setSubmitting(true);
		try {
			const members = await listFamilyMembers(target.matricule);
			const member = resolveFamilyMember(members, target);
			if (!member) {
				throw new Error("Identifiant du membre de la famille introuvable.");
			}
			const kind: FamilyKind =
				target.codeFamille === "CONJOINT" ? "conjoint" : "enfant";
			await updateFamilyMemberCard(kind, member.id, image);
			notify(
				target.carteSocialePath
					? "Carte sociale mise à jour."
					: "Carte sociale ajoutée.",
			);
			setCardTarget(null);
			await reloadBeneficiaries();
		} catch (caught) {
			notify(
				errorMessage(caught, "Enregistrement de la carte sociale impossible."),
				"error",
			);
		} finally {
			setSubmitting(false);
		}
	}

	async function handleObservation(observation: string | null): Promise<void> {
		if (!observationTarget) return;
		setSubmitting(true);
		try {
			await updateBeneficiaryObservation(observationTarget.idp, observation);
			notify("Observation enregistrée.");
			setObservationTarget(null);
			await reloadBeneficiaries();
		} catch (caught) {
			notify(errorMessage(caught, "Enregistrement impossible."), "error");
		} finally {
			setSubmitting(false);
		}
	}

	async function handleFamilyDeletionRequest(row: BeneficiaryRow): Promise<void> {
		if (row.codeFamille === "AGENT") return;
		try {
			const familyMembers = await listFamilyMembers(row.matricule);
			const member = resolveFamilyMember(familyMembers, row);
			if (!member) {
				throw new Error("Identifiant du membre de la famille introuvable.");
			}
			const resource = row.codeFamille === "CONJOINT" ? "spouse" : "child";
			await requestDeletion(resource, member.id);
			notify("Demande de suppression envoyée.");
			await reloadBeneficiaries();
		} catch (caught) {
			notify(errorMessage(caught, "Demande de suppression impossible."), "error");
		}
	}

	async function handleCopyIdp(idp: string): Promise<void> {
		try {
			await navigator.clipboard.writeText(idp);
			notify("Identifiant copié.");
		} catch {
			notify("Impossible de copier l'identifiant.", "error");
		}
	}

	const filteredRows = useMemo(
		() =>
			rows.filter(
				(row) =>
					(familyFilter === "all" || row.codeFamille === familyFilter) &&
					(sexFilter === "all" || row.sexe === sexFilter) &&
					(agentStatusFilter === "all" ||
						row.agentType === agentStatusFilter),
			),
		[rows, familyFilter, sexFilter, agentStatusFilter],
	);
	const sortedRows = useMemo(
		() => sortBeneficiaries(filteredRows, sortBy),
		[filteredRows, sortBy],
	);

	const columns: Column<BeneficiaryRow>[] = [
		{
			key: "idp",
			label: "Identifiant bénéficiaire",
			render: (row) => (
				<span className="inline-flex items-center gap-1.5">
					<span className="font-mono text-xs font-bold">{row.idp}</span>
					<button
						type="button"
						className="btn-ghost p-1"
						title="Copier l'identifiant"
						aria-label={`Copier l'identifiant de ${row.nom} ${row.prenom}`}
						onClick={() => void handleCopyIdp(row.idp)}
					>
						<Copy size={14} />
					</button>
				</span>
			),
		},
		{
			key: "nom",
			label: "NOM et PRENOM BENEFICIAIRE",
			render: (row) => `${row.nom} ${row.prenom}`,
		},
		{
			key: "codeFamille",
			label: "Lien familial",
			render: (row) => (
				<Badge tone={FAMILLE_TONES[row.codeFamille] ?? "slate"}>
					{labelCodeFamille(row.codeFamille)}
				</Badge>
			),
		},
		{
			key: "dateNaissance",
			label: "Né(e) le",
			render: (row) => formatDate(row.dateNaissance),
		},
		{ key: "sexe", label: "Sexe", render: (row) => labelSexe(row.sexe) },
		{
			key: "observationIDP",
			label: "Observation bénéficiaire",
			className: "max-w-[280px] whitespace-normal",
			render: (row) => (
				<span className="text-xs text-slate-600">
					{orDash(row.observationIDP)}
				</span>
			),
		},
		{
			key: "age",
			label: "Age",
			render: (row) => orDash(calculateAge(row.dateNaissance)),
		},
		{
			key: "matricule",
			label: "Matricule agent",
			render: (row) => (
				<span className="font-mono text-xs">{row.matricule}</span>
			),
		},
		{
			key: "carte",
			label: "Carte",
			render: (row) => (
				<span className="inline-flex items-center gap-2">
					<ImageThumb
						path={row.carteSocialePath ?? row.carteProfessionnellePath}
						name={`${row.nom} ${row.prenom}`}
						agentMatricule={
							row.codeFamille === "AGENT" ? row.matricule : undefined
						}
						familyMember={row.codeFamille === "AGENT" ? undefined : row}
						size={40}
					/>
					{canWriteBeneficiaries && row.codeFamille !== "AGENT" && (
						<button
							type="button"
							className="btn-ghost text-blue-700"
							title={
								row.carteSocialePath
									? "Modifier la carte sociale"
									: "Ajouter une carte sociale"
							}
							aria-label={
								row.carteSocialePath
									? `Modifier la carte sociale de ${row.nom} ${row.prenom}`
									: `Ajouter une carte sociale à ${row.nom} ${row.prenom}`
							}
							onClick={() => setCardTarget(row)}
						>
							<Camera size={15} />
						</button>
					)}
				</span>
			),
		},
	];

	const exportBeneficiaries = () => {
		exportToExcel("beneficiaires", sortedRows, [
			{ label: "Identifiant bénéficiaire", value: (row) => row.idp },
			{ label: "Nom et prénom", value: (row) => `${row.nom} ${row.prenom}` },
			{ label: "Nom", value: (row) => row.nom },
			{ label: "Prénom", value: (row) => row.prenom },
			{ label: "Lien familial", value: (row) => labelCodeFamille(row.codeFamille) },
			{ label: "Date de naissance", value: (row) => formatDate(row.dateNaissance) },
			{ label: "Âge", value: (row) => orDash(calculateAge(row.dateNaissance)) },
			{ label: "Sexe", value: (row) => labelSexe(row.sexe) },
			{ label: "Matricule agent", value: (row) => row.matricule },
			{ label: "Statut agent", value: (row) => row.agentType === "AGENT_ACTIF" ? "Actif" : "Retraité" },
			{ label: "Observation", value: (row) => orDash(row.observationIDP) },
		]);
	};

	return (
		<>
			<ToastViewport />
			<PageHeader
				title="Gestion des Bénéficiaires"
				description="Consultez et mettez à jour les informations des bénéficiaires rattachés aux agents."
				actions={
					<>
						<button className="btn-secondary" onClick={exportBeneficiaries} disabled={sortedRows.length === 0}>
							<Download size={16} /> Exporter Excel
						</button>
						<button className="btn-secondary" onClick={() => void refresh()}>
							<RefreshCw size={16} /> Actualiser
						</button>
						{canWriteBeneficiaries && (
							<button
								className="btn-primary"
								onClick={() => setCreateOpen(true)}
								disabled={agents.length === 0}
								title={
									agents.length === 0
										? "Chargez d'abord la liste des agents"
										: undefined
								}
							>
								<Plus size={16} /> Nouveau bénéficiaire
							</button>
						)}
					</>
				}
			/>

			<div className="panel mb-4 space-y-3 p-4">
				<form
					className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_auto]"
					onSubmit={(event: FormEvent) => {
						event.preventDefault();
						const next = searchDraft.trim();
						if (next === appliedSearch) return;
						setLoading(true);
						setAppliedSearch(next);
					}}
				>
					<div className="grid gap-3 sm:grid-cols-[180px_minmax(0,1fr)]">
						<select
							className="field"
							value={searchMode}
							onChange={(event) => {
								const next = event.target.value as SearchMode;
								if (next === searchMode) return;
								setLoading(true);
								setSearchMode(next);
							}}
						>
							<option value="matricule">Par matricule agent</option>
							<option value="nom">Par nom</option>
							<option value="idp">Par identifiant bénéficiaire</option>
						</select>
						<input
							className="field"
							value={searchDraft}
							inputMode={searchMode === "matricule" ? "numeric" : "text"}
							placeholder={
								searchMode === "idp"
									? "Ex. 012AGT001"
									: searchMode === "nom"
										? "Ex. RAKOTO Noro"
										: "Ex. 1234"
							}
							onChange={(event) => setSearchDraft(event.target.value)}
						/>
					</div>
					<div className="flex gap-2">
						<button className="btn-secondary" type="submit">
							<Search size={16} /> Rechercher
						</button>
						{appliedSearch && (
							<button
								type="button"
								className="btn-secondary"
								onClick={() => {
									setSearchDraft("");
									setLoading(true);
									setAppliedSearch("");
								}}
							>
								Effacer
							</button>
						)}
					</div>
				</form>
				<div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
					<div>
						<label className="label">Lien familial</label>
						<select
							className="field"
							value={familyFilter}
							onChange={(event) =>
								setFamilyFilter(event.target.value as FamilyFilter)
							}
						>
							<option value="all">Tous les bénéficiaires</option>
							<option value="AGENT">{labelCodeFamille("AGENT")}</option>
							<option value="CONJOINT">{labelCodeFamille("CONJOINT")}</option>
							<option value="ENFANT">{labelCodeFamille("ENFANT")}</option>
						</select>
					</div>
					<div>
						<label className="label">Sexe</label>
						<select
							className="field"
							value={sexFilter}
							onChange={(event) => setSexFilter(event.target.value as SexFilter)}
						>
							<option value="all">Tous</option>
							<option value="FEMININ">{labelSexe("FEMININ")}</option>
							<option value="MASCULIN">{labelSexe("MASCULIN")}</option>
						</select>
					</div>
					<div>
						<label className="label">Statut de l’agent</label>
						<select
							className="field"
							value={agentStatusFilter}
							onChange={(event) =>
								setAgentStatusFilter(
									event.target.value as AgentStatusFilter,
								)
							}
						>
							<option value="all">Actifs et retraités</option>
							<option value="AGENT_ACTIF">Agents actifs</option>
							<option value="AGENT_RETRAITE">Agents retraités</option>
						</select>
					</div>
					<div>
						<label className="label">Trier par</label>
						<select
							className="field"
							value={sortBy}
							onChange={(event) =>
								setSortBy(event.target.value as BeneficiarySort)
							}
						>
							<option value="name-asc">Nom, prénom (A → Z)</option>
							<option value="name-desc">Nom, prénom (Z → A)</option>
							<option value="idp-asc">Identifiant bénéficiaire</option>
							<option value="matricule-asc">Matricule agent (croissant)</option>
							<option value="matricule-desc">
								Matricule agent (décroissant)
							</option>
							<option value="birth-date-asc">
								Date de naissance (plus âgé d’abord)
							</option>
						</select>
					</div>
				</div>
				<p className="text-xs text-slate-400">
					{appliedSearch
						? `Recherche ${
								searchMode === "idp"
									? "par identifiant bénéficiaire"
									: searchMode === "nom"
										? "par nom / prénom"
										: "par matricule agent"
							} : ${appliedSearch}`
						: `${rows.length} bénéficiaire(s) chargé(s) à partir de ${agents.length} agent(s).`}
					{" — "}
					{sortedRows.length} résultat(s) après filtres.
				</p>
				{failedMatricules.length > 0 && (
					<p
						className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800"
						role="status"
					>
						Chargement partiel : {failedMatricules.length} agent(s) n’ont pas
						pu être interrogés. Les résultats peuvent être incomplets.
						Actualisez pour réessayer.
					</p>
				)}
			</div>

			<div className="mt-4 space-y-4">
				{loading && (
					<LoadingBlock
						label={
							progress
								? `Récupération des bénéficiaires : ${progress.loaded}/${progress.total} agent(s) traité(s)…`
								: "Préparation de la récupération des bénéficiaires…"
						}
					/>
				)}
				{error && <ErrorBlock message={error} onRetry={() => void refresh()} />}

				{!loading && !error && (
					<DataTable
						key={`${searchMode}-${appliedSearch}-${familyFilter}-${sexFilter}-${agentStatusFilter}-${sortBy}`}
						rows={sortedRows}
						columns={columns}
						empty={
							rows.length > 0
								? "Aucun bénéficiaire pour ces filtres."
								: "Aucun bénéficiaire pour cette recherche."
						}
						onEdit={canWriteBeneficiaries ? (row) => setEditTarget(row) : undefined}
						rowActions={canWriteBeneficiaries || canManageDeletions ? (row) => (
							<>
								{canWriteBeneficiaries && (
									<button
										className="btn-ghost"
										title="Modifier l'observation"
										aria-label={`Modifier l'observation de ${row.nom} ${row.prenom}`}
										onClick={() => setObservationTarget(row)}
									>
										<MessageSquare size={15} />
									</button>
								)}
								{canManageDeletions && row.codeFamille !== "AGENT" && (
									<button
										className="btn-ghost text-red-600"
										title="Demander la suppression"
										aria-label={`Demander la suppression de ${row.nom} ${row.prenom}`}
										onClick={() => void handleFamilyDeletionRequest(row)}
									>
										<Trash2 size={15} />
									</button>
								)}
							</>
						) : undefined}
					/>
				)}
			</div>

			<Modal
				open={createOpen}
				title="Nouveau bénéficiaire"
				description="Un bénéficiaire est créé en tant que conjoint ou enfant d'un agent."
				onClose={() => setCreateOpen(false)}
			>
				<FamilyMemberCreateForm
					agents={agents}
					submitting={submitting}
					onSubmit={handleCreate}
					onCancel={() => setCreateOpen(false)}
				/>
			</Modal>

			<Modal
				open={Boolean(editTarget)}
				title={`Modifier ${editTarget?.nom ?? ""} ${editTarget?.prenom ?? ""}`}
				description="État civil du bénéficiaire. Seuls les champs modifiés sont envoyés."
				onClose={() => setEditTarget(null)}
			>
				{editTarget && (
					<BeneficiaryEditForm
						key={editTarget.idp}
						beneficiary={editTarget}
						submitting={submitting}
						onSubmit={handleEdit}
						onCancel={() => setEditTarget(null)}
					/>
				)}
			</Modal>

			<Modal
				open={Boolean(cardTarget)}
				title={
					cardTarget?.carteSocialePath
						? "Modifier la carte sociale"
						: "Ajouter une carte sociale"
				}
				description={
					cardTarget
						? `${cardTarget.nom} ${cardTarget.prenom} · ${cardTarget.idp}`
						: undefined
				}
				onClose={() => {
					if (!submitting) setCardTarget(null);
				}}
				width="max-w-xl"
			>
				{cardTarget && (
					<BeneficiaryCardForm
						beneficiary={cardTarget}
						submitting={submitting}
						onSubmit={handleCardUpload}
						onCancel={() => setCardTarget(null)}
					/>
				)}
			</Modal>

			<Modal
				open={Boolean(observationTarget)}
				title="Observation du bénéficiaire"
				description={
					observationTarget
						? `${observationTarget.nom} ${observationTarget.prenom} — ${observationTarget.idp}`
						: ""
				}
				onClose={() => setObservationTarget(null)}
				width="max-w-lg"
			>
				{observationTarget && (
					<BeneficiaryObservationForm
						beneficiary={observationTarget}
						submitting={submitting}
						onSubmit={handleObservation}
						onCancel={() => setObservationTarget(null)}
					/>
				)}
			</Modal>
		</>
	);
}
