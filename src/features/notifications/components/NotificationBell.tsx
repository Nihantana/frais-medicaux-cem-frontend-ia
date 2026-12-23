import { useEffect, useState } from "react";
import { Bell, CheckCheck } from "lucide-react";
import {
	countUnreadNotifications,
	getNotifications,
	markAllNotificationsRead,
	markNotificationRead,
	type AppNotification,
} from "../services/notifications";

function formatDate(value: string): string {
	const date = new Date(String(value ?? ""));
	if (Number.isNaN(date.getTime())) return "Date inconnue";
	return new Intl.DateTimeFormat("fr-FR", {
		day: "2-digit",
		month: "2-digit",
		year: "numeric",
		hour: "2-digit",
		minute: "2-digit",
	}).format(date);
}

export default function NotificationBell() {
	const [open, setOpen] = useState(false);
	const [count, setCount] = useState(0);
	const [items, setItems] = useState<AppNotification[]>([]);
	const [error, setError] = useState<string | null>(null);

	function appliquerNotifications(value: unknown): void {
		if (!Array.isArray(value)) {
			setItems([]);
			setError("Format de notifications invalide.");
			return;
		}
		setItems(value.filter((item): item is AppNotification => (
			typeof item === "object" &&
			item !== null &&
			typeof (item as AppNotification).id === "number" &&
			typeof (item as AppNotification).titre === "string" &&
			typeof (item as AppNotification).message === "string"
		)));
	}

	useEffect(() => {
		let actif = true;
		const actualiser = async () => {
			try {
				const [resultat, notifications] = await Promise.all([
					countUnreadNotifications(),
					open ? getNotifications(true) : Promise.resolve(null),
				]);
				if (!actif) return;
				setCount(resultat.count);
				if (notifications !== null) appliquerNotifications(notifications);
				setError(null);
			} catch {
				if (actif) setError("Les notifications sont temporairement indisponibles.");
			}
		};
		void actualiser();
		const intervalle = window.setInterval(() => void actualiser(), 10000);
		return () => {
			actif = false;
			window.clearInterval(intervalle);
		};
	}, [open]);

	async function basculer(): Promise<void> {
		const prochainEtat = !open;
		setOpen(prochainEtat);
		if (!prochainEtat) return;
		try {
			appliquerNotifications(await getNotifications(true));
			setError(null);
		} catch {
			setError("Impossible de charger les notifications.");
		}
	}

	async function lire(notification: AppNotification): Promise<void> {
		if (!notification.luLe) {
			try {
				await markNotificationRead(notification.id, notification.source);
				setCount((valeur) => Math.max(0, valeur - 1));
				setItems((courantes) => courantes.filter(
					(item) => item.id !== notification.id || item.source !== notification.source,
				));
				setError(null);
			} catch {
				setError("Impossible de marquer la notification comme lue.");
			}
		}
	}

	async function toutLire(): Promise<void> {
		try {
			await markAllNotificationsRead();
			setItems([]);
			setCount(0);
			setError(null);
		} catch {
			setError("Impossible de marquer les notifications comme lues.");
		}
	}

	return (
		<div className="relative">
			<button
				type="button"
				className="relative rounded-xl p-2.5 text-slate-500 hover:bg-slate-100"
				onClick={() => void basculer()}
				aria-label="Notifications"
			>
				<Bell size={19} />
				{count > 0 && (
					<span className="absolute -right-1 -top-1 min-w-5 rounded-full bg-red-600 px-1 text-center text-[10px] font-bold text-white">
						{count > 99 ? "99+" : count}
					</span>
				)}
			</button>
			{open && (
				<div className="absolute right-0 top-12 z-50 w-96 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
					<div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
						<div className="font-bold text-slate-900">Notifications</div>
						<button type="button" className="text-xs font-semibold text-red-600" onClick={() => void toutLire()}>
							<CheckCheck size={15} className="mr-1 inline" />Tout lire
						</button>
					</div>
					<div className="max-h-96 overflow-y-auto">
						{error !== null ? (
							<div className="px-4 py-4 text-center text-sm text-red-600">{error}</div>
						) : items.length === 0 ? (
							<div className="px-4 py-8 text-center text-sm text-slate-500">Aucune notification non lue.</div>
						) : items.map((notification) => (
							<button
								type="button"
								key={`${notification.source}-${notification.id}`}
								className="block w-full border-b border-slate-100 px-4 py-3 text-left hover:bg-slate-50"
								onClick={() => void lire(notification)}
							>
								<div className="text-sm font-bold text-slate-900">{notification.titre}</div>
								<div className="mt-1 text-xs text-slate-600">{notification.message}</div>
								<div className="mt-2 text-[10px] text-slate-400">{formatDate(notification.createdAt)}</div>
							</button>
						))}
					</div>
				</div>
			)}
		</div>
	);
}
