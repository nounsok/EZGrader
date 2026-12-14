const menuToggle = document.getElementById('menu-toggle') as HTMLButtonElement;
const navMenu = document.getElementById('nav-menu') as HTMLDivElement;

let skipOutsideClose = false;

export function setMenuOpen(open: boolean) {
	navMenu.classList.toggle('open', open);
	document.body.classList.toggle('nav-open', open);
	menuToggle.setAttribute('aria-expanded', String(open));
	menuToggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
}

/** Ignore the next outside click (e.g. after a confirm dialog). */
export function keepMenuOpenAfterDialog() {
	skipOutsideClose = true;
}

menuToggle.addEventListener('click', () => setMenuOpen(!navMenu.classList.contains('open')));

document.addEventListener('click', (event) => {
	if (skipOutsideClose) {
		skipOutsideClose = false;
		return;
	}
	const target = event.target as Node;
	if (!navMenu.contains(target) && !menuToggle.contains(target)) setMenuOpen(false);
});

document.addEventListener('keydown', (event) => {
	if (event.key === 'Escape') setMenuOpen(false);
});
