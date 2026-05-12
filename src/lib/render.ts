import type { CellState, PieceInstance } from './spiral'
import { hexToRgb, tintHex, type Rgb } from './colors'

const BLACK: Rgb = [0, 0, 0]
const WHITE: Rgb = [255, 255, 255]

export class PixelBuffer {
	readonly width: number
	readonly height: number
	readonly data: Uint8ClampedArray

	constructor(width: number, height: number) {
		this.width = width
		this.height = height
		this.data = new Uint8ClampedArray(width * height * 4)
		this.clear()
	}

	clear(): void {
		this.data.fill(255)
	}

	setPixel(x: number, y: number, r: number, g: number, b: number): void {
		const i = (y * this.width + x) * 4
		this.data[i] = r
		this.data[i + 1] = g
		this.data[i + 2] = b
		this.data[i + 3] = 255
	}

	toImageData(): ImageData {
		// Copy so the caller can keep the snapshot while we keep mutating
		return new ImageData(new Uint8ClampedArray(this.data), this.width, this.height)
	}
}

export function cellRgb(cell: CellState, pieces: readonly PieceInstance[], tintCache: Map<number, Rgb>): Rgb {
	if (cell.claimedBy !== null) {
		return hexToRgb(pieces[cell.claimedBy].color)
	}

	if (cell.attackedBy.size >= 2) {
		return BLACK
	}

	if (cell.attackedBy.size === 1) {
		const attacker = cell.attackedBy.values().next().value as number
		let cached = tintCache.get(attacker)

		if (!cached) {
			cached = hexToRgb(tintHex(pieces[attacker].color))
			tintCache.set(attacker, cached)
		}

		return cached
	}

	return WHITE
}

export function paintDirty(buffer: PixelBuffer, cells: readonly CellState[], pieces: readonly PieceInstance[], dirty: readonly number[], tintCache: Map<number, Rgb>): void {
	for (const idx of dirty) {
		const cell = cells[idx]
		const [r, g, b] = cellRgb(cell, pieces, tintCache)
		buffer.setPixel(cell.x, cell.y, r, g, b)
	}
}
