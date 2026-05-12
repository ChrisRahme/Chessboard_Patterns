<script setup lang="ts">
import { ref, watch, watchEffect, computed } from 'vue'
import type { AnimationData } from '../lib/animator'

const props = defineProps<{ data: AnimationData }>()

const canvas = ref<HTMLCanvasElement>()
const zoom = ref(1)
const downloading = ref(false)

watch(
	() => props.data,
	() => {
		zoom.value = 1
	}
)

watchEffect(
	() => {
		const c = canvas.value

		const data = props.data
		if (!c) {
			return
		}

		c.width = data.sideLength
		c.height = data.sideLength
		c.getContext('2d')!.putImageData(data.finalImageData, 0, 0)
	},
	{ flush: 'post' }
)

const canvasStyle = computed(() => ({
	imageRendering: 'pixelated' as const,
	width: `${zoom.value * 100}%`,
	aspectRatio: '1 / 1'
}))

async function downloadImage(): Promise<void> {
	const c = canvas.value
	if (!c) {
		return
	}

	downloading.value = true

	try {
		const MAX_PX = 4096
		const sideLength = props.data.sideLength
		const scale = Math.max(1, Math.floor(MAX_PX / sideLength))
		const target = document.createElement('canvas')
		target.width = sideLength * scale
		target.height = sideLength * scale
		const ctx = target.getContext('2d')!
		ctx.imageSmoothingEnabled = false
		ctx.drawImage(c, 0, 0, target.width, target.height)

		await new Promise<void>((resolve) => {
			target.toBlob((blob) => {
				if (!blob) {
					resolve()
					return
				}

				const url = URL.createObjectURL(blob)
				const a = document.createElement('a')
				a.href = url
				a.download = `spiral-size${props.data.size}-${props.data.pieceNames.join(',')}.png`
				a.click()
				URL.revokeObjectURL(url)
				resolve()
			}, 'image/png')
		})
	} finally {
		downloading.value = false
	}
}
</script>

<template>
	<div class="space-y-3">
		<div class="flex justify-between items-baseline">
			<h2 class="text-sm font-semibold uppercase tracking-wide text-zinc-400">Final image</h2>
			<span class="text-xs text-zinc-500">{{ data.sideLength }}×{{ data.sideLength }} px · {{ zoom }}× view</span>
		</div>
		<div class="bg-zinc-900/60 border border-zinc-800 rounded-xl p-3 shadow-sm">
			<div class="w-full aspect-square overflow-auto rounded-md bg-white">
				<canvas ref="canvas" :style="canvasStyle" class="block" />
			</div>
		</div>
		<div class="space-y-2">
			<div class="flex gap-3 items-center h-10">
				<span class="text-xs text-zinc-500 shrink-0">Zoom</span>
				<input type="range" min="1" max="32" v-model.number="zoom" class="flex-1 min-w-[120px] accent-emerald-500" />
				<span class="text-xs text-zinc-400 w-10 text-right tabular-nums">{{ zoom }}×</span>
			</div>
			<div class="flex gap-2 flex-wrap">
				<button type="button" @click="downloadImage" :disabled="downloading" class="px-3 py-1.5 text-sm bg-emerald-700 hover:bg-emerald-600 disabled:opacity-50 rounded-md transition">
					{{ downloading ? 'Saving…' : 'Download image' }}
				</button>
			</div>
		</div>
	</div>
</template>
