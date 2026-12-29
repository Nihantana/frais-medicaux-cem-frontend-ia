import { BarChart3, CheckCircle2, Clock3, Download, FileX2, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { ErrorBlock, LoadingState, PageHeader } from "../components/ui";
import { exportPecStatistics, getPecStatistics, type PecStatistics, type PecStatisticsFilters } from "../features/pec/services/statistics";

const empty: PecStatistics = { summary: { total: 0, enAttente: 0, validees: 0, refusees: 0, tauxValidation: 0, delaiMoyenJours: 0 }, byStatus: [], byMonth: [], byCreator: [], byDecisionMaker: [], byNature: [], byService: [] };

export default function PecStatisticsPage() {
  const [filters, setFilters] = useState<PecStatisticsFilters>({});
  const [stats, setStats] = useState<PecStatistics>(empty);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => { setLoading(true); setError(null); try { setStats(await getPecStatistics(filters)); } catch (cause) { setError(cause instanceof Error ? cause.message : "Impossible de charger les statistiques."); } finally { setLoading(false); } }, [filters]);
  useEffect(() => { void load(); }, [load]);
  const download = async () => { const blob = await exportPecStatistics(filters); const url = URL.createObjectURL(blob); const link = document.createElement("a"); link.href = url; link.download = "statistiques-prises-en-charge.xlsx"; link.click(); URL.revokeObjectURL(url); };
  const maxMonth = useMemo(() => Math.max(1, ...stats.byMonth.map((item) => item.count)), [stats.byMonth]);
  return <div className="space-y-6">
    <PageHeader title="Statistiques des prises en charge" description="Suivez les créations, décisions et délais de traitement des prises en charge." actions={<><button className="btn-secondary" onClick={() => void load()}><RefreshCw size={16} /> Actualiser</button><button className="btn-primary" onClick={() => void download()}><Download size={16} /> Exporter Excel</button></>} />
    <section className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 md:grid-cols-3 lg:grid-cols-6">
      <label className="text-xs font-bold text-slate-500">Du<input type="date" className="field mt-1" value={filters.from ?? ""} onChange={(e) => setFilters({ ...filters, from: e.target.value })} /></label>
      <label className="text-xs font-bold text-slate-500">Au<input type="date" className="field mt-1" value={filters.to ?? ""} onChange={(e) => setFilters({ ...filters, to: e.target.value })} /></label>
      <label className="text-xs font-bold text-slate-500">Statut<select className="field mt-1" value={filters.statut ?? ""} onChange={(e) => setFilters({ ...filters, statut: e.target.value })}><option value="">Tous</option><option value="EN_ATTENTE">En attente</option><option value="VALIDEE">Validée</option><option value="REFUSEE">Refusée</option></select></label>
      <label className="text-xs font-bold text-slate-500">Nature<input className="field mt-1" placeholder="Toutes" value={filters.naturePrestation ?? ""} onChange={(e) => setFilters({ ...filters, naturePrestation: e.target.value })} /></label>
      <label className="text-xs font-bold text-slate-500">Service<input className="field mt-1" placeholder="Tous" value={filters.servicePrestataire ?? ""} onChange={(e) => setFilters({ ...filters, servicePrestataire: e.target.value })} /></label>
      <button className="btn-secondary self-end" onClick={() => setFilters({})}>Réinitialiser</button>
    </section>
    {loading ? <LoadingState message="Chargement des statistiques..." /> : error ? <ErrorBlock message={error} /> : <>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4"><Kpi icon={<BarChart3 />} label="Total" value={stats.summary.total} tone="blue" /><Kpi icon={<Clock3 />} label="En attente" value={stats.summary.enAttente} tone="amber" /><Kpi icon={<CheckCircle2 />} label="Validées" value={stats.summary.validees} tone="emerald" /><Kpi icon={<FileX2 />} label="Refusées" value={stats.summary.refusees} tone="red" /></div>
      <div className="grid gap-5 xl:grid-cols-[1.4fr_1fr]"><section className="rounded-2xl border border-slate-200 bg-white p-5"><h2 className="font-extrabold text-slate-900">Évolution mensuelle</h2><div className="mt-6 flex h-56 items-end gap-3">{stats.byMonth.length === 0 ? <p className="m-auto text-sm text-slate-500">Aucune donnée disponible.</p> : stats.byMonth.map((item) => <div key={item.label} className="flex h-full min-w-0 flex-1 flex-col justify-end"><div className="rounded-t-lg bg-gradient-to-t from-red-600 to-red-400" style={{ height: `${Math.max(5, item.count / maxMonth * 100)}%` }} title={`${item.count} prise(s)`} /><span className="mt-2 truncate text-center text-[11px] text-slate-500">{item.label}</span></div>)}</div></section><section className="rounded-2xl border border-slate-200 bg-white p-5"><h2 className="font-extrabold text-slate-900">Indicateurs de traitement</h2><Metric label="Taux de validation" value={`${stats.summary.tauxValidation} %`} /><Metric label="Délai moyen" value={`${stats.summary.delaiMoyenJours} jour(s)`} /><Metric label="Décisions enregistrées" value={String(stats.summary.validees + stats.summary.refusees)} /></section></div>
      <div className="grid gap-5 lg:grid-cols-3"><Ranking title="Par nature" rows={stats.byNature} /><Ranking title="Par créateur" rows={stats.byCreator} /><Ranking title="Par décideur" rows={stats.byDecisionMaker} /></div>
    </>}
  </div>;
}

function Kpi({ icon, label, value, tone }: { icon: ReactNode; label: string; value: number; tone: string }) { return <section className="rounded-2xl border border-slate-200 bg-white p-5"><div className={`flex h-10 w-10 items-center justify-center rounded-xl ${tone === "red" ? "bg-red-50 text-red-600" : tone === "emerald" ? "bg-emerald-50 text-emerald-600" : tone === "amber" ? "bg-amber-50 text-amber-600" : "bg-blue-50 text-blue-600"}`}>{icon}</div><p className="mt-4 text-3xl font-black text-slate-900">{value}</p><p className="mt-1 text-sm font-semibold text-slate-500">{label}</p></section>; }
function Metric({ label, value }: { label: string; value: string }) { return <div className="mt-5 flex items-center justify-between border-b border-slate-100 pb-4 text-sm"><span className="text-slate-500">{label}</span><strong className="text-lg text-slate-900">{value}</strong></div>; }
function Ranking({ title, rows }: { title: string; rows: Array<{ label: string; count: number }> }) { return <section className="rounded-2xl border border-slate-200 bg-white p-5"><h2 className="font-extrabold text-slate-900">{title}</h2><div className="mt-4 space-y-3">{rows.slice(0, 6).map((row) => <div key={row.label} className="flex items-center justify-between gap-3 text-sm"><span className="truncate text-slate-600">{row.label}</span><span className="rounded-full bg-slate-100 px-2.5 py-1 font-bold text-slate-700">{row.count}</span></div>)}{rows.length === 0 && <p className="text-sm text-slate-500">Aucune donnée.</p>}</div></section>; }
