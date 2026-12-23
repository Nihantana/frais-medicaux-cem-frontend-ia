import {
	useEffect,
	useId,
	useLayoutEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, Search, X } from "lucide-react";
import type { Prestataire } from "../../types/prestataire";
import {
	calculatePopoverPosition,
	type PopoverPosition,
} from "./popoverPosition";

type Props = {
	options: Prestataire[];
	value: string;
	className?: string;
	isLocked?: boolean;
	onSelect: (prestataire: Prestataire) => void;
};

const POPOVER_WIDTH = 380;
const POPOVER_MAX_HEIGHT = 420;

export default function PrestataireDropdownCell({
	options,
	value,
	className = "",
	isLocked = false,
	onSelect,
}: Props) {
	const [open, setOpen] = useState(false);
	const [search, setSearch] = useState("");
	const [activeIndex, setActiveIndex] = useState(0);
	const [position, setPosition] = useState<PopoverPosition | null>(null);
	const triggerRef = useRef<HTMLButtonElement>(null);
	const panelRef = useRef<HTMLDivElement>(null);
	const searchRef = useRef<HTMLInputElement>(null);
	const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
	const listboxId = useId();

	const filteredOptions = useMemo(() => {
		const query = search.trim().toLocaleLowerCase("fr");
		if (!query) return options;
		return options.filter((option) =>
			`${option.nomEtablissement} ${option.localite}`
				.toLocaleLowerCase("fr")
				.includes(query),
		);
	}, [options, search]);

	const selectedPrestataire = options.find(
		(option) => option.nomEtablissement === value,
	);
	const selectedOptionIndex = options.findIndex(
		(option) => option.nomEtablissement === value,
	);
	const effectiveActiveIndex =
		filteredOptions.length === 0
			? -1
			: Math.min(activeIndex, filteredOptions.length - 1);

	function closeMenu(restoreFocus = false) {
		setOpen(false);
		setPosition(null);
		if (restoreFocus) {
			window.requestAnimationFrame(() => {
				triggerRef.current?.focus({ preventScroll: true });
			});
		}
	}

	function openMenu() {
		if (isLocked || !triggerRef.current) return;
		setSearch("");
		setActiveIndex(selectedOptionIndex >= 0 ? selectedOptionIndex : 0);
		setPosition(
			calculatePopoverPosition(
				triggerRef.current.getBoundingClientRect(),
				POPOVER_MAX_HEIGHT,
				POPOVER_WIDTH,
				POPOVER_MAX_HEIGHT,
			),
		);
		setOpen(true);
	}

	function toggleMenu() {
		if (open) {
			closeMenu();
		} else {
			openMenu();
		}
	}

	function selectPrestataire(prestataire: Prestataire) {
		onSelect(prestataire);
		setSearch("");
		closeMenu(true);
	}

	useLayoutEffect(() => {
		if (!open) return;

		const updatePosition = () => {
			const trigger = triggerRef.current;
			if (!trigger) return;
			setPosition(
				calculatePopoverPosition(
					trigger.getBoundingClientRect(),
					panelRef.current?.getBoundingClientRect().height ??
						POPOVER_MAX_HEIGHT,
					POPOVER_WIDTH,
					POPOVER_MAX_HEIGHT,
				),
			);
		};

		updatePosition();
		window.addEventListener("resize", updatePosition);
		document.addEventListener("scroll", updatePosition, true);
		return () => {
			window.removeEventListener("resize", updatePosition);
			document.removeEventListener("scroll", updatePosition, true);
		};
	}, [open, filteredOptions.length]);

	useEffect(() => {
		if (!open) return;
		const closeOnOutsidePointer = (event: PointerEvent) => {
			const target = event.target;
			if (
				target instanceof Node &&
				!triggerRef.current?.contains(target) &&
				!panelRef.current?.contains(target)
			) {
				closeMenu();
			}
		};
		document.addEventListener("pointerdown", closeOnOutsidePointer);
		return () =>
			document.removeEventListener("pointerdown", closeOnOutsidePointer);
	}, [open]);

	useEffect(() => {
		if (!open || effectiveActiveIndex < 0) return;
		optionRefs.current[effectiveActiveIndex]?.scrollIntoView({
			block: "nearest",
		});
	}, [effectiveActiveIndex, open]);

	function handleSearchKeyDown(
		event: React.KeyboardEvent<HTMLInputElement>,
	) {
		if (event.key === "ArrowDown" && filteredOptions.length > 0) {
			event.preventDefault();
			setActiveIndex((current) =>
				Math.min(current + 1, filteredOptions.length - 1),
			);
		} else if (event.key === "ArrowUp" && filteredOptions.length > 0) {
			event.preventDefault();
			setActiveIndex((current) => Math.max(current - 1, 0));
		} else if (event.key === "Enter" && effectiveActiveIndex >= 0) {
			event.preventDefault();
			selectPrestataire(filteredOptions[effectiveActiveIndex]);
		} else if (event.key === "Escape") {
			event.preventDefault();
			closeMenu(true);
		}
	}

	return (
		<td
			data-editable-cell="true"
			data-editable-cell-locked={isLocked ? "true" : undefined}
			className={`relative px-2 py-2 ${className} ${isLocked ? "cursor-not-allowed bg-slate-100 text-slate-400" : ""}`}
		>
			<button
				ref={triggerRef}
				type="button"
				disabled={isLocked}
				className={`flex w-full items-center justify-between gap-2 rounded-md border px-2 py-1.5 text-left text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-200 disabled:cursor-not-allowed ${
					open
						? "border-red-300 bg-red-50 text-slate-900"
						: "border-transparent text-slate-700 hover:border-red-100 hover:bg-red-50/60"
				}`}
				title={value || "Choisir un établissement"}
				aria-label={`Établissement : ${value || "à choisir"}`}
				aria-haspopup="listbox"
				aria-expanded={open}
				onClick={toggleMenu}
			>
				<span className="min-w-0 flex-1">
					<span className="block truncate">
						{value || "Choisir un établissement"}
					</span>
					{selectedPrestataire?.localite && (
						<span className="block truncate text-[11px] font-normal text-slate-500">
							{selectedPrestataire.localite}
						</span>
					)}
				</span>
				<ChevronDown
					size={15}
					className={`shrink-0 text-slate-500 transition-transform ${
						open ? "rotate-180 text-red-600" : ""
					}`}
					aria-hidden="true"
				/>
			</button>

			{open &&
				position &&
				createPortal(
					<div
						ref={panelRef}
						className="fixed z-50 flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white text-slate-800 shadow-2xl ring-1 ring-slate-900/10"
						style={{
							top: position.top,
							left: position.left,
							width: position.width,
							maxHeight: position.maxHeight,
						}}
						onClick={(event) => event.stopPropagation()}
					>
						<div className="flex items-start justify-between gap-3 border-b border-slate-100 bg-slate-50 px-4 py-3">
							<div className="min-w-0">
								<p className="truncate text-sm font-bold text-slate-900">
									Choisir un établissement
								</p>
								<p className="mt-0.5 text-xs text-slate-500">
									{filteredOptions.length} résultat
									{filteredOptions.length === 1 ? "" : "s"}
								</p>
							</div>
							<button
								type="button"
								className="shrink-0 rounded-md p-1 text-slate-500 transition hover:bg-slate-200 hover:text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-200"
								aria-label="Fermer la liste"
								onClick={() => closeMenu(true)}
							>
								<X size={16} />
							</button>
						</div>

						<label className="mx-3 my-2 flex shrink-0 items-center gap-2 rounded-lg border border-slate-300 px-3 focus-within:border-red-300 focus-within:ring-2 focus-within:ring-red-100">
							<Search size={15} className="shrink-0 text-slate-400" />
							<input
								ref={searchRef}
								autoFocus
								role="combobox"
								aria-label="Rechercher un établissement"
								aria-autocomplete="list"
								aria-expanded="true"
								aria-controls={listboxId}
								aria-activedescendant={
									effectiveActiveIndex >= 0
										? `${listboxId}-option-${effectiveActiveIndex}`
										: undefined
								}
								type="search"
								value={search}
								placeholder="Nom ou localité…"
								className="min-w-0 flex-1 py-2 text-sm outline-none"
								onChange={(event) => {
									setSearch(event.target.value);
									setActiveIndex(0);
								}}
								onKeyDown={handleSearchKeyDown}
							/>
							{search && (
								<button
									type="button"
									className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
									aria-label="Effacer la recherche"
									onClick={() => {
										setSearch("");
										setActiveIndex(0);
										searchRef.current?.focus();
									}}
								>
									<X size={14} />
								</button>
							)}
						</label>

						<ul
							id={listboxId}
							role="listbox"
							aria-label="Établissements disponibles"
							className="min-h-0 flex-1 overflow-y-auto px-2 pb-2"
						>
							{filteredOptions.length > 0 ? (
								filteredOptions.map((option, index) => {
									const isSelected =
										option.nomEtablissement === value;
									const isActive = index === effectiveActiveIndex;
									return (
										<li key={option.id}>
											<button
												ref={(element) => {
													optionRefs.current[index] = element;
												}}
												id={`${listboxId}-option-${index}`}
												type="button"
												role="option"
												aria-selected={isSelected}
												className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition ${
													isActive
														? "bg-red-50 text-slate-900"
														: "text-slate-700 hover:bg-slate-50"
												}`}
												onMouseEnter={() =>
													setActiveIndex(index)
												}
												onClick={() =>
													selectPrestataire(option)
												}
											>
												<span className="min-w-0 flex-1">
													<span className="block truncate text-sm font-semibold">
														{option.nomEtablissement}
													</span>
													<span className="mt-0.5 block truncate text-xs text-slate-500">
														{option.localite}
													</span>
												</span>
												{isSelected && (
													<Check
														size={16}
														className="shrink-0 text-emerald-600"
														aria-hidden="true"
													/>
												)}
											</button>
										</li>
									);
								})
							) : (
								<li className="px-3 py-8 text-center">
									<p className="text-sm font-semibold text-slate-700">
										Aucun établissement trouvé
									</p>
									<p className="mt-1 text-xs text-slate-500">
										Essayez avec un autre nom ou une localité.
									</p>
								</li>
							)}
						</ul>

						<div className="shrink-0 border-t border-slate-100 bg-slate-50 px-4 py-2 text-[11px] text-slate-500">
							↑ ↓ naviguer · Entrée sélectionner · Échap fermer
						</div>
					</div>,
					document.body,
				)}
		</td>
	);
}
