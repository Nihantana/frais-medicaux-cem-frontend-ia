import { type FormEvent, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { useAuth } from "../features/auth";

export default function ChangePasswordPage() {
  const { changePassword, logout } = useAuth();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [visible, setVisible] = useState({ current: false, next: false, confirmation: false });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (newPassword !== confirmation) { setError("Les mots de passe ne correspondent pas."); return; }
    if (newPassword.length < 8) { setError("Le nouveau mot de passe doit contenir au moins 8 caractères."); return; }
    setSaving(true); setError(null);
    try { await changePassword(currentPassword, newPassword); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Impossible de modifier le mot de passe."); }
    finally { setSaving(false); }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
      <form onSubmit={(event) => void submit(event)} className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-8 shadow-xl">
        <div className="mb-7 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-red-50 text-2xl text-red-600">🔐</div>
          <h1 className="mt-4 text-2xl font-extrabold text-slate-900">Changer votre mot de passe</h1>
          <p className="mt-2 text-sm text-slate-500">Pour sécuriser votre compte, vous devez remplacer le mot de passe initial.</p>
        </div>
        {error && <p className="mb-5 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        <PasswordField label="Mot de passe actuel" value={currentPassword} visible={visible.current} onToggle={() => setVisible((state) => ({ ...state, current: !state.current }))} onChange={setCurrentPassword} />
        <PasswordField label="Nouveau mot de passe" value={newPassword} visible={visible.next} onToggle={() => setVisible((state) => ({ ...state, next: !state.next }))} onChange={setNewPassword} required />
        <PasswordField label="Confirmer le nouveau mot de passe" value={confirmation} visible={visible.confirmation} onToggle={() => setVisible((state) => ({ ...state, confirmation: !state.confirmation }))} onChange={setConfirmation} required />
        <button disabled={saving} className="mt-7 h-12 w-full rounded-xl bg-red-600 font-bold text-white shadow-lg shadow-red-600/20 hover:bg-red-700 disabled:opacity-50">{saving ? "Enregistrement..." : "Enregistrer le nouveau mot de passe"}</button>
        <button type="button" onClick={() => void logout()} className="mt-4 w-full text-sm font-semibold text-slate-500 hover:text-red-600">Se déconnecter</button>
      </form>
    </main>
  );
}

function PasswordField({ label, value, visible, onToggle, onChange, required = false }: { label: string; value: string; visible: boolean; onToggle: () => void; onChange: (value: string) => void; required?: boolean }) {
  return <label className="mt-4 block text-sm font-semibold text-slate-700">{label}<span className="relative mt-2 block"><input required type={visible ? "text" : "password"} minLength={required ? 8 : undefined} value={value} onChange={(event) => onChange(event.target.value)} className="h-12 w-full rounded-xl border border-slate-300 px-4 pr-12 outline-none focus:border-red-500 focus:ring-4 focus:ring-red-100" /><button type="button" aria-label={visible ? "Masquer le mot de passe" : "Afficher le mot de passe"} onClick={onToggle} className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-slate-400 hover:text-red-600">{visible ? <EyeOff size={19} /> : <Eye size={19} />}</button></span></label>;
}
