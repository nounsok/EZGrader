import { keepMenuOpenAfterDialog, setMenuOpen } from './nav-menu';
import type { GradeTable } from './table-url';

const toggle = document.getElementById('tables-toggle') as HTMLButtonElement;
const panel = document.getElementById('tables-panel') as HTMLDivElement;
const list = document.getElementById('tables-list') as HTMLUListElement;
const empty = document.getElementById('tables-empty') as HTMLParagraphElement;
const clearButton = document.getElementById('clear-tables') as HTMLButtonElement;
const addMenuButton = document.getElementById('add-table-menu') as HTMLButtonElement;
const addNavButton = document.getElementById('add-table-nav') as HTMLButtonElement;

let skipOutsidePanelClose = false;

type TablesMenuHandlers = {
	getTables: () => GradeTable[];
	onAdd: () => void;
	onDelete: (id: string) => void;
	onClear: () => void;
};

let handlers: TablesMenuHandlers = {
	getTables: () => [],
	onAdd: () => {},
	onDelete: () => {},
	onClear: () => {},
};

function closeBookmarksPanel() {
	const bookmarksPanel = document.getElementById('bookmarks-panel');
	const bookmarksToggle = document.getElementById('bookmarks-toggle');
	if (bookmarksPanel) bookmarksPanel.hidden = true;
	bookmarksToggle?.setAttribute('aria-expanded', 'false');
}

function createItem(table: GradeTable) {
	const item = document.createElement('li');
	item.className = 'table-item';

	const label = document.createElement('div');
	label.className = 'table-item-label';

	const name = document.createElement('span');
	name.className = 'table-item-name';
	name.textContent = table.title;
	name.title = table.title;

	const meta = document.createElement('span');
	meta.className = 'table-item-meta';
	meta.textContent = `(${table.questions})`;

	label.append(name, meta);

	const remove = document.createElement('button');
	remove.type = 'button';
	remove.className = 'table-item-delete';
	remove.title = 'Delete table';
	remove.setAttribute('aria-label', `Delete table "${table.title}"`);
	remove.innerHTML =
		'<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"></path></svg>';
	remove.addEventListener('click', (event) => {
		event.preventDefault();
		event.stopPropagation();
		skipOutsidePanelClose = true;
		keepMenuOpenAfterDialog();
		handlers.onDelete(table.id);
	});

	item.append(label, remove);
	return item;
}

function renderList() {
	const tables = handlers.getTables();
	list.replaceChildren(...tables.map(createItem));
	empty.hidden = tables.length > 0;
	clearButton.hidden = tables.length === 0;
}

export function setTablesPanelOpen(open: boolean) {
	if (open) {
		closeBookmarksPanel();
		renderList();
	}
	panel.hidden = !open;
	toggle.setAttribute('aria-expanded', String(open));
}

export function refreshTablesMenu() {
	if (!panel.hidden) renderList();
}

export function initTablesMenu(next: TablesMenuHandlers) {
	handlers = next;
	refreshTablesMenu();
}

toggle.addEventListener('click', () => setTablesPanelOpen(panel.hidden));

clearButton.addEventListener('click', (event) => {
	event.stopPropagation();
	skipOutsidePanelClose = true;
	handlers.onClear();
});

addMenuButton.addEventListener('click', () => {
	setMenuOpen(false);
	handlers.onAdd();
});

addNavButton.addEventListener('click', () => {
	handlers.onAdd();
});

document.addEventListener('click', (event) => {
	if (skipOutsidePanelClose) {
		skipOutsidePanelClose = false;
		return;
	}
	const target = event.target as Node;
	if (!panel.hidden && !panel.contains(target) && !toggle.contains(target)) setTablesPanelOpen(false);
});

document.addEventListener('keydown', (event) => {
	if (event.key === 'Escape' && !panel.hidden) setTablesPanelOpen(false);
});
