import { apiRoutes, apiService } from "./api";

export type AgentCategoryImportRowStatus = "A_CREER" | "DEJA_PRESENTE";

export interface AgentCategoryImportRow {
  ligneExcel: number;
  codeCategory: string;
  statut: AgentCategoryImportRowStatus;
}

export interface AgentCategoryImportPreview {
  sha256: string;
  nomFichier: string;
  total: number;
  aCreer: number;
  dejaPresentes: number;
  lignes: AgentCategoryImportRow[];
}

export interface AgentCategoryImportResult {
  sha256: string;
  total: number;
  creees: number;
  dejaPresentes: number;
}

function formData(file: File, sha256?: string): FormData {
  const body = new FormData();
  body.append("fichier", file);
  if (sha256) body.append("sha256", sha256);
  return body;
}

export function previewAgentCategoryImport(
  file: File,
): Promise<AgentCategoryImportPreview> {
  return apiService.post<AgentCategoryImportPreview>(
    apiRoutes.agentCategoryImportPreview,
    formData(file),
  );
}

export function applyAgentCategoryImport(
  file: File,
  sha256: string,
): Promise<AgentCategoryImportResult> {
  return apiService.post<AgentCategoryImportResult>(
    apiRoutes.agentCategoryImportApply,
    formData(file, sha256),
  );
}
