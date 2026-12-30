import { Download, IdCard, Plus, RefreshCw, Search } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { AgentForm } from "../features/agents/components/AgentForm";
import { ConfirmDialog } from "../components/ui/ConfirmDialog";
import { DataTable, type Column } from "../components/ui/DataTable";
import { ErrorBlock, LoadingBlock } from "../components/ui/Feedback";
import { FileField } from "../components/ui/form";
import { ImageThumb } from "../components/ui/ImageThumb";
import { Modal } from "../components/ui/Modal";
import { PageHeader } from "../components/ui/PageHeader";
import { ToastViewport } from "../components/ui/Toast";
import { useReferentials } from "../features/referentials/hooks/useReferentials";
import { useAsyncLoader } from "../hooks/useAsyncLoader";
import {
	createAgent,
	getAgentCard,
	listAgents,
	listAgentsFiltered,
	searchAgentsByName,
	requestAgentDeletion,
	updateAgentCard,
	updateAgentInformation,
} from "../features/agents/services/agents";
import type {
	AgentItem,
	AgentStructureFilter,
	CreateAgentInput,
	UpdateAgentInput,
} from "../types/api";
import { errorMessage } from "../utils/errors";
import { validateImageFile } from "../utils/image";
import { notify } from "../utils/notify";
import { useAuth } from "../features/auth";
import { formatDate, labelSexe, labelStatutPEC, orDash } from "../utils/format";
import { exportToExcel } from "../utils/exportExcel";

/** The table needs a stable key: the matricule plays that role for agents. */
type AgentRow = AgentItem & { id: string };

type FilterMode = "all" | "active" | "retired" | "agence" | "direction";
type AgentSort =
	| "name-asc"
	| "name-desc"
	| "first-name-asc"
	| "matricule-asc"
	| "matricule-desc"
	| "entry-date-desc";

const agentSortCollator = new Intl.Collator("fr", {
	numeric: true,
	sensitivity: "base",
});

function compareAgentText(left: string, right: string): number {
	return agentSortCollator.compare(left, right);
}

function sortAgents(rows: AgentRow[], sortBy: AgentSort): AgentRow[] {
	return [...rows].sort((left, right) => {
		const byLastName = compareAgentText(left.nom, right.nom);
		const byFirstName = compareAgentText(left.prenom, right.prenom);
		const byMatricule = compareAgentText(left.matricule, right.matricule);

		switch (sortBy) {
			case "name-desc":
				return -byLastName || -byFirstName || byMatricule;
			case "first-name-asc":
				return byFirstName || byLastName || byMatricule;
			case "matricule-asc":
				return byMatricule || byLastName || byFirstName;
			case "matricule-desc":
				return -byMatricule || byLastName || byFirstName;
			case "entry-date-desc":
				return (
					(right.dateEntree ?? "").localeCompare(left.dateEntree ?? "") ||
					byLastName ||
					byFirstName ||
					byMatricule
				);
			default:
				return byLastName || byFirstName || byMatricule;
		}
	});
}

function nextMatriculeSuggestion(agentList: AgentItem[]): string | null {
	const matricules = agentList
		.map((agent) => String(agent.matricule).trim())
		.filter((matricule) => /^[0-9]+$/.test(matricule))
		.map(Number)
		.filter(Number.isSafeInteger);
	const next = (matricules.length ? Math.max(...matricules) : 0) + 1;
	return Number.isSafeInteger(next) ? String(next) : null;
}

