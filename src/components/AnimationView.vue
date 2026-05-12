<script setup lang="ts">
import { ref, watchEffect, onBeforeUnmount, computed } from 'vue'
import type { AnimationData } from '../lib/animator'
import type { Playback } from '../lib/playback'

const props = defineProps<{ data: AnimationData; playback: Playback; videoBlob: Blob | null; videoStatus: 'idle' | 'recording' | 'ready' | 'error' }>()

const displayCanvas = ref<HTMLCanvasElement>()
const smallCanvas = document.createElement('canvas')
let ctx: CanvasRenderingContext2D | null = null
let smallCtx: CanvasRenderingContext2D | null = null
const dragging = ref(false)

function chooseScale(sideLength: number): number {
	return Math.max(2, Math.floor(800 / sideLength / 2) * 2)
}

function initCanvases(): void {
	if (!displayCanvas.value) {
		return
	}

	const scale = chooseScale(props.data.sideLength)
	displayCanvas.value.width = props.data.sideLength * scale
	displayCanvas.value.height = props.data.sideLength * scale
	ctx = displayCanvas.value.getContext('2d')

	if (!ctx) {
		return
	}

	ctx.imageSmoothingEnabled = false
	ctx.fillStyle = 'white'
	ctx.fillRect(0, 0, displayCanvas.value.width, displayCanvas.value.height)

	smallCanvas.width = props.data.sideLength
	smallCanvas.height = props.data.sideLength
	smallCtx = smallCanvas.getContext('2d')
}

function draw(): void {
	if (!ctx || !smallCtx || !displayCanvas.value) {
		return
	}

	smallCtx.putImageData(props.playback.imageData.value, 0, 0)
	ctx.drawImage(smallCanvas, 0, 0, displayCanvas.value.width, displayCanvas.value.height)
}

let lastData: AnimationData | null = null

watchEffect(
	() => {
		const data = props.data

		// track imageData so the effect re-runs on every frame update
		void props.playback.imageData.value

		if (data !== lastData) {
			lastData = data
			initCanvases()
		}

		draw()
	},
	{ flush: 'post' }
)

function togglePlay(): void {
	if (props.playback.isPlaying.value) {
		props.playback.stop()
	} else {
		props.playback.play()
	}
}

function onScrubInput(e: Event): void {
	dragging.value = true
	props.playback.pause()
	props.playback.seek(+(e.target as HTMLInputElement).value)
}

function onScrubChange(): void {
	dragging.value = false
}

const progressPercent = computed(() => {
	const total = props.playback.totalFrames

	if (total <= 0) {
		return 100
	}

	return (props.playback.currentFrame.value / total) * 100
})

function triggerDownload(blob: Blob, filename: string): void {
	const url = URL.createObjectURL(blob)
	const a = document.createElement('a')
	a.href = url
	a.download = filename
	a.click()
	URL.revokeObjectURL(url)
}

function downloadVideo(): void {
	if (!props.videoBlob) {
		return
	}

	triggerDownload(props.videoBlob, `spiral-size${props.data.size}-${props.data.pieceNames.join(',')}.webm`)
}

const downloadLabel = computed(() => {
	if (props.videoStatus === 'recording') {
		return 'Preparing video…'
	}

	if (props.videoStatus === 'error') {
		return 'Video failed'
	}

	return 'Download video'
})

onBeforeUnmount(() => props.playback.destroy())
</script>

<template>
	<div class="space-y-3">
		<div class="flex justify-between items-baseline">
			<h2 class="text-sm font-semibold uppercase tracking-wide text-zinc-400">Animation</h2>
			<span class="text-xs text-zinc-500">{{ data.totalPlacements.toLocaleString() }} placements · {{ data.fps.toFixed(1) }} fps</span>
		</div>
		<div class="bg-zinc-900/60 border border-zinc-800 rounded-xl p-3 shadow-sm">
			<div class="w-full aspect-square overflow-hidden rounded-md bg-white">
				<canvas ref="displayCanvas" class="w-full h-full block" style="image-rendering: pixelated" />
			</div>
		</div>
		<div class="space-y-2">
			<div class="flex items-center gap-3">
				<button type="button" @click="togglePlay" class="shrink-0 w-10 h-10 flex items-center justify-center rounded-full bg-zinc-800 hover:bg-zinc-700 transition shadow-sm" :aria-label="playback.isPlaying.value ? 'Stop' : 'Play'">
					<svg v-if="playback.isPlaying.value" viewBox="0 0 24 24" class="w-4 h-4 fill-current text-zinc-200"><rect x="6" y="6" width="12" height="12" rx="1.5" /></svg>
					<svg v-else viewBox="0 0 24 24" class="w-4 h-4 fill-current text-zinc-200"><path d="M7 5v14l12-7z" /></svg>
				</button>
				<div class="relative flex-1 h-5 flex items-center group">
					<div class="absolute inset-x-0 h-1.5 bg-zinc-800 rounded-full overflow-hidden">
						<div class="h-full bg-gradient-to-r from-emerald-500 to-emerald-400 rounded-full transition-[width]" :class="dragging ? 'duration-0' : 'duration-150'" :style="{ width: `${progressPercent}%` }" />
					</div>
					<div class="absolute w-3.5 h-3.5 bg-white rounded-full shadow ring-2 ring-emerald-500 pointer-events-none transition-[left]" :class="dragging ? 'duration-0 scale-110' : 'duration-150'" :style="{ left: `${progressPercent}%`, transform: 'translateX(-50%)' }" />
					<input type="range" min="0" :max="playback.totalFrames" step="1" :value="playback.currentFrame.value" @input="onScrubInput" @change="onScrubChange" class="absolute inset-0 w-full h-full opacity-0 cursor-pointer" aria-label="Playback progress" />
				</div>
				<span class="text-xs text-zinc-500 tabular-nums shrink-0 w-10 text-right">{{ progressPercent.toFixed(0) }}%</span>
			</div>
			<div class="flex gap-2 flex-wrap">
				<button type="button" @click="downloadVideo" :disabled="videoStatus !== 'ready' || !videoBlob" class="px-3 py-1.5 text-sm bg-emerald-700 hover:bg-emerald-600 disabled:opacity-50 disabled:cursor-not-allowed rounded-md transition">
					{{ downloadLabel }}
				</button>
			</div>
		</div>
	</div>
</template>
