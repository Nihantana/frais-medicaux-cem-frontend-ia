import { apiRoutes, apiService } from "./api";

export type OrganizationalImportRowStatus =
  | "A_CREER"
  | "DEJA_PRESENTE"
  | "BLOQUE";

export interface DirectionImportPreviewRow {
  ligneExcel: number;
  codeDirection: string;
  nomDirection: string;
  statut: OrganizationalImportRowStatus;
  erreurs: string[];
}

export interface ServiceImportPreviewRow {
  ligneExcel: number;
  codeService: string;
  nomService: string;
  codeDirection: string;
  statut: OrganizationalImportRowStatus;
  erreurs: string[];
}

export interface OrganizationalImportSheetPreview<Row> {
  total: number;
  aCreer: number;
  dejaPresentes: number;
  bloques: number;
  lignes: Row[];
}

export interface OrganizationalStructureImportPreview {
  sha256: string;
  nomFichier: string;
  directions: OrganizationalImportSheetPreview<DirectionImportPreviewRow>;
  services: OrganizationalImportSheetPreview<ServiceImportPreviewRow>;
}

export interface OrganizationalStructureImportResult {
  sha256: string;
  directionsCreees: number;
  directionsDejaPresentes: number;
  servicesCrees: number;
  servicesDejaPresents: number;
}

function formData(file: File, sha256?: string): FormData {
  const body = new FormData();
  body.append("fichier", file);
  if (sha256) body.append("sha256", sha256);
  return body;
}

export function previewOrganizationalStructureImport(
  file: File,
): Promise<OrganizationalStructureImportPreview> {
  return apiService.post<OrganizationalStructureImportPreview>(
    apiRoutes.organizationalStructureImportPreview,
    formData(file),
  );
}

export function applyOrganizationalStructureImport(
  file: File,
  sha256: string,
): Promise<OrganizationalStructureImportResult> {
  return apiService.post<OrganizationalStructureImportResult>(
    apiRoutes.organizationalStructureImportApply,
    formData(file, sha256),
  );
}
