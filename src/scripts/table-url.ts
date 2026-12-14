export type GradeTable = { id: string; title: string; questions: number; selected?: number };

const TABLE_PARAM = /^([tqc])(\d+)$/;
const DEFAULT_QUESTIONS = 20;
const MAX_QUESTIONS = 500;

export function newTable(number: number): GradeTable {
	return { id: crypto.randomUUID(), title: `Table ${number}`, questions: DEFAULT_QUESTIONS };
}

export function tablesFromUrl(): GradeTable[] | null {
	const byNumber = new Map<number, { title?: string; questions?: string; selected?: string }>();
	for (const [key, value] of new URLSearchParams(location.search)) {
		const match = TABLE_PARAM.exec(key);
		if (!match) continue;
		const number = Number(match[2]);
		const entry = byNumber.get(number) ?? {};
		if (match[1] === 't') entry.title = value;
		else if (match[1] === 'q') entry.questions = value;
		else entry.selected = value;
		byNumber.set(number, entry);
	}
	if (byNumber.size === 0) return null;

	return [...byNumber.entries()]
		.sort(([a], [b]) => a - b)
		.map(([number, entry]) => {
			const parsedQuestions = Math.floor(Number(entry.questions));
			const questions =
				Number.isFinite(parsedQuestions) && parsedQuestions >= 1
					? Math.min(parsedQuestions, MAX_QUESTIONS)
					: DEFAULT_QUESTIONS;
			const table: GradeTable = {
				id: crypto.randomUUID(),
				title: entry.title?.trim() || `Table ${number}`,
				questions,
			};
			const selected = entry.selected?.trim() ? Number(entry.selected) : NaN;
			if (Number.isInteger(selected) && selected >= 0 && selected <= questions) table.selected = selected;
			return table;
		});
}

function appendTableParams(params: URLSearchParams, tables: GradeTable[]) {
	tables.forEach((table, index) => {
		params.append(`t${index + 1}`, table.title);
		params.append(`q${index + 1}`, String(table.questions));
		if (table.selected !== undefined) params.append(`c${index + 1}`, String(table.selected));
	});
}

export function tablesQuery(tables: GradeTable[]) {
	const params = new URLSearchParams();
	appendTableParams(params, tables);
	return params.toString();
}

export function countTablesInQuery(query: string) {
	const numbers = new Set<string>();
	for (const key of new URLSearchParams(query).keys()) {
		const match = TABLE_PARAM.exec(key);
		if (match) numbers.add(match[2]);
	}
	return numbers.size;
}

export function tablesUrl(tables: GradeTable[]) {
	const url = new URL(location.href);
	for (const key of [...url.searchParams.keys()]) {
		if (TABLE_PARAM.test(key)) url.searchParams.delete(key);
	}
	appendTableParams(url.searchParams, tables);
	return url.toString();
}

export function updateUrl(tables: GradeTable[]) {
	history.replaceState(null, '', tablesUrl(tables));
}
