import { keepMenuOpenAfterDialog, setMenuOpen } from './nav-menu';
import { countTablesInQuery, tablesQuery, type GradeTable } from './table-url';
import { flashTooltip } from './tooltip';

type Bookmark = { id: string; name: string; query: string };

const STORAGE_KEY = 'ezgrader.bookmarks';

const toggle = document.getElementById('bookmarks-toggle') as HTMLButtonElement;
const panel = document.getElementById('bookmarks-panel') as HTMLDivElement;
const saveButton = document.getElementById('bookmark-save') as HTMLButtonElement;
const list = document.getElementById('bookmarks-list') as HTMLUListElement;
const empty = document.getElementById('bookmarks-empty') as HTMLParagraphElement;
const clearButton = document.getElementById('clear-bookmarks') as HTMLButtonElement;
const dialog = document.getElementById('bookmark-dialog') as HTMLDialogElement;
const form = document.getElementById('bookmark-form') as HTMLFormElement;
const nameInput = document.getElementById('bookmark-name') as HTMLInputElement;
const cancelButton = document.getElementById('bookmark-cancel') as HTMLButtonElement;

let getTables: () => GradeTable[] = () => [];
let skipOutsidePanelClose = false;

function loadBookmarks(): Bookmark[] {
	try {
		const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
		if (!Array.isArray(parsed)) return [];
		return parsed.filter(
			(b) => typeof b?.id === 'string' && typeof b.name === 'string' && typeof b.query === 'string',
		);
	} catch {
		return [];
	}
}

function storeBookmarks(bookmarks: Bookmark[]) {
	localStorage.setItem(STORAGE_KEY, JSON.stringify(bookmarks));
}

function bookmarkHref(query: string) {
	const url = new URL(location.href);
	url.search = query;
	url.hash = '';
	return url.toString();
}

function suggestedName(tables: GradeTable[]) {
	if (tables.length === 1) return tables[0].title;
	return `${tables[0].title} + ${tables.length - 1} more`;
}

function confirmAction(message: string) {
	keepMenuOpenAfterDialog();
	skipOutsidePanelClose = true;
	return confirm(message);
}

function createItem(bookmark: Bookmark) {
	const item = document.createElement('li');
	item.className = 'bookmark-item';

	const link = document.createElement('a');
	link.className = 'bookmark-link';
	link.href = bookmarkHref(bookmark.query);

	const name = document.createElement('span');
	name.className = 'bookmark-name';
	name.textContent = bookmark.name;
	name.title = bookmark.name;

	const count = countTablesInQuery(bookmark.query);
	const meta = document.createElement('span');
	meta.className = 'bookmark-meta';
	meta.textContent = `(${count})`;
	link.append(name, meta);

	const remove = document.createElement('button');
	remove.type = 'button';
	remove.className = 'bookmark-delete';
	remove.title = 'Delete bookmark';
	remove.setAttribute('aria-label', `Delete bookmark "${bookmark.name}"`);
	remove.innerHTML =
		'<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"></path></svg>';
	remove.addEventListener('click', (event) => {
		event.preventDefault();
		event.stopPropagation();
		if (!confirmAction(`Delete bookmark "${bookmark.name}"?`)) return;
		storeBookmarks(loadBookmarks().filter((b) => b.id !== bookmark.id));
		renderList();
	});

	item.append(link, remove);
	return item;
}

function updateClearState(count: number) {
	clearButton.hidden = count === 0;
}

function renderList() {
	const bookmarks = loadBookmarks();
	list.replaceChildren(...bookmarks.map(createItem));
	empty.hidden = bookmarks.length > 0;
	updateClearState(bookmarks.length);
}

function clearBookmarks() {
	const bookmarks = loadBookmarks();
	if (bookmarks.length === 0) return;
	if (!confirmAction(`Delete all ${bookmarks.length} ${bookmarks.length === 1 ? 'bookmark' : 'bookmarks'}?`)) {
		return;
	}
	storeBookmarks([]);
	renderList();
}

function closeTablesPanel() {
	const tablesPanel = document.getElementById('tables-panel');
	const tablesToggle = document.getElementById('tables-toggle');
	if (tablesPanel) tablesPanel.hidden = true;
	tablesToggle?.setAttribute('aria-expanded', 'false');
}

function setPanelOpen(open: boolean) {
	if (open) {
		closeTablesPanel();
		renderList();
	}
	panel.hidden = !open;
	toggle.setAttribute('aria-expanded', String(open));
}

export function initBookmarks(tablesGetter: () => GradeTable[]) {
	getTables = tablesGetter;
	updateClearState(loadBookmarks().length);
}

toggle.addEventListener('click', () => setPanelOpen(panel.hidden));

clearButton.addEventListener('click', (event) => {
	event.stopPropagation();
	clearBookmarks();
});

saveButton.addEventListener('click', () => {
	const tables = getTables();
	setPanelOpen(false);
	if (tables.length === 0) {
		alert('Add a table before saving a bookmark.');
		return;
	}
	setMenuOpen(false);
	nameInput.value = suggestedName(tables);
	dialog.showModal();
	nameInput.select();
});

form.addEventListener('submit', (event) => {
	event.preventDefault();
	const name = nameInput.value.trim();
	if (!name) return;

	const query = tablesQuery(getTables());
	const bookmarks = loadBookmarks();
	const existing = bookmarks.find((b) => b.name.toLowerCase() === name.toLowerCase());
	if (existing) {
		if (!confirmAction(`Replace the bookmark "${existing.name}"?`)) return;
		existing.name = name;
		existing.query = query;
	} else {
		bookmarks.unshift({ id: crypto.randomUUID(), name, query });
	}
	storeBookmarks(bookmarks);
	dialog.close();
	if (!window.matchMedia('(max-width: 600px)').matches) {
		flashTooltip(toggle, 'Saved!');
	}
});

cancelButton.addEventListener('click', () => dialog.close());

document.addEventListener('click', (event) => {
	if (skipOutsidePanelClose) {
		skipOutsidePanelClose = false;
		return;
	}
	const target = event.target as Node;
	if (!panel.hidden && !panel.contains(target) && !toggle.contains(target)) setPanelOpen(false);
});

document.addEventListener('keydown', (event) => {
	if (event.key === 'Escape' && !panel.hidden) setPanelOpen(false);
});
