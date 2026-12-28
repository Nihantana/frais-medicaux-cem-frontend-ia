import { apiRoutes, apiService } from "./api";

export type ProviderImportRowStatus = "A_IMPORTER" | "DEJA_PRESENT" | "BLOQUE";

export interface ProviderImportPreviewRow {
  ligneExcel: number;
  nom: string;
  adresse: string;
  nif: string;
  nstat: string;
  localite: string;
  categorie: string;
  actePrestation: string;
  statutPrestataire: string;
  dateDebutConvention: string;
  dateFinConvention: string;
  statut: ProviderImportRowStatus;
  erreurs: string[];
}

export interface ProviderImportPreview {
  sha256: string;
  nomFichier: string;
  referentiels: {
    localites: ProviderImportReferenceSummary;
    categories: ProviderImportReferenceSummary;
  };
  resume: {
    total: number;
    aImporter: number;
    dejaPresents: number;
    bloques: number;
  };
  lignes: ProviderImportPreviewRow[];
}

export interface ProviderImportReferenceSummary {
  total: number;
  aCreer: number;
  dejaPresentes: number;
}

export interface ProviderImportResult {
  sha256: string;
  crees: number;
  dejaPresents: number;
  localitesCreees: number;
  categoriesCreees: number;
}

function formData(file: File, sha256?: string): FormData {
  const body = new FormData();
  body.append("fichier", file);
  if (sha256) body.append("sha256", sha256);
  return body;
}

export function previewProviderImport(
  file: File,
): Promise<ProviderImportPreview> {
  return apiService.post<ProviderImportPreview>(
    apiRoutes.providerImportPreview,
    formData(file),
  );
}

export function applyProviderImport(
  file: File,
  sha256: string,
): Promise<ProviderImportResult> {
  return apiService.post<ProviderImportResult>(
    apiRoutes.providerImportApply,
    formData(file, sha256),
  );
}
