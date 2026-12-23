export function toApiDate(value: string, field: string): string {
	const trimmed = value.trim();
	const displayMatch = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(trimmed);
	const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
	const year = displayMatch ? Number(displayMatch[3]) : isoMatch ? Number(isoMatch[1]) : NaN;
	const month = displayMatch ? Number(displayMatch[2]) : isoMatch ? Number(isoMatch[2]) : NaN;
	const day = displayMatch ? Number(displayMatch[1]) : isoMatch ? Number(isoMatch[3]) : NaN;
	const calendarDate = new Date(Date.UTC(year, month - 1, day));

	if (
		!Number.isInteger(year) ||
		!Number.isInteger(month) ||
		!Number.isInteger(day) ||
		calendarDate.getUTCFullYear() !== year ||
		calendarDate.getUTCMonth() !== month - 1 ||
		calendarDate.getUTCDate() !== day
	) {
		throw new Error(
			`La date « ${field} » est invalide (format attendu : jj/mm/aaaa).`,
		);
	}

	return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}
