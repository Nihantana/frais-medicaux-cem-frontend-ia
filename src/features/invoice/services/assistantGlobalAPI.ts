import { apiService } from "../../../services/api";

export type ReponseAssistantGlobal = { reponse: string; sources: string[]; avertissement: string };

export const questionnerAssistantGlobal = (
	question: string,
	fichier?: File | null,
) => {
	if (!fichier) {
		return apiService.post<ReponseAssistantGlobal>("/assistant/question", { question });
	}

	const donnees = new FormData();
	donnees.append("question", question);
	donnees.append("fichier", fichier);
	return apiService.post<ReponseAssistantGlobal>("/assistant/question-fichier", donnees);
};
