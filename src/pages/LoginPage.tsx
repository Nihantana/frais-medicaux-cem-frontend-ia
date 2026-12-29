import { type FormEvent, type ReactNode, useState } from "react";
import { Activity, CheckCircle2, Eye, EyeOff, ShieldCheck } from "lucide-react";
import { useAuth } from "../features/auth";

export default function LoginPage() {
  const { login, error } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setMessage(null);
    try { await login(email, password); }
    catch (cause) { setMessage(cause instanceof Error ? cause.message : "Connexion impossible."); }
    finally { setSubmitting(false); }
  }

  return (
    <main className="min-h-screen bg-[#fbfcfe] lg:grid lg:grid-cols-[46%_54%]">
      <section className="relative hidden min-h-screen overflow-hidden bg-gradient-to-br from-[#ed1c24] via-[#c90817] to-[#99000d] px-16 py-16 text-white lg:flex lg:flex-col lg:justify-center">
        <div className="absolute -bottom-48 -right-56 h-[620px] w-[620px] rounded-full border border-red-100/15" />
        <div className="absolute -bottom-32 -right-32 h-[430px] w-[430px] rounded-full border border-red-100/15" />
        <div className="absolute left-0 top-0 h-40 w-40 rounded-br-full bg-white/5" />
        <div className="relative z-10 max-w-xl">
          <p className="text-xs font-bold uppercase tracking-[0.32em] text-red-100">Plateforme de gestion</p>
          <h1 className="mt-7 text-6xl font-black leading-[0.98] tracking-tight">Frais médicaux<br />CEM</h1>
          <p className="mt-8 max-w-lg text-[17px] leading-8 text-red-50/95">Un espace unique pour traiter les factures médicales, de la saisie jusqu’à la clôture mensuelle.</p>
          <div className="mt-12 space-y-7">
            <Feature icon={<Activity />} label="Saisie et suivi des factures médicales" />
            <Feature icon={<ShieldCheck />} label="Contrôle des plafonds et des dépassements" />
            <Feature icon={<CheckCircle2 />} label="Validation, clôture mensuelle et retenue sur salaire" />
          </div>
        </div>
      </section>

      <section className="flex min-h-screen items-center justify-center bg-[radial-gradient(circle_at_top_right,_#fff5f5,_transparent_38%)] px-6 py-12 sm:px-12 lg:px-20 xl:px-32">
        <form onSubmit={(event) => void submit(event)} className="w-full max-w-[465px]">
          <div className="mb-12 flex justify-center">
            <img src="/cem-2026.png" alt="Caisse d’épargne de Madagascar" className="h-auto w-[245px] object-contain" />
          </div>
          <h2 className="text-center text-[30px] font-extrabold tracking-[-0.03em] text-slate-950">Connexion à votre espace</h2>
          <p className="mt-3 text-center text-base text-slate-500">Entrez vos identifiants pour accéder à la plateforme.</p>
          {(message ?? error) && <p className="mt-6 rounded-xl bg-red-50 p-3 text-sm text-red-700">{message ?? error}</p>}
          <label className="mt-9 block text-sm font-semibold text-slate-700">Adresse e-mail
            <input required type="email" autoComplete="email" placeholder="nom@exemple.com" value={email} onChange={(event) => setEmail(event.target.value)} className="mt-2 h-14 w-full rounded-xl border border-slate-200 bg-white px-4 text-base font-semibold text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-red-500 focus:ring-4 focus:ring-red-100" />
          </label>
          <label className="mt-6 block text-sm font-semibold text-slate-700">Mot de passe
            <span className="relative mt-2 block">
              <input required minLength={8} autoComplete="current-password" type={showPassword ? "text" : "password"} placeholder="Votre mot de passe" value={password} onChange={(event) => setPassword(event.target.value)} className="h-14 w-full rounded-xl border border-slate-200 bg-white px-4 pr-12 text-base font-semibold text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-red-500 focus:ring-4 focus:ring-red-100" />
              <button type="button" aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"} onClick={() => setShowPassword((visible) => !visible)} className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-slate-400 transition hover:text-red-600">
                {showPassword ? <EyeOff size={21} /> : <Eye size={21} />}
              </button>
            </span>
          </label>
          <button disabled={submitting} className="mt-8 h-14 w-full rounded-xl bg-[#e30613] text-base font-bold text-white shadow-[0_10px_24px_rgba(227,6,19,0.22)] transition hover:-translate-y-0.5 hover:bg-[#c90511] disabled:cursor-not-allowed disabled:opacity-50">{submitting ? "Connexion..." : "Se connecter"}</button>
          <div className="mt-8 border-t border-slate-200 pt-7 text-center">
            <p className="text-sm text-slate-500">Un problème de connexion ? Contactez l’administrateur.</p>
            <p className="mt-16 text-[11px] font-bold uppercase tracking-[0.16em] text-slate-400">Caisse d’épargne de Madagascar</p>
          </div>
        </form>
      </section>
    </main>
  );
}

function Feature({ icon, label }: { icon: ReactNode; label: string }) {
  return <div className="flex items-center gap-4 text-lg font-semibold"><span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-white/20 bg-white/10">{icon}</span><span>{label}</span></div>;
}
