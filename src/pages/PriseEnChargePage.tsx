import { Check, Download, Eye, Plus, RefreshCw, Search, X } from "lucide-react";
import {
	useCallback,
	useEffect,
	useMemo,
	useRef,
	useState,
	type FormEvent,
} from "react";
import { AttestationForm } from "../features/pec/components/AttestationForm";
import { Badge } from "../components/ui/Badge";
import { DataTable, type Column } from "../components/ui/DataTable";
import { ErrorBlock, LoadingBlock } from "../components/ui/Feedback";
import { ImageThumb } from "../components/ui/ImageThumb";
import { Modal } from "../components/ui/Modal";
import { PageHeader } from "../components/ui/PageHeader";
import { ToastViewport } from "../components/ui/Toast";
import { useAsyncLoader } from "../hooks/useAsyncLoader";
import { listAgents } from "../features/agents/services/agents";
import {
	approveAttestation,
	createAttestation,
	downloadAttestation,
	getAttestationPreview,
	listAttestations,
	rejectAttestation,
} from "../features/pec/services/attestations";
import { getBeneficiaryByIdp } from "../features/beneficiaries/services/beneficiaries";
import { listProviders } from "../services/prestataire-api";
import {
	listDirections,
	listServices,
} from "../features/referentials/services/referentials";
import { listLieux } from "../services/lieu-api";
import type {
	AgentItem,
	Beneficiary,
	Direction,
	Lieu,
	Provider,
	Service,
} from "../types/api";
import type {
	Attestation,
	AttestationFormValues,
	AttestationStatut,
	AttestationTableRow,
} from "../types/attestation";
import { errorMessage } from "../utils/errors";
import {
	calculateAge,
	formatDate,
	labelCodeFamille,
	labelStatutPEC,
	orDash,
} from "../utils/format";
import { notify } from "../utils/notify";
import { useAuth } from "../features/auth";

function referenceFor(attestation: Attestation): string {
	const date = attestation.createdAt || attestation.datePEC;
	const year = date?.slice(0, 4);
	const id = String(attestation.id).padStart(3, "0");
	return year ? `${year} - ${id}` : id;
}

