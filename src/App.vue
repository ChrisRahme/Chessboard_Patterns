<script setup lang="ts">
import { ref, shallowRef, watch, computed, onBeforeUnmount } from 'vue'
import { generateDefaultColors } from './lib/colors'
import { generate, recordVideo, type AnimationData } from './lib/animator'
import { createPlayback, type Playback } from './lib/playback'
import { LEAPER_SPECS, type CustomPiece } from './lib/pieces'
import { load, save } from './lib/storage'
import Controls from './components/Controls.vue'
import CustomPieces from './components/CustomPieces.vue'
import AnimationView from './components/AnimationView.vue'
import ImageView from './components/ImageView.vue'
import Stats from './components/Stats.vue'
import youtubeIcon from './assets/youtube.svg'
import portfolioIcon from './assets/portfolio.svg'

interface PersistedSettings {
	size: number
	duration: number
	pieces: string[]
	colors: string[]
}

const DEFAULT_SETTINGS: PersistedSettings = {
	size: 20,
	duration: 5,
	pieces: ['knight', 'knight'],
	colors: generateDefaultColors(2)
}

function clamp(v: number, lo: number, hi: number): number {
	return Math.max(lo, Math.min(hi, v))
}

const storedSettings = load<Partial<PersistedSettings>>('settings', {})
const storedCustom = load<CustomPiece[]>('custom-pieces', [])

const customPieces = ref<CustomPiece[]>(Array.isArray(storedCustom) ? storedCustom : [])

const size = ref(typeof storedSettings.size === 'number' ? clamp(storedSettings.size, 2, 1000) : DEFAULT_SETTINGS.size)
const duration = ref(typeof storedSettings.duration === 'number' ? clamp(storedSettings.duration, 1, 60) : DEFAULT_SETTINGS.duration)
const pieces = ref<string[]>(Array.isArray(storedSettings.pieces) && storedSettings.pieces.length > 0 ? storedSettings.pieces : DEFAULT_SETTINGS.pieces)
const colors = ref<string[]>(Array.isArray(storedSettings.colors) && storedSettings.colors.length === pieces.value.length ? storedSettings.colors : generateDefaultColors(pieces.value.length))

const customPieceNames = computed(() => {
	const seen = new Set<string>()
	const out: string[] = []

	for (const p of customPieces.value) {
		const name = p.name.trim()
		if (!name || name in LEAPER_SPECS || seen.has(name)) {
			continue
		}

		seen.add(name)
		out.push(name)
	}

	return out
})

const data = shallowRef<AnimationData | null>(null)
const playback = shallowRef<Playback | null>(null)
const generating = ref(false)
const error = ref<string | null>(null)

const videoBlob = shallowRef<Blob | null>(null)
const videoStatus = ref<'idle' | 'recording' | 'ready' | 'error'>('idle')
let currentRecordingToken = 0

watch(
	() => pieces.value.length,
	(n, prev) => {
		if (n === colors.value.length) {
			return
		} else if (n > colors.value.length) {
			const extras = generateDefaultColors(n).slice(prev)
			colors.value = [...colors.value, ...extras]
		} else {
			colors.value = colors.value.slice(0, n)
		}
	}
)

watch(
	[size, duration, pieces, colors],
	() => {
		save('settings', {
			size: size.value,
			duration: duration.value,
			pieces: [...pieces.value],
			colors: [...colors.value]
		} satisfies PersistedSettings)
	},
	{ deep: true }
)

watch(customPieces, () => save('custom-pieces', customPieces.value), { deep: true })

async function generateAnimation(): Promise<void> {
	playback.value?.destroy()
	data.value = null
	playback.value = null
	generating.value = true
	error.value = null

	await new Promise<void>((r) => requestAnimationFrame(() => r()))

	try {
		const next = await generate(size.value, [...pieces.value], [...colors.value], duration.value, { customPieces: customPieces.value })
		data.value = next
		const pb = createPlayback(next)
		playback.value = pb
		pb.play()
		startBackgroundRecording(next)
	} catch (e) {
		error.value = e instanceof Error ? e.message : String(e)
	} finally {
		generating.value = false
	}
}

