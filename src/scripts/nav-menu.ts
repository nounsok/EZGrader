const menuToggle = document.getElementById('menu-toggle') as HTMLButtonElement;
const navMenu = document.getElementById('nav-menu') as HTMLDivElement;

export function setMenuOpen(open: boolean) {
	navMenu.classList.toggle('open', open);
	menuToggle.setAttribute('aria-expanded', String(open));
	menuToggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
}

menuToggle.addEventListener('click', () => setMenuOpen(!navMenu.classList.contains('open')));

document.addEventListener('click', (event) => {
	const target = event.target as Node;
	if (!navMenu.contains(target) && !menuToggle.contains(target)) setMenuOpen(false);
});

document.addEventListener('keydown', (event) => {
	if (event.key === 'Escape') setMenuOpen(false);
});
