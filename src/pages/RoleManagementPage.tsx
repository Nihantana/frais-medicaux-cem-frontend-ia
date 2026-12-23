import { Pencil, Plus, ShieldCheck, Trash2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { ConfirmDialog } from "../components/ui/ConfirmDialog";
import { Modal } from "../components/ui/Modal";
import { TextField } from "../components/ui/form";
import { useAuth } from "../features/auth";
import {
  createRole,
  deleteRole,
  getRolePermissions,
  listRoles,
  resetRolePermission,
  setRolePermission,
  updateRole,
  type EffectivePermission,
  type ManagedRole,
} from "../features/users/services/users";
import { errorMessage } from "../utils/errors";

const emptyForm = { code: "", libelle: "" };

export default function RoleManagementPage() {
  const { role } = useAuth();
  const [roles, setRoles] = useState<ManagedRole[]>([]);
  const [selected, setSelected] = useState<ManagedRole | null>(null);
  const [permissions, setPermissions] = useState<EffectivePermission[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [editing, setEditing] = useState<ManagedRole | null>(null);
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<ManagedRole | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function loadRoles(): Promise<void> {
    try {
      const nextRoles = await listRoles();
      setRoles(nextRoles);
      setSelected((current) =>
        current
          ? (nextRoles.find((item) => item.id === current.id) ??
            nextRoles[0] ??
            null)
          : (nextRoles[0] ?? null),
      );
      setError(null);
    } catch (cause) {
      setError(errorMessage(cause, "Impossible de charger les rôles."));
    }
  }

  useEffect(() => {
    async function charger(): Promise<void> {
      if (role === "ADMINISTRATEUR") await loadRoles();
    }
    void charger();
  }, [role]);

  useEffect(() => {
    let active = true;
    async function chargerPermissions(): Promise<void> {
      setPermissions([]);
      if (selected === null) return;
      try {
        const nextPermissions = await getRolePermissions(selected.id);
        if (active) setPermissions(nextPermissions);
      } catch (cause) {
        if (active) {
          setError(
            errorMessage(cause, "Impossible de charger les permissions."),
          );
        }
      }
    }
    void chargerPermissions();
    return () => {
      active = false;
    };
  }, [selected]);

  if (role !== "ADMINISTRATEUR") {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-red-800">
        Accès réservé aux administrateurs.
      </div>
    );
  }

  function openCreate(): void {
    setForm(emptyForm);
    setEditing(null);
    setCreating(true);
  }

  function openEdit(item: ManagedRole): void {
    setForm({ code: item.code, libelle: item.libelle });
    setEditing(item);
    setCreating(false);
  }

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setSaving(true);
    try {
      if (editing === null) {
        await createRole(form);
      } else {
        await updateRole(editing.id, { libelle: form.libelle });
      }
      setCreating(false);
      setEditing(null);
      await loadRoles();
    } catch (cause) {
      setError(errorMessage(cause, "Impossible d’enregistrer le rôle."));
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete(): Promise<void> {
    if (deleting === null) return;
    setSaving(true);
    try {
      await deleteRole(deleting.id);
      if (selected?.id === deleting.id) setSelected(null);
      setDeleting(null);
      await loadRoles();
    } catch (cause) {
      setError(errorMessage(cause, "Impossible de supprimer le rôle."));
    } finally {
      setSaving(false);
    }
  }

  async function changePermission(
    permission: EffectivePermission,
    autorisee: boolean,
  ): Promise<void> {
    if (selected === null) return;
    try {
      await setRolePermission(selected.id, permission.code, autorisee);
      setPermissions(await getRolePermissions(selected.id));
    } catch (cause) {
      setError(errorMessage(cause, "Impossible de modifier la permission."));
    }
  }

  async function restorePermission(
    permission: EffectivePermission,
  ): Promise<void> {
    if (selected === null) return;
    try {
      await resetRolePermission(selected.id, permission.code);
      setPermissions(await getRolePermissions(selected.id));
    } catch (cause) {
      setError(errorMessage(cause, "Impossible de restaurer la permission."));
    }
  }

  return (
    <div className="space-y-6 p-4 md:p-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            Rôles et permissions
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Configurez les permissions de chaque rôle.
          </p>
        </div>
        <button
          className="btn-primary flex items-center gap-2"
          onClick={openCreate}
        >
          <Plus size={16} /> Nouveau rôle
        </button>
      </div>

      {error !== null && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        <section className="flex h-[70vh] min-h-[24rem] max-h-[48rem] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="shrink-0 border-b border-slate-100 p-5 font-bold text-slate-900">
            Rôles
          </div>
          <div className="thin-scrollbar min-h-0 flex-1 divide-y divide-slate-100 overflow-y-auto">
            {roles.length === 0 && (
              <p className="p-5 text-sm text-slate-500">
                Aucun rôle disponible.
              </p>
            )}
            {roles.map((item) => (
              <div
                key={item.id}
                className={`group flex min-h-16 items-stretch justify-between transition-colors ${
                  selected?.id === item.id
                    ? "bg-blue-50 hover:bg-blue-100"
                    : "hover:bg-slate-50"
                }`}
              >
                <button
                  type="button"
                  className="flex min-w-0 flex-1 flex-col justify-center px-4 py-3 text-left"
                  onClick={() => setSelected(item)}
                  aria-pressed={selected?.id === item.id}
                >
                  <span className="flex items-center gap-2">
                    <span className="font-semibold text-slate-900">
                      {item.libelle}
                    </span>
                    {item.systeme && (
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                        Système
                      </span>
                    )}
                  </span>
                  <span className="text-xs text-slate-400">{item.code}</span>
                </button>
                <div className="flex shrink-0 items-center gap-1 px-2">
                  <button
                    type="button"
                    className="rounded-lg p-2 text-slate-500 hover:bg-white hover:text-slate-900"
                    title={`Modifier ${item.libelle}`}
                    aria-label={`Modifier ${item.libelle}`}
                    onClick={() => openEdit(item)}
                  >
                    <Pencil size={16} />
                  </button>
                  {!item.systeme && (
                    <button
                      type="button"
                      className="rounded-lg p-2 text-red-600 hover:bg-red-50"
                      title={`Supprimer ${item.libelle}`}
                      aria-label={`Supprimer ${item.libelle}`}
                      onClick={() => setDeleting(item)}
                    >
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="flex h-[70vh] min-h-[24rem] max-h-[48rem] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="shrink-0 border-b border-slate-100 p-5">
            <div className="flex items-center gap-2 font-bold text-slate-900">
              <ShieldCheck size={18} />
              Permissions
            </div>
            <p className="mt-1 text-xs text-slate-500">
              {selected === null
                ? "Sélectionnez un rôle."
                : selected.systeme
                  ? "Rôle système : les changements sont réinitialisables aux valeurs par défaut."
                  : "Les changements sont appliqués immédiatement."}
            </p>
          </div>
          <div className="thin-scrollbar min-h-0 flex-1 divide-y divide-slate-100 overflow-y-auto">
            {permissions.length === 0 && (
              <p className="p-5 text-sm text-slate-500">
                Aucune permission à afficher.
              </p>
            )}
            {permissions.map((permission) => (
              <div
                key={permission.id}
                className="flex items-center justify-between gap-3 p-4 transition-colors hover:bg-slate-50"
              >
                <div>
                  <div className="text-sm font-semibold text-slate-800">
                    {permission.libelle}
                  </div>
                  <div className="text-xs text-slate-400">
                    {permission.personnalisee ? "Personnalisée" : "Par défaut"}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={permission.autorisee}
                    aria-label={`${permission.autorisee ? "Retirer" : "Accorder"} ${permission.libelle}`}
                    onChange={(event) =>
                      void changePermission(permission, event.target.checked)
                    }
                  />
                  {permission.personnalisee && (
                    <button
                      type="button"
                      className="text-xs text-slate-500 underline"
                      onClick={() => void restorePermission(permission)}
                    >
                      Défaut
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      <Modal
        open={creating || editing !== null}
        title={editing === null ? "Créer un rôle" : "Modifier le rôle"}
        onClose={() => {
          setCreating(false);
          setEditing(null);
        }}
        width="max-w-lg"
      >
        <form className="space-y-4" onSubmit={(event) => void submit(event)}>
          <TextField
            label="Code"
            value={form.code}
            onChange={(value) => setForm({ ...form, code: value })}
            required
            disabled={editing !== null}
            placeholder="Ex: MON_ROLE"
          />
          <TextField
            label="Libellé"
            value={form.libelle}
            onChange={(value) => setForm({ ...form, libelle: value })}
            required
            placeholder="Ex: Mon rôle personnalisé"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              className="btn-secondary"
              onClick={() => {
                setCreating(false);
                setEditing(null);
              }}
            >
              Annuler
            </button>
            <button className="btn-primary" disabled={saving}>
              Enregistrer
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={deleting !== null}
        message={`Supprimer le rôle ${deleting?.libelle ?? ""} ?`}
        confirmDisabled={saving}
        onCancel={() => setDeleting(null)}
        onConfirm={() => void confirmDelete()}
      />
    </div>
  );
}
