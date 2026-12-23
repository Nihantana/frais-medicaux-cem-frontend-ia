import { io } from "socket.io-client";
import { API_BASE_URL } from "../../../services/api";
import { getKeycloakAccessToken } from "../../auth/services/keycloak";

export type FactureActualisee = {
	factureId: number;
	statut: string;
};

export async function suivreFacturesActualisees(
	onActualisation: (facture: FactureActualisee) => void,
	onError: (error: Error) => void,
	onConnectionChange: (connected: boolean) => void,
): Promise<() => void> {
	const socket = io(`${API_BASE_URL.replace(/\/+$/, "")}/factures`, {
		auth: (callback) => {
			void getKeycloakAccessToken()
				.then((token) => callback({ token }))
				.catch((cause: unknown) => {
					onError(
						cause instanceof Error
							? cause
							: new Error("Le jeton de connexion est indisponible."),
					);
					callback({ token: "" });
				});
		},
		transports: ["websocket"],
	});

	socket.on("connect", () => onConnectionChange(true));
	socket.on("disconnect", () => onConnectionChange(false));
	socket.on("connect_error", (cause: Error) => {
		onConnectionChange(false);
		onError(cause);
	});
	socket.on("facture:actualisee", (facture: FactureActualisee) => {
		if (
			Number.isSafeInteger(facture?.factureId)
			&& facture.factureId > 0
			&& typeof facture.statut === "string"
		) {
			onActualisation(facture);
		}
	});

	return () => socket.disconnect();
}
