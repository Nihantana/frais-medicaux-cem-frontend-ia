export function focusAdjacentEditableCell(
	element: HTMLElement,
	direction: 1 | -1,
): boolean {
	const currentCell = element.closest<HTMLElement>('[data-editable-cell="true"]');
	const row = currentCell?.closest("tr");
	if (!currentCell || !row) return false;

	const cells = Array.from(
		row.querySelectorAll<HTMLElement>('[data-editable-cell="true"]'),
	).filter((cell) => cell.dataset.editableCellLocked !== "true");
	const nextCell = cells[cells.indexOf(currentCell) + direction];
	if (!nextCell) return false;

	window.setTimeout(() => {
		const trigger = nextCell.querySelector<HTMLElement>(
			'[data-editable-cell-trigger="true"]',
		);
		if (trigger) {
			trigger.click();
			window.setTimeout(() => {
				nextCell.querySelector<HTMLElement>("input, select, textarea")?.focus();
			}, 0);
			return;
		}

		const control = nextCell.querySelector<HTMLElement>(
			"input:not(:disabled), select:not(:disabled), textarea:not(:disabled), button:not(:disabled)",
		);
		if (control) {
			control.focus();
			return;
		}

		nextCell.click();
		window.setTimeout(() => {
			nextCell.querySelector<HTMLElement>("input, select, textarea")?.focus();
		}, 0);
	}, 0);

	return true;
}
