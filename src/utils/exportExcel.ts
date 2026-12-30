import * as XLSX from "xlsx";

export type ExcelColumn<T> = {
	label: string;
	value: (row: T) => unknown;
};

/** Downloads the supplied rows as a real .xlsx workbook. */
export function exportToExcel<T>(
	filename: string,
	rows: readonly T[],
	columns: readonly ExcelColumn<T>[],
): void {
	const data = rows.map((row) =>
		Object.fromEntries(columns.map((column) => [column.label, column.value(row)])),
	);
	const worksheet = XLSX.utils.json_to_sheet(data, {
		header: columns.map((column) => column.label),
	});
	worksheet["!cols"] = columns.map((column) => ({
		wch: Math.min(45, Math.max(12, column.label.length + 2)),
	}));
	const workbook = XLSX.utils.book_new();
	XLSX.utils.book_append_sheet(workbook, worksheet, "Liste");
	XLSX.writeFile(workbook, `${filename}.xlsx`);
}
