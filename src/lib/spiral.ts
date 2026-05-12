import { LEAPER_SPECS, leaperOffsets, type Coord } from './pieces'

export interface CellState {
	index: number
	x: number
	y: number
	claimedBy: number | null
	attackedBy: Set<number>
}

export class SpiralGrid {
	readonly size: number
	readonly sideLength: number
	readonly totalCells: number
	readonly center: number
	readonly cells: CellState[] = []
	private readonly coordIndex = new Map<number, number>()

	constructor(size: number) {
		if (size < 1) {
			throw new Error('size must be >= 1')
		}

		this.size = size
		this.sideLength = 2 * size - 1
		this.totalCells = this.sideLength ** 2
		this.center = size - 1
		this.build()
	}

	private build(): void {
		let x = this.center
		let y = this.center
		this.addCell(0, x, y)

		const dirs: Coord[] = [
			[1, 0],
			[0, -1],
			[-1, 0],
			[0, 1]
		]
		let stepLen = 1
		let index = 1
		let dirIndex = 0

		while (index < this.totalCells) {
			for (let leg = 0; leg < 2; leg++) {
				const [dx, dy] = dirs[dirIndex % 4]
				for (let s = 0; s < stepLen; s++) {
					if (index >= this.totalCells) {
						break
					}
					x += dx
					y += dy
					this.addCell(index, x, y)
					index++
				}
				dirIndex++
			}
			stepLen++
		}
	}

	private addCell(index: number, x: number, y: number): void {
		this.cells.push({ index, x, y, claimedBy: null, attackedBy: new Set() })
		this.coordIndex.set(x * this.sideLength + y, index)
	}

	indexAt(x: number, y: number): number | undefined {
		if (x < 0 || x >= this.sideLength || y < 0 || y >= this.sideLength) {
			return undefined
		}

		return this.coordIndex.get(x * this.sideLength + y)
	}
}

export interface PieceInstance {
	readonly index: number
	readonly name: string
	readonly color: string
	readonly attackOffsets: Coord[]
	scanIndex: number
}

export function makePieceInstances(names: readonly string[], colors: readonly string[], specs: Record<string, Coord> = LEAPER_SPECS): PieceInstance[] {
	return names.map((name, i) => {
		const base = specs[name]
		if (!base) {
			throw new Error(`Unknown piece: ${name}`)
		}

		return {
			index: i,
			name,
			color: colors[i] ?? '#888888',
			attackOffsets: leaperOffsets(base),
			scanIndex: 0
		}
	})
}

export interface PlacementStep {
	pieceIndex: number
	cellIndex: number
	dirty: number[]
}

export function* placements(grid: SpiralGrid, pieces: PieceInstance[]): Generator<PlacementStep> {
	if (pieces.length === 0) {
		return
	}

	while (true) {
		let placed = false
		for (const piece of pieces) {
			const cellIndex = findNextClaimable(grid, piece)
			if (cellIndex === null) {
				continue
			}
			const dirty = applyPlacement(grid, piece, cellIndex)
			piece.scanIndex = cellIndex + 1
			placed = true

			yield { pieceIndex: piece.index, cellIndex, dirty }
		}

		if (!placed) {
			break
		}
	}
}

function findNextClaimable(grid: SpiralGrid, piece: PieceInstance): number | null {
	for (let i = piece.scanIndex; i < grid.totalCells; i++) {
		const cell = grid.cells[i]

		if (cell.claimedBy !== null) {
			continue
		}

		let blocked = false
		for (const attacker of cell.attackedBy) {
			if (attacker !== piece.index) {
				blocked = true
				break
			}
		}

		if (blocked) {
			continue
		}

		return i
	}

	return null
}

function applyPlacement(grid: SpiralGrid, piece: PieceInstance, cellIndex: number): number[] {
	const cell = grid.cells[cellIndex]
	cell.claimedBy = piece.index
	const dirty: number[] = [cellIndex]

	for (const [dx, dy] of piece.attackOffsets) {
		const idx = grid.indexAt(cell.x + dx, cell.y + dy)
		if (idx === undefined) {
			continue
		}

		grid.cells[idx].attackedBy.add(piece.index)
		dirty.push(idx)
	}

	return dirty
}
