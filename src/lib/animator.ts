import { SpiralGrid, placements, makePieceInstances } from './spiral'
import { PixelBuffer, paintDirty, cellRgb } from './render'
import type { Rgb } from './colors'
import { mergePieceSpecs, type CustomPiece } from './pieces'

export interface SimulationStats {
	byPiece: number[]
	unclaimable: number
	empty: number
	total: number
}

export interface AnimationData {
	size: number
	sideLength: number
	totalCells: number
	pieceNames: string[]
	colors: string[]
	customPieces: CustomPiece[]
	totalPlacements: number
	schedule: number[]
	fps: number
	finalImageData: ImageData
	stats: SimulationStats
}

const DEFAULT_MAX_FPS = 60

export interface GenerateOptions {
	maxFps?: number
	customPieces?: readonly CustomPiece[]
}

function yieldToBrowser(): Promise<void> {
	return new Promise((r) => setTimeout(r, 0))
}

export async function generate(size: number, pieceNames: readonly string[], colors: readonly string[], durationSeconds: number, options: GenerateOptions = {}): Promise<AnimationData> {
	const maxFps = options.maxFps ?? DEFAULT_MAX_FPS
	const customPieces = options.customPieces ?? []
	const specs = mergePieceSpecs(customPieces)

	const YIELD_EVERY = 50000

	await yieldToBrowser()

	const grid = new SpiralGrid(size)
	const pieces = makePieceInstances(pieceNames, colors, specs)
	let totalPlacements = 0
	let stepsSinceYield = 0

	for (const _ of placements(grid, pieces)) {
		totalPlacements++
		stepsSinceYield++

		if (stepsSinceYield >= YIELD_EVERY) {
			stepsSinceYield = 0
			await yieldToBrowser()
		}
	}

	await yieldToBrowser()

	const buffer = new PixelBuffer(grid.sideLength, grid.sideLength)
	const tintCache = new Map<number, Rgb>()
	const byPiece = new Array<number>(pieces.length).fill(0)
	let unclaimable = 0
	let empty = 0
	stepsSinceYield = 0

	for (const cell of grid.cells) {
		const [r, g, b] = cellRgb(cell, pieces, tintCache)
		buffer.setPixel(cell.x, cell.y, r, g, b)

		if (cell.claimedBy !== null) {
			byPiece[cell.claimedBy]++
		} else if (cell.attackedBy.size >= 2) {
			unclaimable++
		} else {
			empty++
		}

		stepsSinceYield++
		if (stepsSinceYield >= YIELD_EVERY) {
			stepsSinceYield = 0
			await yieldToBrowser()
		}
	}

	const targetFrames = Math.max(1, Math.floor(durationSeconds * maxFps))
	const animFrames = Math.min(targetFrames, Math.max(totalPlacements, 1))
	const fps = animFrames / durationSeconds
	const schedule = buildSchedule(animFrames, totalPlacements)

	return {
		size,
		sideLength: grid.sideLength,
		totalCells: grid.totalCells,
		pieceNames: [...pieceNames],
		colors: [...colors],
		customPieces: customPieces.map((p) => ({ ...p })),
		totalPlacements,
		schedule,
		fps,
		finalImageData: buffer.toImageData(),
		stats: { byPiece, unclaimable, empty, total: grid.totalCells }
	}
}

function buildSchedule(frames: number, totalPlacements: number): number[] {
	if (frames <= 0) {
		return []
	} else if (totalPlacements <= 0) {
		return new Array<number>(frames).fill(0)
	}

	const out: number[] = []
	let prev = 0

	for (let i = 0; i < frames; i++) {
		let target = Math.round(((i + 1) / frames) ** 2 * totalPlacements)
		target = Math.max(target, prev + 1)
		target = Math.min(target, totalPlacements)
		out.push(target)
		prev = target
	}

	out[out.length - 1] = totalPlacements

	return out
}

export class AnimationPlayer {
	private cancelled = false

	async play(data: AnimationData, onFrame: (img: ImageData) => void, holdSeconds = 1): Promise<void> {
		this.cancelled = false

		// Fresh state every play
		const specs = mergePieceSpecs(data.customPieces)
		const grid = new SpiralGrid(data.size)
		const pieces = makePieceInstances(data.pieceNames, data.colors, specs)
		const buffer = new PixelBuffer(grid.sideLength, grid.sideLength)
		const tintCache = new Map<number, Rgb>()
		const gen = placements(grid, pieces)

		onFrame(buffer.toImageData())

		const frameInterval = 1000 / data.fps
		let count = 0
		let lastDraw = performance.now()

		for (const target of data.schedule) {
			if (this.cancelled) {
				return
			}

			while (count < target) {
				const next = gen.next()
				if (next.done) {
					break
				}

				paintDirty(buffer, grid.cells, pieces, next.value.dirty, tintCache)
				count++
			}

			onFrame(buffer.toImageData())
			const elapsed = performance.now() - lastDraw
			const wait = Math.max(0, frameInterval - elapsed)

			if (wait > 0) {
				await sleep(wait)
			}

			lastDraw = performance.now()
		}

		if (holdSeconds > 0 && !this.cancelled) {
			await sleep(holdSeconds * 1000)
		}
	}

	cancel(): void {
		this.cancelled = true
	}
}

function sleep(ms: number): Promise<void> {
	return new Promise((resolve) => setTimeout(resolve, ms))
}

export interface RecordResult {
	blob: Blob
	cancelled: boolean
}

export async function recordVideo(data: AnimationData, signal?: { cancelled: boolean }): Promise<RecordResult> {
	const sideLength = data.sideLength
	const scale = Math.max(2, Math.floor(800 / sideLength / 2) * 2)
	const canvas = document.createElement('canvas')
	canvas.width = sideLength * scale
	canvas.height = sideLength * scale
	const ctx = canvas.getContext('2d')!
	ctx.imageSmoothingEnabled = false
	ctx.fillStyle = 'white'
	ctx.fillRect(0, 0, canvas.width, canvas.height)

	const smallCanvas = document.createElement('canvas')
	smallCanvas.width = sideLength
	smallCanvas.height = sideLength
	const smallCtx = smallCanvas.getContext('2d')!

	const fps = Math.min(60, Math.max(1, Math.ceil(data.fps)))
	const stream = canvas.captureStream(fps)
	const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9') ? 'video/webm;codecs=vp9' : 'video/webm'
	const recorder = new MediaRecorder(stream, { mimeType: mime })
	const chunks: Blob[] = []

	recorder.ondataavailable = (e) => {
		if (e.data.size > 0) chunks.push(e.data)
	}

	const stopped = new Promise<void>((resolve) => {
		recorder.onstop = () => resolve()
	})

	recorder.start()
	const player = new AnimationPlayer()

	await player.play(data, (img) => {
		if (signal?.cancelled) {
			player.cancel()
			return
		}
		smallCtx.putImageData(img, 0, 0)
		ctx.drawImage(smallCanvas, 0, 0, canvas.width, canvas.height)
	})

	recorder.stop()
	await stopped

	const blob = new Blob(chunks, { type: 'video/webm' })

	return { blob, cancelled: !!signal?.cancelled }
}
