import { initBookmarks } from './bookmarks';
import { keepMenuOpenAfterDialog, setMenuOpen } from './nav-menu';
import { initTablesMenu, refreshTablesMenu, setTablesPanelOpen } from './tables-menu';
import { newTable, tablesFromUrl, tablesUrl, updateUrl, type GradeTable } from './table-url';
import { flashTooltip } from './tooltip';

const HIDDEN_BELOW = 50;
const FAILING_BELOW = 60;

const container = document.getElementById('tables') as HTMLDivElement;
const hScroll = document.getElementById('tables-h-scroll') as HTMLDivElement;
const hScrollInner = document.getElementById('tables-h-scroll-inner') as HTMLDivElement;
const template = document.getElementById('table-template') as HTMLTemplateElement;
const shareButton = document.getElementById('share-link') as HTMLButtonElement;
const dialog = document.getElementById('settings-dialog') as HTMLDialogElement;
const form = document.getElementById('settings-form') as HTMLFormElement;
const titleInput = document.getElementById('settings-title') as HTMLInputElement;
const questionsInput = document.getElementById('settings-questions') as HTMLInputElement;
const cancelButton = document.getElementById('settings-cancel') as HTMLButtonElement;
const combinedResult = document.getElementById('combined-result') as HTMLDivElement;
const combinedFraction = document.getElementById('combined-fraction') as HTMLSpanElement;
const combinedPercent = document.getElementById('combined-percent') as HTMLSpanElement;
const combinedTables = document.getElementById('combined-tables') as HTMLSpanElement;
const combinedHint = document.getElementById('combined-hint') as HTMLParagraphElement;
const combinedClear = document.getElementById('combined-clear') as HTMLButtonElement;

let tables = tablesFromUrl() ?? [newTable(1)];
let editingId: string | null = null;
let draftTable: GradeTable | null = null;
let openCardMenu: HTMLElement | null = null;
const expandedIds = new Set<string>();

function setCardMenuOpen(menu: HTMLElement, open: boolean) {
	(menu.querySelector('.card-menu-list') as HTMLElement).hidden = !open;
	menu.querySelector('.card-menu-button')!.setAttribute('aria-expanded', String(open));
	openCardMenu = open ? menu : null;
}

function closeCardMenu() {
	if (openCardMenu) setCardMenuOpen(openCardMenu, false);
}

function deleteTable(id: string) {
	const table = tables.find((t) => t.id === id);
	if (!table) return;
	keepMenuOpenAfterDialog();
	if (!confirm(`Delete "${table.title}"?`)) return;
	tables = tables.filter((t) => t.id !== id);
	expandedIds.delete(id);
	updateUrl(tables);
	render();
}

function clearTables() {
	if (tables.length === 0) return;
	keepMenuOpenAfterDialog();
	if (!confirm(`Delete all ${tables.length} ${tables.length === 1 ? 'table' : 'tables'}?`)) return;
	tables = [];
	expandedIds.clear();
	updateUrl(tables);
	render();
}

function addTable() {
	setMenuOpen(false);
	setTablesPanelOpen(false);
	draftTable = newTable(tables.length + 1);
	openSettings(draftTable);
}

function selectRow(table: GradeTable, correct: number) {
	if (table.selected === correct) delete table.selected;
	else table.selected = correct;
	updateUrl(tables);
	render();
}

function clearSelections() {
	for (const table of tables) delete table.selected;
	updateUrl(tables);
	render();
}

function updateCombined() {
	const selected = tables.filter((t) => t.selected !== undefined);
	const hasSelection = selected.length > 0;
	combinedTables.textContent = tables.length ? `${selected.length} / ${tables.length}` : '';
	combinedResult.hidden = !hasSelection;
	combinedHint.hidden = hasSelection;
	if (!hasSelection) return;

	const correct = selected.reduce((sum, t) => sum + (t.selected ?? 0), 0);
	const questions = selected.reduce((sum, t) => sum + t.questions, 0);
	combinedFraction.textContent = `${correct} / ${questions}`;
	combinedPercent.textContent = `${((correct / questions) * 100).toFixed(1)}%`;
}

