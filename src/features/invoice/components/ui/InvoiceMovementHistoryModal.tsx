import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { History, LoaderCircle, RefreshCw } from "lucide-react";
import { Modal } from "../../../../components/ui/Modal";
import {
    getFactureMouvements,
    type FactureMouvement,
} from "../../services/serviceAPI";

const MOVEMENT_LABELS: Record<FactureMouvement["type"], string> = {
    ENREGISTREMENT: "Enregistrement",
    ENVOI_VALIDATION: "Envoi en validation",
    RETOUR_POUR_CORRECTION: "Retour pour correction",
    RETOUR_PRESTATAIRE: "Retour au prestataire",
    RECEPTION_APRES_MODIFICATION: "Réception après modification",
    MODIFICATION: "Modification",
    VALIDATION: "Validation",
    SORTIE: "Sortie",
    SUPPRESSION: "Suppression",
    REOUVERTURE: "Réouverture",
    DEMANDE_SUPPRESSION: "Demande de suppression",
    REFUS_SUPPRESSION: "Refus de suppression",
    CLOTURE: "Clôture",
};

function formatMovementDate(value: string): string {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return value;
    return new Intl.DateTimeFormat("fr-FR", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    }).format(date);
}

function errorMessage(error: unknown): string {
    return error instanceof Error && error.message.trim()
        ? error.message
        : "Impossible de charger l’historique des mouvements.";
}

export default function InvoiceMovementHistoryModal({
    factureId,
    refSocial,
    numeroFacture,
    prestataire,
    onClose,
}: {
    factureId: number;
    refSocial: string;
    numeroFacture: string;
    prestataire: string;
    onClose: () => void;
}) {
    const [mouvements, setMouvements] = useState<FactureMouvement[] | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [retryCount, setRetryCount] = useState(0);

    useEffect(() => {
        let cancelled = false;

        getFactureMouvements(factureId)
            .then((response) => {
                if (!cancelled) setMouvements(response);
            })
            .catch((requestError: unknown) => {
                if (!cancelled) setError(errorMessage(requestError));
            })
            .finally(() => {
                if (!cancelled) setLoading(false);
            });

        return () => {
            cancelled = true;
        };
    }, [factureId, retryCount]);

    const description = [
        numeroFacture ? `Facture ${numeroFacture}` : "",
        prestataire,
    ].filter(Boolean).join(" · ");

    return createPortal(
        <Modal
            open
            title={`Historique des mouvements — ${refSocial}`}
            description={description}
            onClose={onClose}
            width="max-w-3xl"
        >
            {loading ? (
                <div className="flex items-center justify-center gap-2 py-12 text-sm text-slate-500" role="status">
                    <LoaderCircle size={18} className="animate-spin" aria-hidden="true" />
                    Chargement de l’historique…
                </div>
            ) : error ? (
                <div className="rounded-xl border border-red-200 bg-red-50 p-4" role="alert">
                    <p className="text-sm font-semibold text-red-800">{error}</p>
                    <button
                        type="button"
                        className="mt-3 inline-flex items-center gap-2 rounded-lg border border-red-200 bg-white px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-100"
                        onClick={() => {
                            setLoading(true);
                            setError(null);
                            setMouvements(null);
                            setRetryCount((count) => count + 1);
                        }}
                    >
                        <RefreshCw size={15} aria-hidden="true" />
                        Réessayer
                    </button>
                </div>
            ) : mouvements?.length ? (
                <ol className="relative space-y-4 before:absolute before:bottom-4 before:left-[15px] before:top-4 before:w-px before:bg-slate-200">
                    {[...mouvements].reverse().map((mouvement, index) => (
                        <li key={mouvement.id} className="relative pl-10">
                            <span
                                className={`absolute left-2 top-4 h-3.5 w-3.5 rounded-full border-2 border-white ring-1 ${
                                    index === 0
                                        ? "bg-red-600 ring-red-200"
                                        : "bg-slate-400 ring-slate-200"
                                }`}
                                aria-hidden="true"
                            />
                            <article className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                                <div className="flex flex-wrap items-start justify-between gap-2">
                                    <h3 className="font-bold text-slate-900">
                                        {MOVEMENT_LABELS[mouvement.type]}
                                    </h3>
                                    <time
                                        className="text-xs font-medium text-slate-500"
                                        dateTime={mouvement.date}
                                    >
                                        {formatMovementDate(mouvement.date)}
                                    </time>
                                </div>
                                <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm text-slate-600">
                                    <span>Par <strong className="font-semibold text-slate-800">{mouvement.effectuePar.nom}</strong></span>
                                    {mouvement.adresseA && (
                                        <span>À <strong className="font-semibold text-slate-800">{mouvement.adresseA.nom}</strong></span>
                                    )}
                                    {mouvement.service && (
                                        <span>Service : <strong className="font-semibold text-slate-800">{mouvement.service === "CONTROLE" ? "Contrôle" : "Authentification"}</strong></span>
                                    )}
                                </div>
                                {mouvement.remarque?.trim() && (
                                    <p className="mt-3 whitespace-pre-wrap break-words border-t border-slate-100 pt-3 text-sm leading-6 text-slate-700">
                                        {mouvement.remarque}
                                    </p>
                                )}
                                <p className="mt-3 text-xs text-slate-400">
                                    Enregistré le {formatMovementDate(mouvement.createdAt)}
                                </p>
                            </article>
                        </li>
                    ))}
                </ol>
            ) : (
                <div className="flex flex-col items-center py-12 text-center">
                    <History size={28} className="text-slate-300" aria-hidden="true" />
                    <p className="mt-3 text-sm font-semibold text-slate-600">
                        Aucun mouvement enregistré.
                    </p>
                </div>
            )}
        </Modal>,
        document.body,
    );
}