export default function AgentPage() {
	const { hasPermission } = useAuth();
	const canWriteAgents = hasPermission("agents.write");
	const canManageDeletions = hasPermission("deletions.manage");
	const referentials = useReferentials();

	const [agents, setAgents] = useState<AgentRow[]>([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);

	const [mode, setMode] = useState<FilterMode>("all");
	const [codeAgence, setCodeAgence] = useState("");
	const [codeDirection, setCodeDirection] = useState("");
	const [codeService, setCodeService] = useState("");
	const [sortBy, setSortBy] = useState<AgentSort>("name-asc");

	const [searchDraft, setSearchDraft] = useState("");
	const [appliedSearch, setAppliedSearch] = useState("");

	const [createOpen, setCreateOpen] = useState(false);
	const [suggestedMatricule, setSuggestedMatricule] = useState<string | null>(
		null,
	);
	const [matriculeSuggestionLoading, setMatriculeSuggestionLoading] =
		useState(false);
	const suggestionRequestId = useRef(0);
	const [editTarget, setEditTarget] = useState<AgentRow | null>(null);
	const [cardTarget, setCardTarget] = useState<AgentRow | null>(null);
	const [cardPreviewTarget, setCardPreviewTarget] = useState<AgentRow | null>(
		null,
	);
	const [cardPreview, setCardPreview] = useState<{
		matricule: string;
		url?: string;
		error?: boolean;
	} | null>(null);
	const cardPreviewMatchesTarget =
		cardPreviewTarget !== null &&
		cardPreview?.matricule === String(cardPreviewTarget.matricule);
	const cardPreviewError = Boolean(
		cardPreviewMatchesTarget && cardPreview?.error,
	);
	const cardPreviewUrl = cardPreviewMatchesTarget
		? (cardPreview?.url ?? null)
		: null;

	useEffect(() => {
		if (!cardPreviewTarget) return;

		let cancelled = false;
		let objectUrl: string | null = null;
		const matricule = String(cardPreviewTarget.matricule);
		void getAgentCard(matricule)
			.then((blob) => {
				if (!blob.type.startsWith("image/")) {
					throw new Error("Le serveur n'a pas renvoyé une image valide.");
				}
				objectUrl = URL.createObjectURL(blob);
				if (!cancelled) setCardPreview({ matricule, url: objectUrl });
			})
			.catch(() => {
				if (!cancelled) setCardPreview({ matricule, error: true });
			});
		return () => {
			cancelled = true;
			if (objectUrl) URL.revokeObjectURL(objectUrl);
		};
	}, [cardPreviewTarget]);
	const [cardFile, setCardFile] = useState<File | null>(null);
	const [cardError, setCardError] = useState<string | null>(null);
	const [deleteTarget, setDeleteTarget] = useState<AgentRow | null>(null);
	const [submitting, setSubmitting] = useState(false);

	/**
	 * Reads the agent list according to the active filter or search.
	 * No state is written before the first `await`, which keeps the effect
	 * below free of synchronous renders. Every write is guarded by `isStale()`,
	 * so changing the filter twice in a row cannot let the first response
	 * overwrite the second one.
	 */
	const fetchAgents = useCallback(
		async (isStale: () => boolean) => {
			try {
				let rows: AgentItem[];

				if (appliedSearch) {
					rows = await searchAgentsByName(appliedSearch);
				} else if (
					(mode === "agence" && !codeAgence) ||
					(mode === "direction" && !codeDirection)
				) {
					rows = [];
				} else if (mode === "active") {
					rows = (await listAgents()).filter(
						(agent) => agent.backOfficeFrontOffice !== "RETRAITE",
					);
				} else {
					const filter: AgentStructureFilter = {};
					if (mode === "retired") filter.backOfficeFrontOffice = "RETRAITE";
					else if (mode === "agence" && codeAgence)
						filter.codeAgence = codeAgence;
					else if (mode === "direction" && codeDirection) {
						filter.codeDirection = codeDirection;
						if (codeService) filter.codeService = codeService;
					}
					rows =
						Object.keys(filter).length > 0
							? await listAgentsFiltered(filter)
							: await listAgents();
				}

				if (isStale()) return;
				setAgents(rows.map((agent) => ({ ...agent, id: agent.matricule })));
				setError(null);
			} catch (caught) {
				if (isStale()) return;
				setAgents([]);
				setError(errorMessage(caught, "Impossible de charger les agents."));
			} finally {
				if (!isStale()) setLoading(false);
			}
		},
		[appliedSearch, mode, codeAgence, codeDirection, codeService],
	);

	/** Manual refresh: re-displays the spinner before loading again. */
	const refresh = useCallback(async () => {
		setLoading(true);
		setError(null);
		await fetchAgents(() => false);
	}, [fetchAgents]);

	async function openCreateForm(): Promise<void> {
		const requestId = ++suggestionRequestId.current;
		setSuggestedMatricule(null);
		setMatriculeSuggestionLoading(true);
		setCreateOpen(true);
		try {
			const allAgents = await listAgents();
			if (requestId !== suggestionRequestId.current) return;
			setSuggestedMatricule(nextMatriculeSuggestion(allAgents));
		} catch (caught) {
			if (requestId === suggestionRequestId.current) {
				notify(
					errorMessage(caught, "Suggestion du matricule indisponible."),
					"error",
				);
			}
		} finally {
			if (requestId === suggestionRequestId.current) {
				setMatriculeSuggestionLoading(false);
			}
		}
	}

	function closeCreateForm(): void {
		suggestionRequestId.current += 1;
		setCreateOpen(false);
		setMatriculeSuggestionLoading(false);
	}

	useAsyncLoader(fetchAgents);

	const summary = useMemo(() => {
		const retraites = agents.filter(
			(agent) => agent.backOfficeFrontOffice === "RETRAITE",
		).length;
		return {
			total: agents.length,
			retraites,
			actifs: agents.length - retraites,
		};
	}, [agents]);
	const sortedAgents = useMemo(() => sortAgents(agents, sortBy), [agents, sortBy]);

	const agenceOptions = referentials.agences.map((agence) => ({
		value: agence.codeAgence,
		label: `${agence.nomAgence} (${agence.codeAgence})`,
	}));
	const directionOptions = referentials.directions.map((direction) => ({
		value: direction.codeDirection,
		label: direction.nom,
	}));
	const serviceOptions = referentials.services
		.filter(
			(service) => !codeDirection || service.codeDirection === codeDirection,
		)
		.map((service) => ({
			value: service.codeService,
			label: `${service.nom} (${service.codeService})`,
		}));
	const serviceByCode = new Map(
		referentials.services.map((service) => [service.codeService, service]),
	);
	const directionByCode = new Map(
		referentials.directions.map((direction) => [
			direction.codeDirection,
			direction,
		]),
	);
	const agenceByCode = new Map(
		referentials.agences.map((agence) => [agence.codeAgence, agence]),
	);

	const columns: Column<AgentRow>[] = [
		{
			key: "matricule",
			label: "Matricule",
			render: (row) => (
				<span className="font-mono text-xs font-bold">
					{String(row.matricule).padStart(3, "0")}
				</span>
			),
		},
		{
			key: "nomComplet",
			label: "NOM et PRENOM AGENT",
			render: (row) => `${row.nom} ${row.prenom}`,
		},
		{ key: "nom", label: "Nom Agent" },
		{ key: "prenom", label: "Prénom Agent" },
		{
			key: "fonction",
			label: "Fonction",
			render: (row) => orDash(row.fonction),
		},
		{
			key: "statutPEC",
			label: "Statut de prise en charge",
			render: (row) => labelStatutPEC(row.statutPEC),
		},
		{
			key: "sexe",
			label: "Sexe",
			render: (row) => labelSexe(row.sexe),
		},
		{
			key: "categorieID",
			label: "Catégorie",
			render: (row) => orDash(row.categorieID),
		},
		{
			key: "backOfficeFrontOffice",
			label: "Affectation",
			render: (row) => row.backOfficeFrontOffice,
		},
		{
			key: "codeDirection",
			label: "Code direction",
			render: (row) => {
				if (row.backOfficeFrontOffice === "AGENCE") return "AGENCE";
				if (row.backOfficeFrontOffice === "RETRAITE") return "RET";
				return row.structureID ?? "—";
			},
		},
		{
			key: "direction",
			label: "Direction",
			render: (row) => {
				if (row.backOfficeFrontOffice === "RETRAITE") return "Retraité";
				if (row.backOfficeFrontOffice === "AGENCE") return "Agence";
				const codeDirection = serviceByCode.get(
					row.codeService ?? "",
				)?.codeDirection;
				return (
					directionByCode.get(row.structureID ?? codeDirection ?? "")?.nom ??
					"—"
				);
			},
		},
		{
			key: "codeService",
			label: "Code du service ou de l’agence",
			render: (row) => {
				if (row.statutPEC === "DIRECTEUR") return "Directeur";
				if (row.backOfficeFrontOffice === "RETRAITE") return "Retraité";
				return row.backOfficeFrontOffice === "DIRECTION"
					? orDash(row.codeService)
					: orDash(row.structureID);
			},
		},
		{
			key: "serviceAgence",
			label: "Service ou agence",
			render: (row) => {
				if (row.backOfficeFrontOffice === "RETRAITE") return "Retraité";
				if (row.statutPEC === "DIRECTEUR") return "-";
				if (row.backOfficeFrontOffice === "DIRECTION") {
					return serviceByCode.get(row.codeService ?? "")?.nom ?? "—";
				}
				const codeAgence = row.structureID;
				if (!codeAgence) return "—";
				const nomAgence = agenceByCode.get(codeAgence)?.nomAgence;
				return nomAgence ? `${codeAgence} ${nomAgence}` : codeAgence;
			},
		},
		{
			key: "dateNaissance",
			label: "Date de naissance",
			render: (row) => formatDate(row.dateNaissance),
		},
		{
			key: "dateEntree",
			label: "Date d’entrée",
			render: (row) => formatDate(row.dateEntree),
		},
		{
			key: "observationMatricule",
			label: "Observation agent",
			render: (row) => orDash(row.observationMatricule),
		},
		{
			key: "carte",
			label: "Carte",
			render: (row) => {
				const card = (
					<ImageThumb
						path={row.carteProfessionnellePath}
						name={`${row.nom} ${row.prenom}`}
						agentMatricule={row.matricule}
						size={40}
					/>
				);
				return row.carteProfessionnellePath ? (
					<button
						type="button"
						className="rounded-lg p-0 transition hover:ring-2 hover:ring-red-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600"
						aria-label={`Afficher la carte professionnelle de ${row.nom} ${row.prenom}`}
						aria-haspopup="dialog"
						onClick={() => {
							setCardPreview(null);
							setCardPreviewTarget(row);
						}}
					>
						{card}
					</button>
				) : (
					card
				);
			},
		},
		{ key: "parQui", label: "Créé par", render: () => "—" },
	];

	const exportAgents = () => {
		exportToExcel("agents", sortedAgents, [
			{ label: "Matricule", value: (row) => row.matricule },
			{ label: "Nom et prénom", value: (row) => `${row.nom} ${row.prenom}` },
			{ label: "Nom", value: (row) => row.nom },
			{ label: "Prénom", value: (row) => row.prenom },
			{ label: "Email", value: (row) => orDash(row.email) },
			{ label: "Fonction", value: (row) => orDash(row.fonction) },
			{ label: "Statut de prise en charge", value: (row) => labelStatutPEC(row.statutPEC) },
			{ label: "Sexe", value: (row) => labelSexe(row.sexe) },
			{ label: "Catégorie", value: (row) => orDash(row.categorieID) },
			{ label: "Affectation", value: (row) => row.backOfficeFrontOffice },
			{ label: "Structure", value: (row) => orDash(row.structureID) },
			{ label: "Service", value: (row) => orDash(row.codeService) },
			{ label: "Date de naissance", value: (row) => formatDate(row.dateNaissance) },
			{ label: "Date d'entrée", value: (row) => formatDate(row.dateEntree) },
			{ label: "Observation", value: (row) => orDash(row.observationMatricule) },
		]);
	};

	async function handleCreate(
		input: CreateAgentInput,
		image: File,
	): Promise<void> {
		setSubmitting(true);
		try {
			await createAgent(input, image);
			notify("Agent créé avec succès.");
			setCreateOpen(false);
			await fetchAgents(() => false);
		} catch (caught) {
			notify(errorMessage(caught, "Création impossible."), "error");
		} finally {
			setSubmitting(false);
		}
	}

	async function handleUpdate(
		matricule: string,
		input: UpdateAgentInput,
	): Promise<void> {
		setSubmitting(true);
		try {
			await updateAgentInformation(matricule, input);
			notify("Agent mis à jour.");
			setEditTarget(null);
			await fetchAgents(() => false);
		} catch (caught) {
			notify(errorMessage(caught, "Mise à jour impossible."), "error");
		} finally {
			setSubmitting(false);
		}
	}

	async function handleCardReplace(): Promise<void> {
		if (!cardTarget) return;
		if (!cardFile) {
			setCardError("Sélectionnez une image.");
			return;
		}
		const fileError = validateImageFile(cardFile);
		if (fileError) {
			setCardError(fileError);
			return;
		}
		setSubmitting(true);
		try {
			await updateAgentCard(cardTarget.matricule, cardFile);
			notify("Carte professionnelle remplacée.");
			setCardTarget(null);
			setCardFile(null);
			setCardError(null);
			await fetchAgents(() => false);
		} catch (caught) {
			notify(errorMessage(caught, "Remplacement impossible."), "error");
		} finally {
			setSubmitting(false);
		}
	}

	async function handleDelete(): Promise<void> {
		if (!deleteTarget) return;
		setSubmitting(true);
		try {
			await requestAgentDeletion(deleteTarget.matricule);
			notify("Demande de suppression envoyée.");
			setDeleteTarget(null);
			await fetchAgents(() => false);
		} catch (caught) {
			notify(
				errorMessage(caught, "Demande de suppression impossible."),
				"error",
			);
		} finally {
			setSubmitting(false);
		}
	}

	return (
		<>
			<ToastViewport />
			<PageHeader
				title="Gestion des Agents"
				description="Créez, consultez et modifiez les agents. Les suppressions sont soumises à validation ; la carte professionnelle est gérée séparément."
				 actions={
					<div className="flex w-full flex-col items-stretch gap-2 sm:w-auto sm:flex-row sm:items-center sm:justify-end">
						<button className="btn-secondary w-full whitespace-nowrap sm:w-auto" onClick={exportAgents} disabled={sortedAgents.length === 0}>
							<Download size={16} /> Exporter Excel
						</button>
						<button className="btn-secondary w-full whitespace-nowrap sm:w-auto" onClick={() => void refresh()}>
							<RefreshCw size={16} /> Actualiser
						</button>
						{canWriteAgents && (
							<button
								className="btn-primary w-full whitespace-nowrap sm:w-auto"
								onClick={() => void openCreateForm()}
							>
								<Plus size={16} /> Nouvel agent
							</button>
						)}
						</div>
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
						if (next) {
							setMode("all");
							setCodeAgence("");
							setCodeDirection("");
							setCodeService("");
						}
						setAppliedSearch(next);
					}}
				>
					<div>
						<input
							className="field"
							value={searchDraft}
							placeholder="Rechercher par nom, prénom ou matricule…"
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
						<label className="label">Filtre</label>
						<select
							className="field"
							value={mode}
							disabled={Boolean(appliedSearch)}
							onChange={(event) => {
								const next = event.target.value as FilterMode;
								if (next === mode) return;
								setLoading(true);
								setMode(next);
							}}
						>
							<option value="all">Tous les agents</option>
							<option value="active">Agents actifs</option>
							<option value="retired">Agents retraités</option>
							<option value="agence">Par agence</option>
							<option value="direction">Par direction / service</option>
						</select>
					</div>
					<div>
						<label className="label">Trier par</label>
						<select
							className="field"
							value={sortBy}
							onChange={(event) => setSortBy(event.target.value as AgentSort)}
						>
							<option value="name-asc">Nom, prénom (A → Z)</option>
							<option value="name-desc">Nom, prénom (Z → A)</option>
							<option value="first-name-asc">Prénom (A → Z)</option>
							<option value="matricule-asc">Matricule (croissant)</option>
							<option value="matricule-desc">Matricule (décroissant)</option>
							<option value="entry-date-desc">Date d’entrée (récente)</option>
						</select>
					</div>
					{mode === "agence" && (
						<div>
							<label className="label">Agence</label>
							<select
								className="field"
								value={codeAgence}
								disabled={Boolean(appliedSearch) || referentials.loading}
								onChange={(event) => {
									setLoading(true);
									setCodeAgence(event.target.value);
								}}
							>
								<option value="">-- Choisir une agence --</option>
								{agenceOptions.map((option) => (
									<option key={option.value} value={option.value}>
										{option.label}
									</option>
								))}
							</select>
						</div>
					)}
					{mode === "direction" && (
						<>
							<div>
								<label className="label">Direction</label>
								<select
									className="field"
									value={codeDirection}
									disabled={Boolean(appliedSearch) || referentials.loading}
									onChange={(event) => {
										setLoading(true);
										setCodeDirection(event.target.value);
										setCodeService("");
									}}
								>
									<option value="">-- Choisir une direction --</option>
									{directionOptions.map((option) => (
										<option key={option.value} value={option.value}>
											{option.label}
										</option>
									))}
								</select>
							</div>
							<div>
								<label className="label">Service (optionnel)</label>
								<select
									className="field"
									value={codeService}
									disabled={
										!codeDirection ||
										Boolean(appliedSearch) ||
										referentials.loading
									}
									onChange={(event) => {
										setLoading(true);
										setCodeService(event.target.value);
									}}
								>
									<option value="">-- Tous les services --</option>
									{serviceOptions.map((option) => (
										<option key={option.value} value={option.value}>
											{option.label}
										</option>
									))}
								</select>
							</div>
						</>
					)}
				</div>

				<p className="text-xs text-slate-400">
					{summary.total} agent(s) affiché(s) — {summary.actifs} actif(s),{" "}
					{summary.retraites} retraité(s).
				</p>
			</div>

			<div className="mt-4 space-y-4">
				{loading && <LoadingBlock label="Chargement des agents…" />}
				{error && <ErrorBlock message={error} onRetry={() => void refresh()} />}

				{!loading && !error && (
					<DataTable
						key={sortBy}
						rows={sortedAgents}
						columns={columns}
						empty={
							mode === "agence" && !codeAgence
								? "Choisissez une agence pour afficher les agents."
								: mode === "direction" && !codeDirection
									? "Choisissez une direction pour afficher les agents."
									: "Aucun agent pour ces critères."
						}
						onEdit={canWriteAgents ? (row) => setEditTarget(row) : undefined}
						onDelete={canManageDeletions ? (row) => setDeleteTarget(row) : undefined}
						rowActions={canWriteAgents ? (row) => (
							<button
								className="btn-ghost"
								title="Remplacer la carte professionnelle"
								onClick={() => {
									setCardTarget(row);
									setCardFile(null);
									setCardError(null);
								}}
							>
								<IdCard size={15} />
							</button>
						) : undefined}
					/>
				)}
			</div>

			<Modal
				open={createOpen}
				title="Nouvel agent"
				description="L'agent, sa personne et son bénéficiaire sont créés en une seule transaction."
				onClose={closeCreateForm}
			>
				<AgentForm
					mode="create"
					referentials={referentials}
					suggestedMatricule={suggestedMatricule}
					matriculeSuggestionLoading={matriculeSuggestionLoading}
					submitting={submitting}
					onCreate={handleCreate}
					onUpdate={handleUpdate}
					onCancel={closeCreateForm}
				/>
			</Modal>

			<Modal
				open={Boolean(editTarget)}
				title={`Modifier l'agent ${editTarget?.matricule ?? ""}`}
				description="Seuls les champs modifiés sont transmis. Un champ laissé vide n'est pas effacé."
				onClose={() => setEditTarget(null)}
			>
				{editTarget && (
					<AgentForm
						key={editTarget.matricule}
						mode="edit"
						agent={editTarget}
						referentials={referentials}
						submitting={submitting}
						onCreate={handleCreate}
						onUpdate={handleUpdate}
						onCancel={() => setEditTarget(null)}
					/>
				)}
			</Modal>

			<Modal
				open={Boolean(cardTarget)}
				title="Remplacer la carte professionnelle"
				description={
					cardTarget
						? `Agent ${cardTarget.matricule} — ${cardTarget.nom} ${cardTarget.prenom}`
						: ""
				}
				onClose={() => setCardTarget(null)}
				width="max-w-lg"
			>
				<div className="space-y-4">
					{cardError && <ErrorBlock message={cardError} />}
					<FileField
						label="Nouvelle carte"
						file={cardFile}
						onFile={setCardFile}
						required
					/>
					<div className="flex justify-end gap-2">
						<button
							className="btn-secondary"
							onClick={() => setCardTarget(null)}
							disabled={submitting}
						>
							Annuler
						</button>
						<button
							className="btn-primary"
							onClick={() => void handleCardReplace()}
							disabled={submitting}
						>
							{submitting ? "Envoi…" : "Remplacer"}
						</button>
					</div>
				</div>
			</Modal>

			<Modal
				open={Boolean(cardPreviewTarget)}
				title="Carte professionnelle"
				description={
					cardPreviewTarget
						? `${cardPreviewTarget.nom} ${cardPreviewTarget.prenom} · Matricule ${cardPreviewTarget.matricule}`
						: undefined
				}
				onClose={() => {
					setCardPreviewTarget(null);
					setCardPreview(null);
				}}
				width="max-w-5xl"
			>
				{cardPreviewTarget && (
					<div className="flex min-h-[40vh] items-center justify-center rounded-xl bg-slate-200 p-4 sm:p-6">
						{cardPreviewError ? (
							<ErrorBlock message="Impossible de charger la carte professionnelle." />
						) : (
							cardPreviewUrl ? <img
								src={cardPreviewUrl}
								alt={`Carte professionnelle de ${cardPreviewTarget.nom} ${cardPreviewTarget.prenom}`}
								className="block max-h-[72vh] max-w-full rounded-md bg-white object-contain shadow-xl ring-1 ring-slate-300"
								onError={() => {
									setCardPreview((current) =>
										current?.matricule ===
										String(cardPreviewTarget.matricule)
											? { ...current, error: true }
											: current,
									);
								}}
							/> : <span className="text-sm text-slate-500">Chargement de la carte…</span>
						)}
					</div>
				)}
			</Modal>

			<ConfirmDialog
				open={Boolean(deleteTarget)}
				title="Confirmer la demande de suppression"
				confirmLabel="Envoyer la demande"
				message={
					deleteTarget
						? `Envoyer une demande de suppression pour l'agent ${deleteTarget.nom} ${deleteTarget.prenom} (${deleteTarget.matricule}) ?`
						: ""
				}
				onCancel={() => setDeleteTarget(null)}
				onConfirm={() => void handleDelete()}
			/>
		</>
	);
}