function downloadFilenameFor(attestation: Attestation): string {
	const safeIdp =
		Array.from(attestation.idpBeneficiaire, (character) =>
			/[<>:"/\\|?*]/.test(character) ||
			character.charCodeAt(0) < 32 ||
			character.charCodeAt(0) === 127
				? "_"
				: character,
		)
			.join("")
			.replace(/[. ]+$/g, "") || "_";
	return `ATTESTATION_PEC ${referenceFor(attestation).replace(/\s+-\s+/, "-")} ${safeIdp}.pdf`;
}

const ATTESTATION_STATUS_LABELS: Record<AttestationStatut, string> = {
	EN_ATTENTE: "En attente",
	VALIDEE: "Validée",
	REFUSEE: "Refusée",
};

export default function PriseEnChargePage() {
	const { hasPermission, user } = useAuth();
	const canWriteAttestations = hasPermission("attestations.write");
	const canValidateAttestations = hasPermission("attestations.validate");
	const [attestations, setAttestations] = useState<Attestation[]>([]);
	const [agents, setAgents] = useState<AgentItem[]>([]);
	const [providers, setProviders] = useState<Provider[]>([]);
	const [services, setServices] = useState<Service[]>([]);
	const [directions, setDirections] = useState<Direction[]>([]);
	const [lieux, setLieux] = useState<Lieu[]>([]);
	const [beneficiaryCache, setBeneficiaryCache] = useState<
		Map<string, Beneficiary>
	>(new Map());
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);
	const [query, setQuery] = useState("");
	const [statusFilter, setStatusFilter] =
		useState<AttestationStatut>("EN_ATTENTE");

	const [idpDraft, setIdpDraft] = useState("");
	const [searchedBeneficiary, setSearchedBeneficiary] =
		useState<Beneficiary | null>(null);
	const [searching, setSearching] = useState(false);
	const [searchError, setSearchError] = useState<string | null>(null);
	const [createOpen, setCreateOpen] = useState(false);
	const [submitting, setSubmitting] = useState(false);
	const [previewAttestation, setPreviewAttestation] =
		useState<Attestation | null>(null);
	const [previewUrl, setPreviewUrl] = useState<string | null>(null);
	const [previewLoading, setPreviewLoading] = useState(false);
	const [previewError, setPreviewError] = useState<string | null>(null);
	const [reviewTarget, setReviewTarget] = useState<{
		attestation: Attestation;
		action: "approve" | "reject";
	} | null>(null);
	const [reviewing, setReviewing] = useState(false);
	const previewRequestId = useRef(0);

	useEffect(() => {
		return () => {
			if (previewUrl) URL.revokeObjectURL(previewUrl);
		};
	}, [previewUrl]);

	const fetchPageData = useCallback(async (isStale: () => boolean) => {
		try {
			const [
				attestationList,
				agentList,
				providerList,
				serviceList,
				directionList,
				locationList,
			] = await Promise.all([
				listAttestations(),
				listAgents(),
				listProviders(),
				listServices(),
				listDirections(),
				listLieux(),
			]);
			if (isStale()) return;

			const idps = [
				...new Set(attestationList.map((item) => item.idpBeneficiaire)),
			];
			const beneficiaryResults = await Promise.all(
				idps.map(async (idp) => {
					try {
						return [idp, await getBeneficiaryByIdp(idp)] as const;
					} catch {
						return [idp, null] as const;
					}
				}),
			);
			if (isStale()) return;

			const nextBeneficiaries = new Map<string, Beneficiary>();
			for (const [idp, beneficiary] of beneficiaryResults) {
				if (beneficiary) nextBeneficiaries.set(idp, beneficiary);
			}
			setAttestations(attestationList);
			setAgents(agentList);
			setProviders(providerList);
			setServices(serviceList);
			setDirections(directionList);
			setLieux(locationList);
			setBeneficiaryCache(nextBeneficiaries);
			setError(null);
		} catch (caught) {
			if (isStale()) return;
			setError(
				errorMessage(
					caught,
					"Impossible de charger les prises en charge et leurs référentiels.",
				),
			);
		} finally {
			if (!isStale()) setLoading(false);
		}
	}, []);

	const refresh = useCallback(async () => {
		setLoading(true);
		setError(null);
		await fetchPageData(() => false);
	}, [fetchPageData]);

	useAsyncLoader(fetchPageData);

	const agentsByMatricule = useMemo(
		() => new Map(agents.map((agent) => [agent.matricule, agent])),
		[agents],
	);
	const providersById = useMemo(
		() => new Map(providers.map((provider) => [provider.id, provider])),
		[providers],
	);
	const servicesByCode = useMemo(
		() => new Map(services.map((service) => [service.codeService, service])),
		[services],
	);
	const directionsByCode = useMemo(
		() =>
			new Map(
				directions.map((direction) => [direction.codeDirection, direction]),
			),
		[directions],
	);
	const lieuxById = useMemo(
		() => new Map(lieux.map((lieu) => [lieu.id, lieu])),
		[lieux],
	);
	const searchedAgent = searchedBeneficiary
		? agentsByMatricule.get(searchedBeneficiary.matricule)
		: undefined;
	const searchedService = searchedAgent?.codeService
		? servicesByCode.get(searchedAgent.codeService)
		: undefined;
	const searchedDirection = searchedService
		? directionsByCode.get(searchedService.codeDirection)
		: undefined;

	const rows = useMemo<AttestationTableRow[]>(
		() =>
			attestations.map((attestation) => {
				const beneficiary = beneficiaryCache.get(attestation.idpBeneficiaire);
				const agent = beneficiary
					? agentsByMatricule.get(beneficiary.matricule)
					: undefined;
				const provider = providersById.get(attestation.prestataireID);
				const service = agent?.codeService
					? servicesByCode.get(agent.codeService)
					: undefined;
				return {
					...attestation,
					beneficiary,
					agent,
					provider,
					location: provider ? lieuxById.get(provider.lieuID) : undefined,
					service,
					direction: service
						? directionsByCode.get(service.codeDirection)
						: undefined,
				};
			}),
		[
			attestations,
			beneficiaryCache,
			agentsByMatricule,
			providersById,
			servicesByCode,
			directionsByCode,
			lieuxById,
		],
	);

	const visible = useMemo(() => {
		const needle = query.trim().toLowerCase();
		return rows.filter((row) => {
			if (row.statut !== statusFilter) return false;
			if (!needle) return true;
			return [
				referenceFor(row),
				row.idpBeneficiaire,
				row.beneficiary
					? `${row.beneficiary.nom} ${row.beneficiary.prenom}`
					: "",
				row.provider?.nom ?? "",
				row.naturePrestation,
				row.servicePrestataire ?? "",
				row.statut,
			]
				.join(" ")
				.toLowerCase()
				.includes(needle);
		});
	}, [rows, query, statusFilter]);

	async function handleIdpSearch(event: FormEvent): Promise<void> {
		event.preventDefault();
		const idp = idpDraft.trim();
		setSearchedBeneficiary(null);
		setSearchError(null);
		if (!idp) {
			setSearchError(
				"Saisissez l’identifiant du bénéficiaire pour lancer la recherche.",
			);
			return;
		}

		setSearching(true);
		try {
			setSearchedBeneficiary(await getBeneficiaryByIdp(idp));
		} catch (caught) {
			setSearchError(errorMessage(caught, "Bénéficiaire introuvable."));
		} finally {
			setSearching(false);
		}
	}

	async function handleCreate(values: AttestationFormValues): Promise<void> {
		setSubmitting(true);
		try {
			const payload = {
				idpBeneficiaire: values.idpBeneficiaire,
				providerID: values.providerID,
				naturePrestation: values.naturePrestation,
				datePEC: values.datePEC,
				...(values.servicePrestataire
					? { servicePrestataire: values.servicePrestataire }
					: {}),
			};
			await createAttestation(payload);
			setCreateOpen(false);
			notify("Attestation créée.");
			await refresh();
		} catch (caught) {
			notify(errorMessage(caught, "Création impossible."), "error");
		} finally {
			setSubmitting(false);
		}
	}

	async function handleReview(): Promise<void> {
		if (!reviewTarget) return;
		setReviewing(true);
		try {
			if (reviewTarget.action === "approve") {
				await approveAttestation(reviewTarget.attestation.id);
				notify("Attestation validée.");
			} else {
				await rejectAttestation(reviewTarget.attestation.id);
				notify("Attestation rejetée.");
			}
			setReviewTarget(null);
			await refresh();
		} catch (caught) {
			notify(
				errorMessage(caught, "La décision n'a pas pu être enregistrée."),
				"error",
			);
		} finally {
			setReviewing(false);
		}
	}

	async function handlePreview(attestation: Attestation): Promise<void> {
		const requestId = ++previewRequestId.current;
		setPreviewAttestation(attestation);
		setPreviewUrl(null);
		setPreviewError(null);
		setPreviewLoading(true);
		try {
			const image = await getAttestationPreview(attestation.id);
			if (requestId !== previewRequestId.current) return;
			if (!image.type.startsWith("image/")) {
				throw new Error(
					"Le serveur n'a pas renvoyé une image d'aperçu valide.",
				);
			}
			setPreviewUrl(URL.createObjectURL(image));
		} catch (caught) {
			if (requestId === previewRequestId.current) {
				setPreviewError(
					errorMessage(
						caught,
						"Impossible de charger l'aperçu de l'attestation.",
					),
				);
			}
		} finally {
			if (requestId === previewRequestId.current) setPreviewLoading(false);
		}
	}

	async function handleDownload(attestation: Attestation): Promise<void> {
		try {
			const file = await downloadAttestation(attestation.id);
			if (file.type !== "application/pdf") {
				throw new Error("Le serveur n'a pas renvoyé un fichier PDF valide.");
			}
			const url = URL.createObjectURL(file);
			const link = document.createElement("a");
			link.href = url;
			link.download = downloadFilenameFor(attestation);
			link.click();
			URL.revokeObjectURL(url);
		} catch (caught) {
			notify(
				errorMessage(caught, "Impossible de télécharger l'attestation."),
				"error",
			);
		}
	}

	function closePreview(): void {
		previewRequestId.current += 1;
		setPreviewAttestation(null);
		setPreviewUrl(null);
		setPreviewLoading(false);
		setPreviewError(null);
	}

	const columns: Column<AttestationTableRow>[] = [
		{
			key: "createdAt",
			label: "Date saisie",
			render: (row) => formatDate(row.createdAt),
		},
		{
			key: "creePar",
			label: "Créé par",
			render: (row) => orDash(row.creePar),
		},
		{
			key: "decisionPar",
			label: "Décidé par",
			render: (row) => orDash(row.decisionPar),
		},
		{
			key: "idpBeneficiaire",
			label: "Identifiant bénéficiaire",
			render: (row) => <span className="font-mono">{row.idpBeneficiaire}</span>,
		},
		{
			key: "beneficiary",
			label: "Nom et prénom bénéficiaire",
			render: (row) =>
				row.beneficiary
					? `${row.beneficiary.nom} ${row.beneficiary.prenom}`
					: "—",
		},
		{
			key: "codeFamille",
			label: "Lien familial",
			render: (row) =>
				row.beneficiary ? labelCodeFamille(row.beneficiary.codeFamille) : "—",
		},
		{
			key: "dateNaissance",
			label: "Né(e) le",
			render: (row) => formatDate(row.beneficiary?.dateNaissance),
		},
		{
			key: "age",
			label: "Age",
			render: (row) => orDash(calculateAge(row.beneficiary?.dateNaissance)),
		},
		{
			key: "matricule",
			label: "Matricule agent",
			render: (row) => orDash(row.beneficiary?.matricule),
		},
		{
			key: "observationIDP",
			label: "Observation bénéficiaire",
			render: (row) => orDash(row.beneficiary?.observationIDP),
		},
		{
			key: "agentName",
			label: "Nom et prénoms Agent",
			render: (row) =>
				row.agent ? `${row.agent.nom} ${row.agent.prenom}` : "—",
		},
		{
			key: "statutPEC",
			label: "Statut de prise en charge",
			render: (row) => (row.agent ? labelStatutPEC(row.agent.statutPEC) : "—"),
		},
		{
			key: "directionAgence",
			label: "Direction/Agence",
			render: (row) => {
				if (row.agent?.backOfficeFrontOffice === "RETRAITE") return "Retraité";
				if (row.direction) return row.direction.nom;
				return row.agent?.backOfficeFrontOffice === "AGENCE" ? "Agence" : "—";
			},
		},
		{
			key: "observationMatricule",
			label: "Observation agent",
			render: (row) => orDash(row.agent?.observationMatricule),
		},
		{
			key: "localite",
			label: "Localité",
			render: (row) => orDash(row.location?.nom),
		},
		{
			key: "provider",
			label: "Nom de l'établissement",
			render: (row) => orDash(row.provider?.nom),
		},
		{
			key: "servicePrestataire",
			label: "Service (si besoin)",
			render: (row) => orDash(row.servicePrestataire),
		},
		{ key: "naturePrestation", label: "Acte / Prestation" },
		{
			key: "reference",
			label: "Référence de prise en charge",
			render: (row) => referenceFor(row),
		},
		{
			key: "dateDecision",
			label: "Date décision",
			render: (row) => formatDate(row.dateDecision),
		},
		{
			key: "statut",
			label: "Statut",
			render: (row) => (
				<Badge
					tone={
						row.statut === "VALIDEE"
							? "green"
							: row.statut === "REFUSEE"
								? "red"
								: "amber"
					}
				>
					{ATTESTATION_STATUS_LABELS[row.statut]}
				</Badge>
			),
		},
	];

	return (
		<>
			<ToastViewport />
			<PageHeader
				title="Gestion des Prises en charge"
				description="Recherchez un bénéficiaire, puis créez, validez ou refusez sa prise en charge."
				actions={
					<button className="btn-secondary" onClick={() => void refresh()}>
						<RefreshCw size={16} /> Actualiser
					</button>
				}
			/>

			<div className="panel mt-4 space-y-3 p-4">
				<form
					className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto]"
					onSubmit={(event) => void handleIdpSearch(event)}
				>
					<div className="relative min-w-0">
						<input
							className="field pr-11"
							value={idpDraft}
							placeholder="Identifiant du bénéficiaire"
							aria-label="Identifiant du bénéficiaire"
							disabled={searching}
							onChange={(event) => {
								setIdpDraft(event.target.value);
								setSearchedBeneficiary(null);
								setSearchError(null);
							}}
						/>
						{idpDraft && (
							<button
								type="button"
								className="btn-ghost absolute right-2 top-1/2 -translate-y-1/2"
								aria-label="Effacer la recherche du bénéficiaire"
								title="Effacer"
								disabled={searching}
								onClick={() => {
									setIdpDraft("");
									setSearchedBeneficiary(null);
									setSearchError(null);
								}}
							>
								<X size={17} />
							</button>
						)}
					</div>
					<button className="btn-primary" disabled={searching}>
						<Search size={16} /> {searching ? "Recherche…" : "Rechercher"}
					</button>
				</form>
				{searchError && <ErrorBlock message={searchError} />}
				{searchedBeneficiary && (
					<div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-start">
						<ImageThumb
							path={
								searchedBeneficiary.carteSocialePath ??
								searchedBeneficiary.carteProfessionnellePath
							}
							name={`${searchedBeneficiary.nom} ${searchedBeneficiary.prenom}`}
							agentMatricule={
								searchedBeneficiary.codeFamille === "AGENT"
									? searchedBeneficiary.matricule
									: undefined
							}
							familyMember={
								searchedBeneficiary.codeFamille === "AGENT"
									? undefined
									: searchedBeneficiary
							}
							fit="contain"
							size={176}
						/>
						<div className="min-w-0 flex-1">
							<div className="flex flex-wrap items-start justify-between gap-3">
								<div>
									<p className="text-xs font-bold uppercase tracking-wide text-rose-700">
										Bénéficiaire ·{" "}
										{labelCodeFamille(searchedBeneficiary.codeFamille)}
									</p>
									<h2 className="mt-1 text-lg font-bold text-slate-900">
										{searchedBeneficiary.nom} {searchedBeneficiary.prenom}
									</h2>
									<p className="font-mono text-sm text-slate-500">
										Identifiant du bénéficiaire : {searchedBeneficiary.idp}
									</p>
								</div>
							</div>
							<div className="mt-4 grid gap-5 border-t border-slate-200 pt-4 lg:grid-cols-2">
								<section aria-labelledby="beneficiary-details-title">
									<h3
										id="beneficiary-details-title"
										className="text-sm font-bold text-slate-800"
									>
										Informations du bénéficiaire
									</h3>
									<dl className="mt-3 grid gap-x-4 gap-y-3 text-sm sm:grid-cols-2">
										<div>
											<dt className="text-xs text-slate-500">Sexe</dt>
											<dd className="mt-0.5 font-medium text-slate-800">
												{searchedBeneficiary.sexe === "MASCULIN"
													? "Homme"
													: "Femme"}
											</dd>
										</div>
										<div>
											<dt className="text-xs text-slate-500">
												Date de naissance · âge
											</dt>
											<dd className="mt-0.5 font-medium text-slate-800">
												{formatDate(searchedBeneficiary.dateNaissance)} ·{" "}
												{orDash(
													calculateAge(searchedBeneficiary.dateNaissance),
												)}{" "}
												ans
											</dd>
										</div>
										<div>
											<dt className="text-xs text-slate-500">
												Matricule de rattachement
											</dt>
											<dd className="mt-0.5 font-mono font-medium text-slate-800">
												{searchedBeneficiary.matricule}
											</dd>
										</div>
										<div className="sm:col-span-2">
											<dt className="text-xs text-slate-500">
												Observation du bénéficiaire
											</dt>
											<dd className="mt-0.5 font-medium text-slate-800">
												{orDash(searchedBeneficiary.observationIDP)}
											</dd>
										</div>
									</dl>
								</section>
								<section
									aria-labelledby="holder-details-title"
									className="border-t border-slate-200 pt-4 lg:border-l lg:border-t-0 lg:pl-5 lg:pt-0"
								>
									<h3
										id="holder-details-title"
										className="text-sm font-bold text-rose-700"
									>
										Agent titulaire
									</h3>
									<p className="mt-1 font-semibold text-slate-900">
										{searchedAgent
											? `${searchedAgent.nom} ${searchedAgent.prenom}`
											: "Agent non trouvé"}
									</p>
									<p className="text-xs text-slate-500">
										{searchedBeneficiary.codeFamille === "AGENT"
											? "Le bénéficiaire est l’agent titulaire."
											: "Agent de rattachement du bénéficiaire."}
									</p>
									<dl className="mt-3 grid gap-x-4 gap-y-3 text-sm sm:grid-cols-2">
										<div>
											<dt className="text-xs text-slate-500">
												Statut de prise en charge
											</dt>
											<dd className="mt-0.5 font-medium text-slate-800">
												{searchedAgent
													? labelStatutPEC(searchedAgent.statutPEC)
													: "—"}
											</dd>
										</div>
										<div>
											<dt className="text-xs text-slate-500">Affectation</dt>
											<dd className="mt-0.5 font-medium text-slate-800">
												{orDash(searchedAgent?.backOfficeFrontOffice)}
											</dd>
										</div>
										<div>
											<dt className="text-xs text-slate-500">Fonction</dt>
											<dd className="mt-0.5 font-medium text-slate-800">
												{orDash(searchedAgent?.fonction)}
											</dd>
										</div>
										<div>
											<dt className="text-xs text-slate-500">Catégorie</dt>
											<dd className="mt-0.5 font-medium text-slate-800">
												{orDash(searchedAgent?.categorieID)}
											</dd>
										</div>
										<div>
											<dt className="text-xs text-slate-500">
												Service · direction
											</dt>
											<dd className="mt-0.5 font-medium text-slate-800">
												{orDash(searchedService?.nom)} ·{" "}
												{orDash(searchedDirection?.nom)}
											</dd>
										</div>
										<div>
											<dt className="text-xs text-slate-500">
												Entrée en fonction
											</dt>
											<dd className="mt-0.5 font-medium text-slate-800">
												{formatDate(searchedAgent?.dateEntree)}
											</dd>
										</div>
									</dl>
								</section>
							</div>
						</div>
						{canWriteAttestations && (
							<button
								className="btn-primary shrink-0"
								onClick={() => setCreateOpen(true)}
							>
								<Plus size={16} /> Démarrer la prise en charge
							</button>
						)}
					</div>
				)}
			</div>
			<div className="panel mb-4 mt-4 grid gap-3 p-4 sm:grid-cols-[minmax(0,1fr)_14rem]">
				<input
					className="field"
					value={query}
					placeholder="Rechercher une référence, un bénéficiaire ou un prestataire…"
					onChange={(event) => setQuery(event.target.value)}
				/>
				<select
					className="field"
					aria-label="Filtrer les attestations par statut"
					value={statusFilter}
					onChange={(event) =>
						setStatusFilter(event.target.value as AttestationStatut)
					}
				>
					<option value="EN_ATTENTE">En attente</option>
					<option value="VALIDEE">Validées</option>
					<option value="REFUSEE">Refusées</option>
				</select>
				<p className="text-sm text-slate-500 sm:col-span-2">
					{visible.length} attestation(s) affichée(s)
				</p>
			</div>

			<div className="space-y-4">
				{loading && <LoadingBlock label="Chargement des prises en charge…" />}
				{error && <ErrorBlock message={error} onRetry={() => void refresh()} />}
				{!loading && !error && (
					<DataTable
						rows={visible}
						columns={columns}
						empty={`Aucune attestation ${statusFilter === "EN_ATTENTE" ? "en attente" : statusFilter === "VALIDEE" ? "validée" : "refusée"}.`}
						rowActions={
							statusFilter === "EN_ATTENTE"
								? (row) => (
										<>
											<button
												className="btn-ghost"
												title="Afficher l'aperçu"
												aria-label="Afficher l'aperçu"
												onClick={() => void handlePreview(row)}
											>
												<Eye size={15} />
											</button>
											{canValidateAttestations && (
												<button
													className="btn-ghost text-emerald-700 disabled:cursor-not-allowed disabled:opacity-40"
													title={
														row.creeParId === user?.id
															? "Vous ne pouvez pas valider une prise en charge que vous avez initiée."
															: "Valider l'attestation"
													}
													aria-label={
														row.creeParId === user?.id
															? "Validation impossible : vous avez initié cette prise en charge"
															: "Valider l'attestation"
													}
													disabled={row.creeParId === user?.id}
													onClick={() =>
														setReviewTarget({
															attestation: row,
															action: "approve",
														})
													}
												>
													<Check size={15} />
												</button>
											)}
											{canValidateAttestations && (
												<button
													className="btn-ghost text-red-600 disabled:cursor-not-allowed disabled:opacity-40"
													title={row.creeParId === user?.id ? "Vous ne pouvez pas rejeter une prise en charge que vous avez initiée." : "Rejeter l'attestation"}
													aria-label={row.creeParId === user?.id ? "Rejet impossible : vous avez initié cette prise en charge" : "Rejeter l'attestation"}
													disabled={row.creeParId === user?.id}
													onClick={() =>
														setReviewTarget({
															attestation: row,
															action: "reject",
														})
													}
												>
													<X size={15} />
												</button>
											)}
										</>
									)
								: statusFilter === "VALIDEE"
									? (row) => (
											<button
												className="btn-ghost text-sky-700"
												title="Télécharger l'attestation PDF"
												aria-label="Télécharger l'attestation PDF"
												onClick={() => void handleDownload(row)}
											>
												<Download size={15} />
											</button>
										)
									: undefined
						}
					/>
				)}
			</div>

			<Modal
				open={createOpen && searchedBeneficiary !== null}
				title="Nouvelle prise en charge"
				description="Complétez les informations nécessaires à la demande."
				onClose={() => setCreateOpen(false)}
			>
				{searchedBeneficiary && (
					<AttestationForm
						key={searchedBeneficiary.idp}
						beneficiary={searchedBeneficiary}
						providers={providers}
						submitting={submitting}
						onSubmit={handleCreate}
						onCancel={() => setCreateOpen(false)}
					/>
				)}
			</Modal>
			<Modal
				open={previewAttestation !== null}
				title={`Aperçu de l'attestation ${previewAttestation ? referenceFor(previewAttestation) : ""}`}
				onClose={closePreview}
				width="max-w-7xl"
			>
				<div className="space-y-4">
					{previewLoading && <LoadingBlock label="Chargement de l'aperçu…" />}
					{previewError && <ErrorBlock message={previewError} />}
					{previewUrl && (
						<>
							<div className="flex min-h-[45vh] items-center justify-center overflow-auto rounded-xl bg-slate-300 p-3 sm:p-6">
								<img
									src={previewUrl}
									alt={`Aperçu de l'attestation ${previewAttestation ? referenceFor(previewAttestation) : ""}`}
									className="block h-auto max-h-[76vh] max-w-full rounded-sm bg-white object-contain shadow-2xl ring-1 ring-slate-400"
								/>
							</div>
							<a
								className="btn-secondary inline-flex"
								href={previewUrl}
								download={`attestation-${previewAttestation?.id ?? ""}.png`}
							>
								<Download size={16} /> Télécharger l'aperçu PNG
							</a>
						</>
					)}
				</div>
			</Modal>
			<Modal
				open={reviewTarget !== null}
				title={
					reviewTarget?.action === "approve"
						? "Valider l'attestation"
						: "Rejeter l'attestation"
				}
				description={
					reviewTarget
						? `${referenceFor(reviewTarget.attestation)} · ${reviewTarget.attestation.idpBeneficiaire}`
						: undefined
				}
				onClose={() => {
					if (!reviewing) setReviewTarget(null);
				}}
				width="max-w-md"
			>
				<p className="text-sm leading-6 text-slate-700">
					{reviewTarget?.action === "approve"
						? "Confirmer la validation de cette attestation ?"
						: "Confirmer le rejet ? Le fichier PDF associé sera supprimé."}
				</p>
				<div className="mt-6 flex justify-end gap-2">
					<button
						className="btn-secondary"
						onClick={() => setReviewTarget(null)}
						disabled={reviewing}
					>
						Annuler
					</button>
					<button
						className={
							reviewTarget?.action === "approve"
								? "btn-primary"
								: "inline-flex items-center justify-center rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
						}
						onClick={() => void handleReview()}
						disabled={reviewing}
					>
						{reviewing
							? "Traitement…"
							: reviewTarget?.action === "approve"
								? "Confirmer la validation"
								: "Confirmer le rejet"}
					</button>
				</div>
			</Modal>
		</>
	);
}