async function startBackgroundRecording(animation: AnimationData): Promise<void> {
	const token = ++currentRecordingToken
	videoBlob.value = null
	videoStatus.value = 'recording'
	const signal = { cancelled: false }

	const cleanup = (): void => {
		if (token !== currentRecordingToken) signal.cancelled = true
	}

	const unwatch = watch(data, cleanup)

	try {
		const { blob, cancelled } = await recordVideo(animation, signal)
		if (token !== currentRecordingToken) {
			return
		}

		if (cancelled) {
			videoStatus.value = 'idle'
			return
		}

		videoBlob.value = blob
		videoStatus.value = 'ready'
	} catch (e) {
		if (token === currentRecordingToken) {
			videoStatus.value = 'error'
			console.error('Video recording failed:', e)
		}
	} finally {
		unwatch()
	}
}

onBeforeUnmount(() => {
	playback.value?.destroy()
	currentRecordingToken++
})
</script>

<template>
	<div class="min-h-screen flex flex-col bg-gradient-to-b from-zinc-950 to-black">
		<header class="border-b border-zinc-800/80 px-6 py-4 backdrop-blur-sm">
			<h1 class="text-xl font-semibold tracking-tight bg-gradient-to-r from-emerald-300 to-emerald-500 bg-clip-text text-transparent">Amazing Chessboard Patterns</h1>
			<p class="text-xs text-zinc-500 mt-0.5">Spiral placement of (fairy) chess leapers: each color claims a cell only if no opposing piece attacks it.</p>
		</header>

		<main class="flex-1 px-6 py-6 grid gap-6 lg:grid-cols-[320px_1fr]">
			<aside class="space-y-4">
				<Controls v-model:size="size" v-model:pieces="pieces" v-model:colors="colors" v-model:duration="duration" :custom-piece-names="customPieceNames" :generating="generating" @generate="generateAnimation" />
				<CustomPieces v-model:pieces="customPieces" />
			</aside>

			<section class="min-w-0 relative">
				<Transition name="fade" mode="out-in">
					<div v-if="generating" key="loading" class="flex flex-col items-center justify-center gap-3 py-32">
						<div class="w-12 h-12 rounded-full border-4 border-zinc-800 border-t-emerald-500 animate-spin" />
						<p class="text-sm text-zinc-500">Generating…</p>
					</div>

					<div v-else-if="error" key="error" class="bg-red-950/60 border border-red-800 text-red-200 rounded-lg p-3 text-sm">
						{{ error }}
					</div>

					<div v-else-if="data && playback" key="content" class="space-y-6">
						<div class="grid gap-6 xl:grid-cols-2">
							<AnimationView :data="data" :playback="playback" :video-blob="videoBlob" :video-status="videoStatus" />
							<ImageView :data="data" />
						</div>

						<Stats :data="data" :playback="playback" />
					</div>

					<div v-else key="empty" class="text-zinc-500 text-sm py-32 text-center">Configure the parameters on the left and click <span class="text-emerald-400">Generate</span>.</div>
				</Transition>
			</section>
		</main>

		<footer class="border-t border-zinc-800/80 px-6 py-4 mt-4 text-xs text-zinc-400">
			<div class="flex flex-col gap-3 sm:flex-row sm:justify-between sm:items-center">
				<div class="flex flex-col gap-2 sm:flex-row sm:items-center sm:flex-wrap sm:gap-3">
					<div class="flex items-center gap-2 sm:gap-3">
						<span class="text-zinc-500">Idea from</span>
						<a href="https://www.youtube.com/@numberphile" target="_blank" rel="noopener" class="font-medium text-zinc-300 hover:text-emerald-300 transition">Numberphile</a>
						<span class="hidden sm:inline text-zinc-600">·</span>
					</div>
					<a href="https://www.youtube.com/watch?v=UiX4CFIiegM" target="_blank" rel="noopener" class="flex items-center gap-1.5 hover:text-emerald-300 transition" title="Red &amp; Black Knights">
						<img :src="youtubeIcon" class="w-4 h-4" alt="" />
						<span>Red &amp; Black Knights</span>
					</a>
					<a href="https://www.youtube.com/watch?v=VgmDuBCayPw" target="_blank" rel="noopener" class="flex items-center gap-1.5 hover:text-emerald-300 transition" title="Amazing Chessboard Patterns">
						<img :src="youtubeIcon" class="w-4 h-4" alt="" />
						<span>Amazing Chessboard Patterns</span>
					</a>
				</div>
				<div class="sm:hidden border-t border-zinc-800/60" />
				<a href="https://chrisrahme.dev" target="_blank" rel="noopener" class="flex items-center gap-2 text-zinc-400 hover:text-emerald-300 transition">
					<span>Made by</span>
					<img :src="portfolioIcon" class="w-5 h-5" alt="" />
					<span>chrisrahme.dev</span>
				</a>
			</div>
		</footer>
	</div>
</template>
