import { apiRoutes, apiService } from "./api";

export type AgentImportRowStatus = "A_IMPORTER" | "DEJA_PRESENT" | "BLOQUE";

export interface AgentImportPreviewRow {
  ligneExcel: number;
  matricule: number | null;
  nom: string;
  prenom: string;
  fonction: string;
  statutPEC: string;
  sexe: string;
  categorie: string;
  backOfficeFrontOffice: string;
  codeDirection: string;
  direction: string;
  codeServiceAgence: string;
  serviceAgence: string;
  dateNaissance: string;
  dateEntree: string;
  email: string;
  observation: string;
  statut: AgentImportRowStatus;
  erreurs: string[];
}

export interface AgentImportPreview {
  sha256: string;
  nomFichier: string;
  resume: {
    total: number;
    aImporter: number;
    dejaPresents: number;
    bloques: number;
  };
  lignes: AgentImportPreviewRow[];
}

export interface AgentImportResult {
  sha256: string;
  crees: number;
  dejaPresents: number;
}

function formData(file: File, sha256?: string): FormData {
  const body = new FormData();
  body.append("fichier", file);
  if (sha256) body.append("sha256", sha256);
  return body;
}

export function previewAgentImport(file: File): Promise<AgentImportPreview> {
  return apiService.post<AgentImportPreview>(
    apiRoutes.agentImportPreview,
    formData(file),
  );
}

export function applyAgentImport(
  file: File,
  sha256: string,
): Promise<AgentImportResult> {
  return apiService.post<AgentImportResult>(
    apiRoutes.agentImportApply,
    formData(file, sha256),
  );
}
