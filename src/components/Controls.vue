<script setup lang="ts">
import { BUILT_IN_NAMES, capitalize } from '../lib/pieces'
import { generateDefaultColors } from '../lib/colors'

const props = defineProps<{
	size: number
	pieces: string[]
	colors: string[]
	duration: number
	customPieceNames: readonly string[]
	generating: boolean
}>()

const emit = defineEmits<{
	'update:size': [v: number]
	'update:pieces': [v: string[]]
	'update:colors': [v: string[]]
	'update:duration': [v: number]
	generate: []
}>()

function addPiece(): void {
	const nextLen = props.pieces.length + 1
	emit('update:pieces', [...props.pieces, 'knight'])
	emit('update:colors', generateDefaultColors(nextLen))
}

function removePiece(i: number): void {
	if (props.pieces.length <= 1) return
	emit(
		'update:pieces',
		props.pieces.filter((_, idx) => idx !== i)
	)
	emit(
		'update:colors',
		props.colors.filter((_, idx) => idx !== i)
	)
}

function setPiece(i: number, name: string): void {
	const next = [...props.pieces]
	next[i] = name
	emit('update:pieces', next)
}

function setColor(i: number, color: string): void {
	const next = [...props.colors]
	next[i] = color
	emit('update:colors', next)
}

function resetColors(): void {
	emit('update:colors', generateDefaultColors(props.pieces.length))
}
</script>

<template>
	<section class="bg-zinc-900/60 border border-zinc-800 rounded-xl p-4 shadow-sm space-y-5">
		<div>
			<label class="flex items-baseline justify-between text-sm font-medium mb-2">
				<span>Size</span>
				<span class="text-zinc-500 text-xs">{{ size }} · {{ 2 * size - 1 }}×{{ 2 * size - 1 }} cells</span>
			</label>
			<input type="range" min="2" max="1000" :value="size" @input="emit('update:size', +($event.target as HTMLInputElement).value)" class="w-full accent-emerald-500" />
		</div>

		<div>
			<label class="flex items-baseline justify-between text-sm font-medium mb-2">
				<span>Duration</span>
				<span class="text-zinc-500 text-xs">{{ duration }}s</span>
			</label>
			<input type="range" min="1" max="60" :value="duration" @input="emit('update:duration', +($event.target as HTMLInputElement).value)" class="w-full accent-emerald-500" />
		</div>

		<div>
			<div class="flex justify-between items-center mb-2">
				<span class="text-sm font-medium">Pieces</span>
				<button type="button" @click="resetColors" class="text-xs text-zinc-400 hover:text-emerald-300 transition">Reset colors</button>
			</div>
			<div class="space-y-2">
				<div v-for="(piece, i) in pieces" :key="i" class="flex items-center gap-2">
					<input type="color" :value="colors[i]" @input="setColor(i, ($event.target as HTMLInputElement).value)" class="w-7 h-7 rounded-md border border-zinc-700 bg-transparent shrink-0" :aria-label="`Color for piece ${i + 1}`" />
					<select :value="piece" @change="setPiece(i, ($event.target as HTMLSelectElement).value)" class="flex-1 min-w-0 bg-zinc-950 border border-zinc-700 rounded-md px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/40 transition">
						<optgroup label="Built-in">
							<option v-for="name in BUILT_IN_NAMES" :key="name" :value="name">
								{{ capitalize(name) }}
							</option>
						</optgroup>
						<optgroup v-if="customPieceNames.length" label="Custom">
							<option v-for="name in customPieceNames" :key="name" :value="name">
								{{ capitalize(name) }}
							</option>
						</optgroup>
					</select>
					<button type="button" @click="removePiece(i)" :disabled="pieces.length <= 1" class="w-7 h-7 flex items-center justify-center rounded-md text-zinc-400 hover:text-red-300 hover:bg-red-900/30 disabled:opacity-30 transition" :aria-label="`Remove piece ${i + 1}`">×</button>
				</div>
				<button type="button" @click="addPiece" class="w-full py-1.5 text-sm text-zinc-400 hover:text-emerald-300 hover:border-emerald-700 border border-dashed border-zinc-700 rounded-md transition">+ Add piece</button>
			</div>
		</div>

		<button
			type="button"
			@click="emit('generate')"
			:disabled="generating"
			class="w-full py-2.5 bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-500 hover:to-emerald-400 disabled:from-zinc-700 disabled:to-zinc-700 disabled:text-zinc-400 rounded-lg font-medium shadow-md shadow-emerald-950/40 transition-colors"
		>
			{{ generating ? 'Generating…' : 'Generate' }}
		</button>
	</section>
</template>
