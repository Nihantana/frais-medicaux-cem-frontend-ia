import { api, apiService, imageFormData } from "../../../services/api";
import type { User } from "../../../types/auth";

export type LoginResponse = { accessToken: string; user: User };

export async function login(email: string, password: string): Promise<LoginResponse> {
  return apiService.post<LoginResponse>("/auth/login", { email, password });
}

export async function changePassword(currentPassword: string, newPassword: string): Promise<void> {
  await apiService.patch<void>("/auth/me/password", {
    motDePasseActuel: currentPassword,
    nouveauMotDePasse: newPassword,
  });
}

export async function fetchMe(): Promise<User> {
  return apiService.get<User>("/auth/me");
}

export async function fetchMyPermissions(): Promise<string[]> {
  return apiService.get<string[]>("/auth/me/permissions");
}

export async function updateProfile(nom: string): Promise<User> {
  return apiService.patch<User>("/auth/me", { nom });
}

export async function uploadProfilePhoto(image: File): Promise<User> {
  return apiService.patch<User>(
    "/auth/me/photo",
    imageFormData({}, image),
  );
}

export async function fetchProfilePhoto(): Promise<Blob> {
  const response = await api.get<Blob>("/auth/me/photo", {
    responseType: "blob",
  });
  return response.data;
}
