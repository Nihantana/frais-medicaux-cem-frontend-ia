import {
	useEffect,
	useId,
	useRef,
	useState,
	type ChangeEvent,
	type FormEvent,
} from "react";
import { Camera, Check, ImagePlus } from "lucide-react";
import { ImageThumb } from "../../../components/ui/ImageThumb";
import type { Beneficiary } from "../../../types/api";
import { IMAGE_ACCEPT, validateImageFile } from "../../../utils/image";

export function BeneficiaryCardForm({
	beneficiary,
	submitting,
	onSubmit,
	onCancel,
}: {
	beneficiary: Beneficiary;
	submitting: boolean;
	onSubmit: (image: File) => Promise<void>;
	onCancel: () => void;
}) {
	const inputId = useId();
	const [image, setImage] = useState<File | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [previewUrl, setPreviewUrl] = useState<string | null>(null);
	const previewUrlRef = useRef<string | null>(null);

	useEffect(() => {
		return () => {
			if (previewUrlRef.current) {
				URL.revokeObjectURL(previewUrlRef.current);
			}
		};
	}, []);

	function selectImage(event: ChangeEvent<HTMLInputElement>): void {
		const selected = event.target.files?.[0] ?? null;
		event.target.value = "";
		setError(null);
		if (!selected) return;

		const validationError = validateImageFile(selected);
		if (validationError) {
			if (previewUrlRef.current) {
				URL.revokeObjectURL(previewUrlRef.current);
				previewUrlRef.current = null;
			}
			setPreviewUrl(null);
			setImage(null);
			setError(validationError);
			return;
		}
		if (previewUrlRef.current) {
			URL.revokeObjectURL(previewUrlRef.current);
		}
		previewUrlRef.current = URL.createObjectURL(selected);
		setPreviewUrl(previewUrlRef.current);
		setImage(selected);
	}

	async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
		event.preventDefault();
		if (!image) {
			setError("Choisissez la photo de la carte sociale.");
			return;
		}
		await onSubmit(image);
	}

	const hasExistingCard = Boolean(beneficiary.carteSocialePath);

	return (
		<form className="space-y-5" onSubmit={(event) => void submit(event)}>
			<div className="flex items-center gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
				<div className="shrink-0 rounded-xl bg-white p-2 ring-1 ring-slate-200">
					<ImageThumb
						path={beneficiary.carteSocialePath}
						name={`${beneficiary.nom} ${beneficiary.prenom}`}
						familyMember={beneficiary}
						fit="contain"
						size={72}
					/>
				</div>
				<div className="min-w-0">
					<p className="font-semibold text-slate-900">
						{hasExistingCard ? "Carte sociale actuelle" : "Aucune carte sociale"}
					</p>
					<p className="mt-1 text-sm text-slate-600">
						{beneficiary.nom} {beneficiary.prenom}
					</p>
					<p className="font-mono text-xs text-slate-500">{beneficiary.idp}</p>
				</div>
			</div>

			<div className="space-y-3">
				<label
					htmlFor={inputId}
					className="flex min-h-28 cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white px-4 py-5 text-center transition hover:border-blue-400 hover:bg-blue-50/40 focus-within:ring-2 focus-within:ring-blue-600 focus-within:ring-offset-2"
				>
					<span className="flex size-10 items-center justify-center rounded-full bg-blue-50 text-blue-700">
						<ImagePlus size={20} />
					</span>
					<span className="mt-2 text-sm font-semibold text-slate-800">
						{image ? image.name : "Choisir une image"}
					</span>
					<span className="mt-1 text-xs text-slate-500">
						JPEG, PNG ou WEBP · 2 Mo maximum
					</span>
					<input
						id={inputId}
						type="file"
						accept={IMAGE_ACCEPT}
						onChange={selectImage}
						className="sr-only"
					/>
				</label>

				{error && (
					<p role="alert" className="text-sm text-red-700">
						{error}
					</p>
				)}

				{previewUrl && (
					<div className="flex justify-center rounded-xl border border-slate-200 bg-slate-50 p-3">
						<img
							src={previewUrl}
							alt="Aperçu de la nouvelle carte sociale"
							className="max-h-64 max-w-full rounded-lg border border-slate-200 bg-white object-contain"
						/>
					</div>
				)}
			</div>

			<div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
				<button
					type="button"
					className="btn-secondary"
					onClick={onCancel}
					disabled={submitting}
				>
					Annuler
				</button>
				<button
					type="submit"
					className="btn-primary"
					disabled={submitting || !image}
				>
					{submitting ? (
						<Camera size={16} className="animate-pulse" />
					) : (
						<Check size={16} />
					)}
					{submitting ? "Enregistrement…" : "Enregistrer la carte"}
				</button>
			</div>
		</form>
	);
}
