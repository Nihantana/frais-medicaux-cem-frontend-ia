import { apiRoutes, apiService } from "./api";

export type BeneficiaryImportRowStatus =
  | "A_IMPORTER"
  | "DEJA_PRESENT"
  | "BLOQUE";

export type BeneficiaryImportPhotoStatus =
  | "TROUVEE"
  | "ABSENTE"
  | "NOM_ABSENT"
  | "AMBIGUE";

export interface BeneficiaryImportPreviewRow {
  ligneExcel: number;
  idp: string;
  nom: string;
  prenom: string;
  codeFamille: string;
  matricule: number | null;
  nomAgent: string;
  fonction: string;
  direction: string;
  serviceAgence: string;
  dateNaissance: string;
  sexe: string;
  observation: string;
  nomSurLaPhoto: string;
  photo: BeneficiaryImportPhotoStatus;
  statut: BeneficiaryImportRowStatus;
  erreurs: string[];
}

export interface BeneficiaryImportPreview {
  sha256: string;
  nomFichier: string;
  resume: {
    total: number;
    aImporter: number;
    dejaPresents: number;
    bloques: number;
    photosTrouvees: number;
    photosAAssocier: number;
    observationsAAssocier: number;
  };
  lignes: BeneficiaryImportPreviewRow[];
}

export interface BeneficiaryImportResult {
  sha256: string;
  crees: number;
  dejaPresents: number;
  photosAssociees: number;
  observationsMisesAJour: number;
}

function formData(file: File, sha256?: string): FormData {
  const body = new FormData();
  body.append("fichier", file);
  if (sha256) body.append("sha256", sha256);
  return body;
}

export function previewBeneficiaryImport(
  file: File,
): Promise<BeneficiaryImportPreview> {
  return apiService.post<BeneficiaryImportPreview>(
    apiRoutes.beneficiaryImportPreview,
    formData(file),
  );
}

export function applyBeneficiaryImport(
  file: File,
  sha256: string,
): Promise<BeneficiaryImportResult> {
  return apiService.post<BeneficiaryImportResult>(
    apiRoutes.beneficiaryImportApply,
    formData(file, sha256),
  );
}
