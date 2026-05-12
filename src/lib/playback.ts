import { ref, shallowRef, type Ref, type ShallowRef } from 'vue'
import { SpiralGrid, placements, makePieceInstances, type PieceInstance } from './spiral'
import { PixelBuffer, paintDirty } from './render'
import type { Rgb } from './colors'
import { mergePieceSpecs } from './pieces'
import type { AnimationData } from './animator'

export interface CurrentStats {
	byPiece: number[]
	unclaimable: number
	empty: number
	claimed: number
	total: number
}

interface InternalState {
	grid: SpiralGrid
	pieces: PieceInstance[]
	buffer: PixelBuffer
	tintCache: Map<number, Rgb>
	gen: Generator<{ pieceIndex: number; cellIndex: number; dirty: number[] }, void, unknown>
	applied: number
	cellCategory: Uint8Array
	byPiece: number[]
	unclaimable: number
	empty: number
	claimed: number
}

function freshState(data: AnimationData): InternalState {
	const specs = mergePieceSpecs(data.customPieces)
	const grid = new SpiralGrid(data.size)
	const pieces = makePieceInstances(data.pieceNames, data.colors, specs)

	return {
		grid,
		pieces,
		buffer: new PixelBuffer(grid.sideLength, grid.sideLength),
		tintCache: new Map(),
		gen: placements(grid, pieces),
		applied: 0,
		cellCategory: new Uint8Array(grid.totalCells),
		byPiece: new Array(pieces.length).fill(0),
		unclaimable: 0,
		empty: grid.totalCells,
		claimed: 0
	}
}

function advanceOne(s: InternalState): boolean {
	const next = s.gen.next()
	if (next.done) {
		return false
	}

	const step = next.value
	paintDirty(s.buffer, s.grid.cells, s.pieces, step.dirty, s.tintCache)

	for (const idx of step.dirty) {
		const cell = s.grid.cells[idx]
		const prev = s.cellCategory[idx]
		let nextCat = 0

		if (cell.claimedBy !== null) {
			nextCat = 1
		} else if (cell.attackedBy.size >= 2) {
			nextCat = 2
		}

		if (prev !== nextCat) {
			if (prev === 0) {
				s.empty--
			}

			if (nextCat === 1) {
				s.byPiece[cell.claimedBy!]++
				s.claimed++
			} else if (nextCat === 2) {
				s.unclaimable++
			}

			s.cellCategory[idx] = nextCat
		}
	}

	s.applied++

	return true
}

export interface Playback {
	currentFrame: Readonly<Ref<number>>
	isPlaying: Readonly<Ref<boolean>>
	readonly totalFrames: number
	imageData: Readonly<ShallowRef<ImageData>>
	stats: Readonly<Ref<CurrentStats>>
	play(): void
	pause(): void
	stop(): void
	seek(frame: number): void
	destroy(): void
}

export function createPlayback(data: AnimationData): Playback {
	let s = freshState(data)
	const currentFrame = ref(0)
	const isPlaying = ref(false)
	const imageData = shallowRef<ImageData>(new ImageData(s.buffer.data, s.buffer.width, s.buffer.height))
	const stats = ref<CurrentStats>(snapshotStats(s))
	const totalFrames = data.schedule.length
	const frameInterval = 1000 / data.fps

	let rafId: number | null = null
	let lastTime = 0
	let accumulator = 0

	function snapshotStats(state: InternalState): CurrentStats {
		return {
			byPiece: [...state.byPiece],
			unclaimable: state.unclaimable,
			empty: state.empty,
			claimed: state.claimed,
			total: state.grid.totalCells
		}
	}

	function publish(): void {
		imageData.value = new ImageData(s.buffer.data, s.buffer.width, s.buffer.height)
		stats.value = snapshotStats(s)
	}

	function reset(): void {
		s = freshState(data)
		currentFrame.value = 0
		publish()
	}

	function advanceToTarget(target: number): void {
		while (s.applied < target) {
			if (!advanceOne(s)) {
				break
			}
		}
	}

	function seek(frame: number): void {
		const target = Math.max(0, Math.min(totalFrames, Math.floor(frame)))
		if (target < currentFrame.value) {
			reset()
		}
		const placementTarget = target === 0 ? 0 : data.schedule[target - 1]
		advanceToTarget(placementTarget)
		currentFrame.value = target
		publish()
	}

	function tick(now: number): void {
		if (!isPlaying.value) {
			return
		}
		const elapsed = now - lastTime
		lastTime = now
		accumulator += elapsed

		let advanced = false
		while (accumulator >= frameInterval && currentFrame.value < totalFrames) {
			const target = data.schedule[currentFrame.value]
			advanceToTarget(target)
			currentFrame.value++
			accumulator -= frameInterval
			advanced = true
		}

		if (advanced) {
			publish()
		}

		if (currentFrame.value >= totalFrames) {
			isPlaying.value = false
			rafId = null
			return
		}

		rafId = requestAnimationFrame(tick)
	}

	function play(): void {
		if (isPlaying.value) {
			return
		}

		if (currentFrame.value >= totalFrames) {
			reset()
		}

		isPlaying.value = true
		lastTime = performance.now()
		accumulator = 0
		rafId = requestAnimationFrame(tick)
	}

	function pause(): void {
		if (!isPlaying.value) {
			return
		}

		isPlaying.value = false

		if (rafId !== null) {
			cancelAnimationFrame(rafId)
			rafId = null
		}
	}

	function stop(): void {
		pause()
		seek(totalFrames)
	}

	function destroy(): void {
		pause()
	}

	return { currentFrame, isPlaying, totalFrames, imageData, stats, play, pause, stop, seek, destroy }
}
