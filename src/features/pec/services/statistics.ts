import { api, apiRoutes } from "../../../services/api";

export type PecStatistics = {
  summary: { total: number; enAttente: number; validees: number; refusees: number; tauxValidation: number; delaiMoyenJours: number };
  byStatus: Array<{ label: string; count: number }>;
  byMonth: Array<{ label: string; count: number }>;
  byCreator: Array<{ label: string; count: number }>;
  byDecisionMaker: Array<{ label: string; count: number }>;
  byNature: Array<{ label: string; count: number }>;
  byService: Array<{ label: string; count: number }>;
};

export type PecStatisticsFilters = {
  from?: string;
  to?: string;
  statut?: string;
  naturePrestation?: string;
  servicePrestataire?: string;
};

function query(filters: PecStatisticsFilters): string {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => { if (value) params.set(key, value); });
  return params.toString();
}

export function getPecStatistics(filters: PecStatisticsFilters): Promise<PecStatistics> {
  const suffix = query(filters);
  return api.get<PecStatistics>(`${apiRoutes.attestationStatistics}${suffix ? `?${suffix}` : ""}`).then((response) => response.data);
}

export async function exportPecStatistics(filters: PecStatisticsFilters): Promise<Blob> {
  const suffix = query(filters);
  const response = await api.get<Blob>(`${apiRoutes.attestationStatisticsExport}${suffix ? `?${suffix}` : ""}`, { responseType: "blob" });
  return response.data;
}
