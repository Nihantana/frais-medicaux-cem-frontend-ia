import { apiRoutes, apiService } from "./api";

export type ActeImportStatut = "A_IMPORTER" | "DEJA_PRESENT" | "BLOQUE";

export interface ActeImportPreviewRow {
  ligneExcel: number;
  categorie: string;
  code: string;
  nomActe: string;
  listeLibelle: string;
  regime: string;
  plafondParActe: string;
  plafondParAn: string;
  porteeAnnuelle: string;
  statut: ActeImportStatut;
  erreurs: string[];
}

export interface ActeImportPreview {
  sha256: string;
  nomFichier: string;
  dateEffet: string;
  resume: {
    total: number;
    aImporter: number;
    dejaPresents: number;
    bloques: number;
    categoriesACreer: number;
    plafondsACreer: number;
  };
  categories: Array<{ nom: string; statut: "A_CREER" | "DEJA_PRESENT" }>;
  lignes: ActeImportPreviewRow[];
}

export interface ActeImportResult {
  sha256: string;
  categoriesCreees: number;
  actesCrees: number;
  plafondsCrees: number;
  dejaPresents: number;
}

function formData(file: File, sha256?: string, dateEffet?: string): FormData {
  const body = new FormData();
  body.append("fichier", file);
  if (sha256) body.append("sha256", sha256);
  if (dateEffet) body.append("dateEffet", dateEffet);
  return body;
}

export function previewActeImport(file: File): Promise<ActeImportPreview> {
  return apiService.post<ActeImportPreview>(
    apiRoutes.acteImportPreview,
    formData(file),
  );
}

export function applyActeImport(
  file: File,
  sha256: string,
  dateEffet: string,
): Promise<ActeImportResult> {
  return apiService.post<ActeImportResult>(
    apiRoutes.acteImportApply,
    formData(file, sha256, dateEffet),
  );
}
