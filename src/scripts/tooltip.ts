const FLASH_MS = 1000;
const timers = new WeakMap<HTMLElement, number>();
const originals = new WeakMap<
	HTMLElement,
	{ tooltip: string; label: string }
>();

export function flashTooltip(
	button: HTMLElement,
	message: string,
	onDone?: () => void,
) {
	const label = button.querySelector(".button-label");
	if (!originals.has(button)) {
		originals.set(button, {
			tooltip: button.dataset.tooltip ?? "",
			label: label?.textContent ?? "",
		});
	}
	const original = originals.get(button)!;

	clearTimeout(timers.get(button));
	button.dataset.tooltip = message;
	if (label) label.textContent = message;
	button.classList.add("tooltip-visible");

	timers.set(
		button,
		window.setTimeout(() => {
			button.dataset.tooltip = original.tooltip;
			if (label) label.textContent = original.label;
			button.classList.remove("tooltip-visible");
			originals.delete(button);
			onDone?.();
		}, FLASH_MS),
	);
}