function createCard(table: GradeTable) {
	const card = template.content.firstElementChild!.cloneNode(true) as HTMLElement;
	const title = card.querySelector('.card-title') as HTMLHeadingElement;
	title.textContent = table.title;
	title.title = table.title;
	const subtitle = card.querySelector('.card-subtitle') as HTMLSpanElement;
	subtitle.textContent = `(${table.questions})`;
	subtitle.title = `${table.questions} questions`;

	const menu = card.querySelector('.card-menu') as HTMLElement;
	menu.querySelector('.card-menu-button')!.addEventListener('click', () => {
		const wasOpen = openCardMenu === menu;
		closeCardMenu();
		if (!wasOpen) setCardMenuOpen(menu, true);
	});
	menu.querySelector('[data-action="edit"]')!.addEventListener('click', () => {
		closeCardMenu();
		draftTable = null;
		openSettings(table);
	});
	menu.querySelector('[data-action="delete"]')!.addEventListener('click', () => {
		closeCardMenu();
		deleteTable(table.id);
	});

	const tbody = card.querySelector('tbody')!;
	let failingRowShown = false;
	let hasHiddenRows = false;
	for (let correct = table.questions; correct >= 0; correct--) {
		const percent = (correct / table.questions) * 100;
		const row = tbody.insertRow();
		const isSelected = table.selected === correct;
		if (percent < HIDDEN_BELOW && failingRowShown && !isSelected) {
			row.className = 'low-score';
			hasHiddenRows = true;
		}
		if (percent < FAILING_BELOW) failingRowShown = true;
		if (isSelected) row.classList.add('selected');
		row.tabIndex = 0;
		row.setAttribute('role', 'button');
		row.setAttribute('aria-pressed', String(isSelected));
		row.title = isSelected ? 'Clear selection' : 'Add to combined score';
		row.addEventListener('click', () => selectRow(table, correct));
		row.addEventListener('keydown', (event) => {
			if (event.key === 'Enter' || event.key === ' ') {
				event.preventDefault();
				selectRow(table, correct);
			}
		});
		for (const value of [correct, `${percent.toFixed(1)}%`]) {
			row.insertCell().textContent = String(value);
		}
	}

	const showMoreButton = card.querySelector('.show-more-button') as HTMLButtonElement;
	showMoreButton.hidden = !hasHiddenRows;
	const setExpanded = (expanded: boolean) => {
		card.classList.toggle('expanded', expanded);
		showMoreButton.textContent = expanded ? 'Show less' : 'Show more';
		showMoreButton.setAttribute('aria-expanded', String(expanded));
	};
	setExpanded(expandedIds.has(table.id));
	showMoreButton.addEventListener('click', () => {
		const expanded = !expandedIds.has(table.id);
		if (expanded) expandedIds.add(table.id);
		else expandedIds.delete(table.id);
		setExpanded(expanded);
	});
	return card;
}

function syncHorizontalScrollbar() {
	const needsScroll = container.scrollWidth > container.clientWidth + 1;
	hScroll.hidden = !needsScroll;
	if (!needsScroll) return;
	hScrollInner.style.width = `${container.scrollWidth}px`;
	hScroll.scrollLeft = container.scrollLeft;
}

function render() {
	openCardMenu = null;
	updateCombined();
	refreshTablesMenu();
	if (tables.length === 0) {
		const empty = document.createElement('p');
		empty.className = 'empty-state';
		empty.textContent = 'No tables yet. Add a table to get started.';
		container.replaceChildren(empty);
		syncHorizontalScrollbar();
		return;
	}
	container.replaceChildren(...tables.map(createCard));
	syncHorizontalScrollbar();
}

function openSettings(table: GradeTable) {
	editingId = table.id;
	titleInput.value = table.title;
	questionsInput.value = String(table.questions);
	dialog.showModal();
	titleInput.select();
}

form.addEventListener('submit', (event) => {
	event.preventDefault();
	const title = titleInput.value.trim();
	const questions = Math.floor(Number(questionsInput.value));

	if (draftTable && draftTable.id === editingId) {
		draftTable.title = title || draftTable.title;
		draftTable.questions = questions;
		tables.push(draftTable);
		draftTable = null;
		updateUrl(tables);
		render();
		container.lastElementChild?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'end' });
	} else {
		const table = tables.find((t) => t.id === editingId);
		if (table) {
			table.title = title || table.title;
			table.questions = questions;
			if (table.selected !== undefined && table.selected > table.questions) delete table.selected;
			updateUrl(tables);
			render();
		}
	}
	dialog.close();
});

cancelButton.addEventListener('click', () => dialog.close());
dialog.addEventListener('close', () => {
	editingId = null;
	draftTable = null;
});
combinedClear.addEventListener('click', clearSelections);

shareButton.addEventListener('click', async () => {
	const url = tablesUrl(tables);
	try {
		await navigator.clipboard.writeText(url);
		shareButton.classList.add('copied');
		flashTooltip(shareButton, 'Copied!', () => {
			shareButton.classList.remove('copied');
		});
	} catch {
		prompt('Copy this link to share your tables:', url);
	}
});

document.addEventListener('click', (event) => {
	if (openCardMenu && !openCardMenu.contains(event.target as Node)) closeCardMenu();
});

document.addEventListener('keydown', (event) => {
	if (event.key === 'Escape') closeCardMenu();
});

let syncingScroll = false;
container.addEventListener('scroll', () => {
	if (syncingScroll) return;
	syncingScroll = true;
	hScroll.scrollLeft = container.scrollLeft;
	syncingScroll = false;
});
hScroll.addEventListener('scroll', () => {
	if (syncingScroll) return;
	syncingScroll = true;
	container.scrollLeft = hScroll.scrollLeft;
	syncingScroll = false;
});
window.addEventListener('resize', syncHorizontalScrollbar);
new ResizeObserver(syncHorizontalScrollbar).observe(container);

initBookmarks(() => tables);
initTablesMenu({
	getTables: () => tables,
	onAdd: addTable,
	onDelete: deleteTable,
	onClear: clearTables,
});
if (location.search) updateUrl(tables);
render();
