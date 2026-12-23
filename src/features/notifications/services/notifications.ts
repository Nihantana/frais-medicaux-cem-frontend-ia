import { apiService } from "../../../services/api";

export type AppNotification = {
	id: number;
	source: "FACTURE" | "SYSTEME";
	factureGlobaleId: number | null;
	mouvementId: number | null;
	portee: "INDIVIDUELLE" | "GLOBALE" | null;
	type: string;
	titre: string;
	message: string;
	luLe: string | null;
	createdAt: string;
	facture: { refSociale: string; statut: string } | null;
};

export function getNotifications(nonLues = false): Promise<AppNotification[]> {
	return apiService.get<AppNotification[]>(
		`/notifications${nonLues ? "?nonLues=true" : ""}`,
	);
}

export function countUnreadNotifications(): Promise<{ count: number }> {
	return apiService.get<{ count: number }>("/notifications/non-lues/count");
}

export function markNotificationRead(
	id: number,
	source: AppNotification["source"],
): Promise<void> {
	const route = source === "SYSTEME"
		? `/notifications/systeme/${id}/lue`
		: `/notifications/${id}/lue`;
	return apiService.patch<void>(route);
}

export function markAllNotificationsRead(): Promise<void> {
	return apiService.patch<void>("/notifications/lues");
}
