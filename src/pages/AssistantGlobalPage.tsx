import {
  Bot,
  ChevronRight,
  CircleHelp,
  Paperclip,
  RotateCcw,
  Send,
  Sparkles,
  UserRound,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { questionnerAssistantGlobal } from "../features/invoice/services/assistantGlobalAPI";

type Message = {
  role: "user" | "assistant";
  contenu: string;
  sources?: string[];
  avertissement?: string;
  pieceJointe?: string;
};

const TAILLE_MAX_FICHIER = 10 * 1024 * 1024;
const TYPES_PAR_EXTENSION: Record<string, string> = {
  ".pdf": "application/pdf",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
};

const suggestions = [
  "Quels sont les principaux modules ?",
  "Comment fonctionnent les rôles et permissions ?",
  "Quelle différence entre le suivi des plafonds et les frais médicaux ?",
  "À quoi sert le journal d’audit ?",
];

export default function AssistantGlobalPage() {
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fichier, setFichier] = useState<File | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const inputFichierRef = useRef<HTMLInputElement>(null);
  const audioContextRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    const container = messagesContainerRef.current;
    if (!container) return;

    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const animationFrame = window.requestAnimationFrame(() => {
      container.scrollTo({
        top: container.scrollHeight,
        behavior: prefersReducedMotion ? "instant" : "smooth",
      });
    });
    return () => window.cancelAnimationFrame(animationFrame);
  }, [messages, isSending, error]);

  function playMessageSound(type: "sent" | "received"): void {
    if (!soundEnabled || typeof window.AudioContext === "undefined") return;

    const audioContext =
      audioContextRef.current ?? new window.AudioContext();
    audioContextRef.current = audioContext;

    if (audioContext.state === "suspended") {
      void audioContext.resume().catch((cause: unknown) => {
        console.warn("Impossible de démarrer le son de l’assistant.", cause);
      });
    }

    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    const now = audioContext.currentTime;

    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(type === "sent" ? 620 : 880, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.035, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.15);
    oscillator.connect(gain);
    gain.connect(audioContext.destination);
    oscillator.start(now);
    oscillator.stop(now + 0.16);
  }

  async function ask(value: string): Promise<void> {
    const texte = value.trim();
    if (!texte || isSending) return;
    const pieceJointe = fichier;
    playMessageSound("sent");
    setQuestion("");
    setError(null);
    setMessages((current) => [
      ...current,
      { role: "user", contenu: texte, pieceJointe: pieceJointe?.name },
    ]);
    setIsSending(true);
    try {
      const result = await questionnerAssistantGlobal(texte, pieceJointe);
      playMessageSound("received");
      setFichier(null);
      if (inputFichierRef.current) inputFichierRef.current.value = "";
      setMessages((current) => [
        ...current,
        {
          role: "assistant",
          contenu: result.reponse,
          sources: result.sources,
          avertissement: result.avertissement,
        },
      ]);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "L’assistant global est indisponible.",
      );
    } finally {
      setIsSending(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    void ask(question);
  }

  function choisirFichier(event: ChangeEvent<HTMLInputElement>): void {
    const selection = event.target.files?.[0] ?? null;
    if (!selection) return;
    const extension = `.${selection.name.split(".").pop()?.toLowerCase() ?? ""}`;
    const typeAttendu = TYPES_PAR_EXTENSION[extension];
    if (!typeAttendu) {
      setFichier(null);
      setError("Choisissez un fichier PDF, JPEG ou PNG.");
      event.target.value = "";
      return;
    }
    if (selection.size > TAILLE_MAX_FICHIER) {
      setFichier(null);
      setError("Le fichier ne doit pas dépasser 10 Mo.");
      event.target.value = "";
      return;
    }
    setError(null);
    const fichierNormalise =
      selection.type === typeAttendu
        ? selection
        : new File([selection], selection.name, {
            type: typeAttendu,
            lastModified: selection.lastModified,
          });
    setFichier(fichierNormalise);
  }

  function retirerFichier(): void {
    setFichier(null);
    if (inputFichierRef.current) inputFichierRef.current.value = "";
  }

  return (
    <div className="mx-auto max-w-5xl space-y-5 pb-4">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-red-50 text-red-600 ring-1 ring-red-100">
            <Sparkles size={22} />
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-red-600">
              Analyse intelligente
            </p>
            <h1 className="mt-0.5 text-2xl font-extrabold tracking-tight text-slate-900">
              Assistant global
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Une aide commune pour comprendre les fonctionnalités et les
              règles métier du système.
            </p>
          </div>
        </div>
        <span className="inline-flex w-fit items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 shadow-sm">
          <span className="h-2 w-2 rounded-full bg-emerald-500" />
          Assistant disponible
        </span>
      </header>

      <section className="flex h-[min(72vh,48rem)] min-h-[28rem] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-slate-100 bg-white px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-50 text-red-600">
              <Bot size={20} />
            </div>
            <div>
              <h2 className="font-bold text-slate-900">Conversation</h2>
              <p className="text-xs text-slate-500">
                Base de connaissances commune · données selon vos accès
              </p>
            </div>
          </div>
          <div className="flex items-center justify-between gap-2 sm:justify-end">
            {messages.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setMessages([]);
                  setError(null);
                  retirerFichier();
                }}
                disabled={isSending}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2 text-xs font-semibold text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-300 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <RotateCcw size={14} />
                Nouvelle conversation
              </button>
            )}
            <button
              type="button"
              onClick={() => setSoundEnabled((enabled) => !enabled)}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-300"
              aria-label={
                soundEnabled ? "Désactiver les sons" : "Activer les sons"
              }
              aria-pressed={soundEnabled}
              title={soundEnabled ? "Désactiver les sons" : "Activer les sons"}
            >
              {soundEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
              <span>{soundEnabled ? "Son activé" : "Son désactivé"}</span>
            </button>
          </div>
        </div>

        <div
          ref={messagesContainerRef}
          className="thin-scrollbar min-h-0 flex-1 space-y-5 overflow-y-auto bg-slate-50/70 p-4 md:p-6"
          aria-live="polite"
          aria-relevant="additions"
        >
          <div className="assistant-message flex max-w-3xl items-start gap-3">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-red-100 text-red-700">
              <Bot size={17} />
            </div>
            <div className="rounded-2xl rounded-tl-md border border-slate-200 bg-white px-4 py-3 text-sm leading-6 text-slate-700 shadow-sm">
              Bonjour ! Je peux vous aider à comprendre les modules, les règles
              métier et les informations disponibles selon vos accès. Je ne
              modifie aucune donnée et ne prends pas de décision à votre place.
            </div>
          </div>

          {messages.map((message, index) => (
            <div
              key={`${message.role}-${index}`}
              className={`assistant-message flex items-start gap-3 ${
                message.role === "user" ? "justify-end" : "justify-start"
              }`}
            >
              {message.role === "assistant" && (
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-red-100 text-red-700">
                  <Bot size={17} />
                </div>
              )}
              <div
                className={`max-w-[min(90%,48rem)] whitespace-pre-wrap rounded-2xl px-4 py-3 text-sm leading-6 shadow-sm ${
                  message.role === "user"
                    ? "rounded-tr-md bg-red-600 text-white"
                    : "rounded-tl-md border border-slate-200 bg-white text-slate-700"
                }`}
              >
                {message.contenu}
                {message.role === "user" && message.pieceJointe && (
                  <div className="mt-2 flex items-center gap-1.5 text-xs text-red-100">
                    <Paperclip size={13} />
                    <span className="max-w-56 truncate">{message.pieceJointe}</span>
                  </div>
                )}
                {message.role === "assistant" && message.sources && message.sources.length > 0 && (
                  <div className="mt-3 border-t border-slate-200 pt-2.5" aria-label="Sources utilisées">
                    <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wide text-slate-400">Sources</p>
                    <div className="flex flex-wrap gap-1.5">
                      {message.sources.map((source) => (
                        <span key={source} className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-600">
                          {source}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                {message.role === "assistant" && message.avertissement && (
                  <p className="mt-2.5 flex items-start gap-1.5 text-xs leading-5 text-slate-500">
                    <CircleHelp size={14} className="mt-0.5 shrink-0 text-slate-400" />
                    {message.avertissement}
                  </p>
                )}
              </div>
              {message.role === "user" && (
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-200 text-slate-600">
                  <UserRound size={16} />
                </div>
              )}
            </div>
          ))}

          {messages.length === 0 && (
            <div className="mx-auto w-full max-w-3xl pt-1">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
                Exemples de questions
              </p>
              <div className="flex flex-wrap gap-2">
              {suggestions.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => void ask(suggestion)}
                  disabled={isSending}
                  className="assistant-suggestion group inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-2 text-left text-xs font-medium text-slate-600 transition hover:border-red-200 hover:bg-red-50/60 hover:text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-300 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {suggestion}
                  <ChevronRight
                    size={13}
                    className="shrink-0 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-red-600"
                  />
                </button>
              ))}
              </div>
            </div>
          )}

          {isSending && (
            <div className="assistant-message flex items-center gap-3 text-sm text-slate-500">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-red-100 text-red-700">
                <Bot size={17} />
              </div>
              <div
                className="flex items-center rounded-2xl border border-slate-200 bg-white p-3 shadow-sm"
                role="status"
                aria-label="L’assistant prépare une réponse"
              >
                <span className="assistant-typing-indicator" aria-hidden="true">
                  <span />
                  <span />
                  <span />
                </span>
                <span className="ml-2 text-xs text-slate-500">
                  {fichier
                    ? "Lecture du fichier en cours…"
                    : "L’assistant prépare une réponse…"}
                </span>
              </div>
            </div>
          )}
        </div>

        {error && (
          <p
            className="mx-4 mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700 md:mx-6"
            role="alert"
          >
            {error}
          </p>
        )}

        <form
          onSubmit={submit}
          className="border-t border-slate-100 bg-white p-4 md:p-5"
        >
          {fichier && (
            <div className="mx-auto mb-2 flex max-w-3xl items-center justify-between gap-3 rounded-xl border border-red-100 bg-red-50 px-3 py-2 text-sm text-slate-700">
              <div className="flex min-w-0 items-center gap-2">
                <Paperclip size={16} className="shrink-0 text-red-600" />
                <span className="truncate font-medium">{fichier.name}</span>
                <span className="shrink-0 text-xs text-slate-500">
                  {(fichier.size / (1024 * 1024)).toFixed(1)} Mo
                </span>
              </div>
              <button
                type="button"
                onClick={retirerFichier}
                disabled={isSending}
                className="rounded-lg p-1.5 text-slate-500 transition hover:bg-white hover:text-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-300 disabled:opacity-50"
                aria-label={`Retirer le fichier ${fichier.name}`}
              >
                <X size={16} />
              </button>
            </div>
          )}
          <div className="mx-auto flex max-w-3xl items-center gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm transition focus-within:border-red-300 focus-within:ring-4 focus-within:ring-red-50">
            <input
              ref={inputFichierRef}
              type="file"
              accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
              onChange={choisirFichier}
              className="sr-only"
              tabIndex={-1}
              aria-label="Joindre un fichier PDF, JPEG ou PNG"
            />
            <button
              type="button"
              onClick={() => inputFichierRef.current?.click()}
              disabled={isSending}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-500 transition hover:bg-slate-100 hover:text-red-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-300 disabled:opacity-50"
              aria-label="Joindre un fichier PDF, JPEG ou PNG"
              title="Joindre un fichier (PDF, JPEG ou PNG, 10 Mo max.)"
            >
              <Paperclip size={18} />
            </button>
            <input
              className="min-h-11 min-w-0 flex-1 bg-transparent px-3 text-sm text-slate-800 outline-none placeholder:text-slate-400"
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              placeholder="Posez une question sur le système…"
              disabled={isSending}
              aria-label="Votre question à l’assistant"
            />
            <button
              type="submit"
              className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-red-600 px-4 font-semibold text-white shadow-sm transition hover:bg-red-700 focus:outline-none focus-visible:ring-4 focus-visible:ring-red-200 disabled:cursor-not-allowed disabled:bg-slate-300"
              disabled={isSending || question.trim() === ""}
              aria-label="Envoyer la question"
            >
              <Send size={17} />
              <span className="hidden sm:inline">Envoyer</span>
            </button>
          </div>
          <p className="mx-auto mt-2 max-w-3xl px-1 text-xs text-slate-400">
            PDF, JPEG ou PNG · 10 Mo maximum · fichier traité en mémoire sans conservation.
          </p>
        </form>
      </section>
    </div>
  );
}
