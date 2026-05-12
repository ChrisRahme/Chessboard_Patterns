export type Rgb = [number, number, number]

export function generateDefaultColors(n: number): string[] {
	const out: string[] = []

	for (let i = 0; i < n; i++) {
		const hue = (210 + (i * 360) / Math.max(n, 1)) % 360
		out.push(hslToHex(hue, 60, 52))
	}

	return out
}

export function hslToHex(h: number, s: number, l: number): string {
	const sat = s / 100
	const lum = l / 100
	const c = (1 - Math.abs(2 * lum - 1)) * sat
	const x = c * (1 - Math.abs(((h / 60) % 2) - 1))
	const m = lum - c / 2

	let r = 0
	let g = 0
	let b = 0

	if (h < 60) [r, g, b] = [c, x, 0]
	else if (h < 120) [r, g, b] = [x, c, 0]
	else if (h < 180) [r, g, b] = [0, c, x]
	else if (h < 240) [r, g, b] = [0, x, c]
	else if (h < 300) [r, g, b] = [x, 0, c]
	else [r, g, b] = [c, 0, x]

	const toHex = (v: number) =>
		Math.round((v + m) * 255)
			.toString(16)
			.padStart(2, '0')

	return `#${toHex(r)}${toHex(g)}${toHex(b)}`
}

export function hexToRgb(hex: string): Rgb {
	const h = hex.replace('#', '').padStart(6, '0')

	const r = parseInt(h.slice(0, 2), 16)
	const g = parseInt(h.slice(2, 4), 16)
	const b = parseInt(h.slice(4, 6), 16)

	return [r, g, b]
}

export function tintHex(hex: string, amount = 0.75): string {
	let [r, g, b] = hexToRgb(hex)

	r = Math.round(r + (255 - r) * amount)
	g = Math.round(g + (255 - g) * amount)
	b = Math.round(b + (255 - b) * amount)

	return '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')
}
