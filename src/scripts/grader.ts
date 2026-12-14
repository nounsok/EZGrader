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
const addDialog = document.getElementById('add-tables-dialog') as HTMLDialogElement;
const addForm = document.getElementById('add-tables-form') as HTMLFormElement;
const addBody = document.getElementById('add-tables-body') as HTMLDivElement;
const addFields = document.getElementById('add-tables-fields') as HTMLDivElement;
const addRowButton = document.getElementById('add-table-row') as HTMLButtonElement;
const addCancelButton = document.getElementById('add-tables-cancel') as HTMLButtonElement;
const combinedResult = document.getElementById('combined-result') as HTMLDivElement;
const combinedFraction = document.getElementById('combined-fraction') as HTMLSpanElement;
const combinedPercent = document.getElementById('combined-percent') as HTMLSpanElement;
const combinedTables = document.getElementById('combined-tables') as HTMLSpanElement;
const combinedHint = document.getElementById('combined-hint') as HTMLParagraphElement;
const combinedClear = document.getElementById('combined-clear') as HTMLButtonElement;

let tables = tablesFromUrl() ?? [newTable(1)];
let editingId: string | null = null;
let addFieldCount = 0;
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

function nextAddTableNumber() {
	return tables.length + addFields.querySelectorAll('.add-table-fields').length + 1;
}

function createAddTableFields(defaults?: { title: string; questions: number }) {
	addFieldCount += 1;
	const index = addFieldCount;
	const draft = defaults ?? newTable(nextAddTableNumber());

	const group = document.createElement('div');
	group.className = 'add-table-fields';

	const titleLabel = document.createElement('label');
	titleLabel.htmlFor = `add-title-${index}`;
	titleLabel.textContent = 'Title';

	const titleField = document.createElement('input');
	titleField.id = `add-title-${index}`;
	titleField.name = 'title';
	titleField.type = 'text';
	titleField.maxLength = 80;
	titleField.required = true;
	titleField.value = draft.title;

	const questionsLabel = document.createElement('label');
	questionsLabel.htmlFor = `add-questions-${index}`;
	questionsLabel.textContent = 'Number of questions';

	const questionsField = document.createElement('input');
	questionsField.id = `add-questions-${index}`;
	questionsField.name = 'questions';
	questionsField.type = 'number';
	questionsField.min = '1';
	questionsField.max = '500';
	questionsField.step = '1';
	questionsField.required = true;
	questionsField.value = String(draft.questions);

	group.append(titleLabel, titleField, questionsLabel, questionsField);
	return group;
}

function syncAddBodyScroll() {
	const top = addBody.scrollTop > 0;
	const bottom = addBody.scrollTop + addBody.clientHeight < addBody.scrollHeight - 1;
	addBody.classList.toggle('scroll-top', top);
	addBody.classList.toggle('scroll-bottom', bottom);
}

function openAddTables() {
	setMenuOpen(false);
	setTablesPanelOpen(false);
	addFieldCount = 0;
	addFields.replaceChildren(createAddTableFields(newTable(tables.length + 1)));
	addDialog.showModal();
	requestAnimationFrame(syncAddBodyScroll);
	const firstTitle = addFields.querySelector('input[name="title"]') as HTMLInputElement | null;
	firstTitle?.select();
}

function addTable() {
	openAddTables();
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
	const table = tables.find((t) => t.id === editingId);
	if (table) {
		table.title = title || table.title;
		table.questions = questions;
		if (table.selected !== undefined && table.selected > table.questions) delete table.selected;
		updateUrl(tables);
		render();
	}
	dialog.close();
});

cancelButton.addEventListener('click', () => dialog.close());
dialog.addEventListener('close', () => {
	editingId = null;
});

addRowButton.addEventListener('click', () => {
	const row = createAddTableFields();
	addFields.append(row);
	row.querySelector('input[name="title"]')?.scrollIntoView({ block: 'nearest' });
	(row.querySelector('input[name="title"]') as HTMLInputElement).select();
	requestAnimationFrame(syncAddBodyScroll);
});

addBody.addEventListener('scroll', syncAddBodyScroll, { passive: true });
window.addEventListener('resize', () => {
	if (addDialog.open) syncAddBodyScroll();
});

addForm.addEventListener('submit', (event) => {
	event.preventDefault();
	const groups = [...addFields.querySelectorAll('.add-table-fields')];
	const created: GradeTable[] = [];

	for (const group of groups) {
		const titleField = group.querySelector('input[name="title"]') as HTMLInputElement;
		const questionsField = group.querySelector('input[name="questions"]') as HTMLInputElement;
		const title = titleField.value.trim();
		const questions = Math.floor(Number(questionsField.value));
		if (!title || !Number.isFinite(questions) || questions < 1) return;
		created.push({
			id: crypto.randomUUID(),
			title,
			questions: Math.min(questions, 500),
		});
	}

	if (created.length === 0) return;
	tables.push(...created);
	updateUrl(tables);
	render();
	addDialog.close();
	container.lastElementChild?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'end' });
});

addCancelButton.addEventListener('click', () => addDialog.close());
addDialog.addEventListener('close', () => {
	addFields.replaceChildren();
	addFieldCount = 0;
	addBody.classList.remove('scroll-top', 'scroll-bottom');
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
