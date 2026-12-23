import { LoaderCircle, MessageSquare, Send } from "lucide-react";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { useAuth } from "../../../auth";
import {
  envoyerMessageDiscussion,
  obtenirDiscussionFacture,
  suivreDiscussionFacture,
  type DiscussionMessage,
} from "../../services/discussionFactureAPI";

type Props = { factureId: number | null };
type StatutTempsReel = "idle" | "connecting" | "connected" | "reconnecting";

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date inconnue";
  return new Intl.DateTimeFormat("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function jouerSonEnvoi(): void {
  try {
    const contexte = new AudioContext();
    const oscillateur = contexte.createOscillator();
    const volume = contexte.createGain();
    oscillateur.type = "sine";
    oscillateur.frequency.setValueAtTime(720, contexte.currentTime);
    volume.gain.setValueAtTime(0.035, contexte.currentTime);
    volume.gain.exponentialRampToValueAtTime(
      0.001,
      contexte.currentTime + 0.09,
    );
    oscillateur.connect(volume).connect(contexte.destination);
    oscillateur.start();
    oscillateur.stop(contexte.currentTime + 0.09);
    oscillateur.addEventListener("ended", () => void contexte.close());
  } catch {
    // Browsers may block audio; sending the message must never be affected.
  }
}

export default function DiscussionFacturePanel({ factureId }: Props) {
  const { user } = useAuth();
  const [messagesParFacture, setMessagesParFacture] = useState<
    Record<number, DiscussionMessage[]>
  >({});
  const [facturesChargees, setFacturesChargees] = useState<Set<number>>(
    () => new Set(),
  );
  const [erreurs, setErreurs] = useState<Record<number, string>>({});
  const [statutsTempsReel, setStatutsTempsReel] = useState<
    Record<number, StatutTempsReel>
  >({});
  const [contenu, setContenu] = useState("");
  const [isSending, setIsSending] = useState(false);
  const dernierMessageRef = useRef<HTMLDivElement>(null);

  const fusionnerMessages = useCallback(
    (messagesRecus: DiscussionMessage[]) => {
      if (factureId === null) return;
      setMessagesParFacture((current) => {
        const parId = new Map(
          (current[factureId] ?? []).map(
            (message) => [message.id, message] as const,
          ),
        );
        for (const message of messagesRecus) parId.set(message.id, message);
        return {
          ...current,
          [factureId]: [...parId.values()].sort((gauche, droite) =>
            gauche.createdAt.localeCompare(droite.createdAt),
          ),
        };
      });
    },
    [factureId],
  );

  const ajouterMessage = useCallback(
    (message: DiscussionMessage) => fusionnerMessages([message]),
    [fusionnerMessages],
  );
  const modifierErreur = useCallback(
    (id: number, message: string | null) => {
      setErreurs((current) => {
        const next = { ...current };
        if (message === null) delete next[id];
        else next[id] = message;
        return next;
      });
    },
    [],
  );

  const messages = factureId === null ? [] : messagesParFacture[factureId] ?? [];
  const isLoading = factureId !== null && !facturesChargees.has(factureId);
  const error = factureId === null ? null : erreurs[factureId] ?? null;
  const statutTempsReel =
    factureId === null
      ? "idle"
      : statutsTempsReel[factureId] ?? "connecting";

  useEffect(() => {
    let actif = true;
    if (factureId === null) return;
    void obtenirDiscussionFacture(factureId)
      .then((discussion) => {
        if (actif) fusionnerMessages(discussion.messages);
      })
      .catch((cause: unknown) => {
        if (actif) {
          modifierErreur(
            factureId,
            cause instanceof Error
              ? cause.message
              : "Impossible de charger la discussion.",
          );
        }
      })
      .finally(() => {
        if (actif) {
          setFacturesChargees((current) => {
            if (current.has(factureId)) return current;
            const next = new Set(current);
            next.add(factureId);
            return next;
          });
        }
      });

    return () => {
      actif = false;
    };
  }, [factureId, fusionnerMessages, modifierErreur]);

  useEffect(() => {
    let ferme = false;
    let arreter: (() => void) | undefined;
    if (factureId === null) return;

    void suivreDiscussionFacture(
      factureId,
      (message) => {
        if (!ferme) ajouterMessage(message);
      },
      (cause) => {
        if (!ferme) {
          setStatutsTempsReel((current) => ({
            ...current,
            [factureId]: "reconnecting",
          }));
          modifierErreur(
            factureId,
            cause.message || "La connexion temps réel est indisponible.",
          );
        }
      },
      (connectee) => {
        if (ferme) return;
        setStatutsTempsReel((current) => ({
          ...current,
          [factureId]: connectee ? "connected" : "reconnecting",
        }));
        if (!connectee) return;

        modifierErreur(factureId, null);
        void obtenirDiscussionFacture(factureId)
          .then((discussion) => {
            if (!ferme) fusionnerMessages(discussion.messages);
          })
          .catch((cause: unknown) => {
            if (!ferme) {
              modifierErreur(
                factureId,
                cause instanceof Error
                  ? cause.message
                  : "Impossible de synchroniser la discussion.",
              );
            }
          });
      },
    )
      .then((desabonner) => {
        if (ferme) desabonner();
        else arreter = desabonner;
      })
      .catch((cause: unknown) => {
        if (!ferme) {
          setStatutsTempsReel((current) => ({
            ...current,
            [factureId]: "reconnecting",
          }));
          modifierErreur(
            factureId,
            cause instanceof Error
              ? cause.message
              : "La connexion temps réel est indisponible.",
          );
        }
      });

    return () => {
      ferme = true;
      arreter?.();
    };
  }, [factureId, ajouterMessage, fusionnerMessages, modifierErreur]);

  useEffect(() => {
    dernierMessageRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "end",
    });
  }, [factureId, messages.length]);

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (factureId === null || contenu.trim() === "" || isSending) return;
    setIsSending(true);
    modifierErreur(factureId, null);
    try {
      const message = await envoyerMessageDiscussion(factureId, contenu.trim());
      ajouterMessage(message);
      jouerSonEnvoi();
      setContenu("");
    } catch (cause) {
      modifierErreur(
        factureId,
        cause instanceof Error
          ? cause.message
          : "Le message n’a pas pu être envoyé.",
      );
    } finally {
      setIsSending(false);
    }
  }

  const etatConnexion = {
    idle: { label: "Hors ligne", classe: "bg-slate-400" },
    connecting: { label: "Connexion…", classe: "bg-amber-500" },
    connected: { label: "En direct", classe: "bg-emerald-500" },
    reconnecting: { label: "Reconnexion…", classe: "bg-amber-500" },
  }[statutTempsReel];

  return (
    <section className="flex h-full min-h-[32rem] min-w-0 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex shrink-0 items-center gap-3 border-b border-slate-100 bg-slate-50 px-4 py-3">
        <MessageSquare size={18} className="text-indigo-600" />
        <div className="min-w-0">
          <h2 className="text-sm font-extrabold text-slate-800">
            Discussion entre acteurs
          </h2>
          <p className="text-xs text-slate-500">
            Échange lié à la facture sélectionnée.
          </p>
        </div>
        {factureId !== null && (
          <span
            className="ml-auto flex shrink-0 items-center gap-1.5 text-xs text-slate-600"
            role="status"
            aria-live="polite"
          >
            <span
              className={`h-2 w-2 rounded-full ${etatConnexion.classe}`}
              aria-hidden="true"
            />
            {etatConnexion.label}
          </span>
        )}
      </div>
      {factureId === null ? (
        <p className="flex flex-1 items-center p-4 text-sm text-slate-500">
          Sélectionnez une facture pour consulter sa discussion.
        </p>
      ) : (
        <>
          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
            {isLoading && (
              <p className="flex items-center gap-2 text-xs text-indigo-600">
                <LoaderCircle size={14} className="animate-spin" />
                Chargement…
              </p>
            )}
            {!isLoading && messages.length === 0 && (
              <p className="text-sm text-slate-500">
                Aucun message pour le moment.
              </p>
            )}
            {messages.map((message) => {
              const estMonMessage = message.auteur.id === user?.id;
              return (
                <div
                  key={message.id}
                  className={`flex ${estMonMessage ? "justify-end" : "justify-start"}`}
                >
                  <article
                    className={`w-fit max-w-[90%] rounded-2xl border p-3 ${
                      estMonMessage
                        ? "border-indigo-200 bg-indigo-50"
                        : "border-slate-100 bg-slate-50"
                    }`}
                  >
                    <div className="flex justify-between gap-3 text-xs">
                      <span className="font-bold text-slate-700">
                        {estMonMessage ? "Vous" : message.auteur.nom}
                      </span>
                      <time className="shrink-0 text-slate-400">
                        {formatDate(message.createdAt)}
                      </time>
                    </div>
                    <p
                      className={`mt-1 whitespace-pre-wrap text-sm ${
                        estMonMessage ? "text-indigo-950" : "text-slate-700"
                      }`}
                    >
                      {message.contenu}
                    </p>
                  </article>
                </div>
              );
            })}
            <div ref={dernierMessageRef} aria-hidden="true" />
          </div>
          {error && (
            <p
              className="mx-4 mb-3 shrink-0 rounded-lg bg-red-50 p-2 text-xs text-red-700"
              role="alert"
            >
              {error}
            </p>
          )}
          <form
            className="mt-auto flex shrink-0 gap-2 border-t border-slate-100 p-3"
            onSubmit={(event) => void submit(event)}
          >
            <input
              className="min-w-0 flex-1 rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
              placeholder="Écrire un message…"
              value={contenu}
              onChange={(event) => setContenu(event.target.value)}
              disabled={isSending}
            />
            <button
              type="submit"
              className="rounded-xl bg-indigo-600 p-2 text-white hover:bg-indigo-700 disabled:opacity-50"
              aria-label="Envoyer le message"
              disabled={isSending || contenu.trim() === ""}
            >
              <Send size={16} />
            </button>
          </form>
        </>
      )}
    </section>
  );
}
