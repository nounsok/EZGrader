export type GradeTable = { id: string; title: string; questions: number };

const TABLE_PARAM = /^([tq])(\d+)$/;
const DEFAULT_QUESTIONS = 20;
const MAX_QUESTIONS = 500;

export function newTable(number: number): GradeTable {
	return { id: crypto.randomUUID(), title: `Assignment ${number}`, questions: DEFAULT_QUESTIONS };
}

export function tablesFromUrl(): GradeTable[] | null {
	const byNumber = new Map<number, { title?: string; questions?: string }>();
	for (const [key, value] of new URLSearchParams(location.search)) {
		const match = TABLE_PARAM.exec(key);
		if (!match) continue;
		const number = Number(match[2]);
		const entry = byNumber.get(number) ?? {};
		if (match[1] === 't') entry.title = value;
		else entry.questions = value;
		byNumber.set(number, entry);
	}
	if (byNumber.size === 0) return null;

	return [...byNumber.entries()]
		.sort(([a], [b]) => a - b)
		.map(([number, entry]) => {
			const questions = Math.floor(Number(entry.questions));
			return {
				id: crypto.randomUUID(),
				title: entry.title?.trim() || `Assignment ${number}`,
				questions:
					Number.isFinite(questions) && questions >= 1 ? Math.min(questions, MAX_QUESTIONS) : DEFAULT_QUESTIONS,
			};
		});
}

function appendTableParams(params: URLSearchParams, tables: GradeTable[]) {
	tables.forEach((table, index) => {
		params.append(`t${index + 1}`, table.title);
		params.append(`q${index + 1}`, String(table.questions));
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
