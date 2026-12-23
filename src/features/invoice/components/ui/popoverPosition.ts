export type PopoverPosition = {
	top: number;
	left: number;
	width: number;
	maxHeight: number;
};

const VIEWPORT_MARGIN = 12;

export function calculatePopoverPosition(
	anchor: DOMRect,
	panelHeight: number,
	preferredWidth: number,
	maxPanelHeight: number,
): PopoverPosition {
	const width = Math.min(
		preferredWidth,
		window.innerWidth - VIEWPORT_MARGIN * 2,
	);
	const left = Math.max(
		VIEWPORT_MARGIN,
		Math.min(
			anchor.left + (anchor.width - width) / 2,
			window.innerWidth - width - VIEWPORT_MARGIN,
		),
	);
	const spaceBelow = window.innerHeight - anchor.bottom - VIEWPORT_MARGIN * 2;
	const spaceAbove = anchor.top - VIEWPORT_MARGIN * 2;
	const opensAbove =
		spaceBelow < Math.min(panelHeight, maxPanelHeight) &&
		spaceAbove > spaceBelow;
	const availableSpace = Math.max(
		80,
		opensAbove ? spaceAbove : spaceBelow,
	);
	const maxHeight = Math.min(maxPanelHeight, availableSpace);
	const visibleHeight = Math.min(panelHeight, maxHeight);
	const top = opensAbove
		? Math.max(
				VIEWPORT_MARGIN,
				anchor.top - visibleHeight - VIEWPORT_MARGIN / 2,
			)
		: Math.min(
				anchor.bottom + VIEWPORT_MARGIN / 2,
				window.innerHeight - visibleHeight - VIEWPORT_MARGIN,
			);

	return { top, left, width, maxHeight };
}
