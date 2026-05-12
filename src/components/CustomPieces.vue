<script setup lang="ts">
import { computed } from 'vue'
import { LEAPER_SPECS, builtInCoordKeys, canonicalCoordKey, capitalize, pickRandomPieceName, type CustomPiece } from '../lib/pieces'

const props = defineProps<{ pieces: CustomPiece[] }>()
const emit = defineEmits<{ 'update:pieces': [v: CustomPiece[]] }>()

const BUILT_IN_COORD_KEYS = builtInCoordKeys()

function usedNames(): Set<string> {
	const set = new Set<string>(Object.keys(LEAPER_SPECS))

	for (const p of props.pieces) {
		const n = p.name.trim().toLowerCase()
		if (n) {
			set.add(n)
		}
	}

	return set
}

function add(): void {
	const name = pickRandomPieceName(usedNames())
	emit('update:pieces', [...props.pieces, { name, a: 1, b: 3 }])
}

function remove(i: number): void {
	emit(
		'update:pieces',
		props.pieces.filter((_, idx) => idx !== i)
	)
}

function update(i: number, patch: Partial<CustomPiece>): void {
	const next = props.pieces.map((p, idx) => (idx === i ? { ...p, ...patch } : p))
	emit('update:pieces', next)
}

const nameCounts = computed(() => {
	const counts = new Map<string, number>()

	for (const p of props.pieces) {
		const n = p.name.trim().toLowerCase()
		if (n) {
			counts.set(n, (counts.get(n) ?? 0) + 1)
		}
	}

	return counts
})

const coordCounts = computed(() => {
	const counts = new Map<string, number>()

	for (const p of props.pieces) {
		if (!Number.isInteger(p.a) || !Number.isInteger(p.b) || p.a < 0 || p.b < 0) {
			continue
		} else if (p.a === 0 && p.b === 0) {
			continue
		}

		const key = canonicalCoordKey(p.a, p.b)
		counts.set(key, (counts.get(key) ?? 0) + 1)
	}

	return counts
})

function nameIssue(piece: CustomPiece): string | null {
	const name = piece.name.trim().toLowerCase()

	if (!name) {
		return 'Required'
	}

	if (name in LEAPER_SPECS) {
		return 'Conflicts with built-in'
	}

	if ((nameCounts.value.get(name) ?? 0) > 1) {
		return 'Duplicate name'
	}

	return null
}

function offsetIssue(piece: CustomPiece): string | null {
	if (!Number.isInteger(piece.a) || piece.a < 0) {
		return 'a must be a non-negative integer'
	}

	if (!Number.isInteger(piece.b) || piece.b < 0) {
		return 'b must be a non-negative integer'
	}

	if (piece.a === 0 && piece.b === 0) {
		return "a and b can't both be 0"
	}

	const key = canonicalCoordKey(piece.a, piece.b)

	if (BUILT_IN_COORD_KEYS.has(key)) {
		return 'Same leap as a built-in piece'
	}

	if ((coordCounts.value.get(key) ?? 0) > 1) {
		return 'Duplicate leap (x,y) ≡ (y,x)'
	}

	return null
}
</script>

<template>
	<section class="bg-zinc-900/60 border border-zinc-800 rounded-xl p-4 shadow-sm">
		<div class="flex justify-between items-center mb-3">
			<h3 class="text-sm font-semibold text-zinc-200">Custom pieces</h3>
			<span v-if="pieces.length > 0" class="text-xs text-zinc-500">{{ pieces.length }} defined</span>
		</div>

		<div class="space-y-2">
			<div v-for="(piece, i) in pieces" :key="i" class="space-y-1">
				<div class="flex items-center gap-1.5">
					<input
						:value="capitalize(piece.name)"
						@input="update(i, { name: ($event.target as HTMLInputElement).value.toLowerCase() })"
						placeholder="Name"
						class="flex-1 min-w-0 bg-zinc-950 border rounded-md px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/40 transition"
						:class="nameIssue(piece) ? 'border-red-700' : 'border-zinc-700'"
					/>
					<input
						type="number"
						min="0"
						max="20"
						:value="piece.a"
						@input="update(i, { a: +($event.target as HTMLInputElement).value })"
						class="w-12 bg-zinc-950 border rounded-md px-1.5 py-1.5 text-sm text-center tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-500/40 transition"
						:class="offsetIssue(piece) ? 'border-red-700' : 'border-zinc-700'"
						aria-label="a"
					/>
					<input
						type="number"
						min="0"
						max="20"
						:value="piece.b"
						@input="update(i, { b: +($event.target as HTMLInputElement).value })"
						class="w-12 bg-zinc-950 border rounded-md px-1.5 py-1.5 text-sm text-center tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-500/40 transition"
						:class="offsetIssue(piece) ? 'border-red-700' : 'border-zinc-700'"
						aria-label="b"
					/>
					<button type="button" @click="remove(i)" class="w-7 h-7 flex items-center justify-center rounded-md text-zinc-400 hover:text-red-300 hover:bg-red-900/30 transition" :aria-label="`Remove custom piece ${i + 1}`">×</button>
				</div>
				<p v-if="nameIssue(piece) || offsetIssue(piece)" class="text-xs text-red-400 pl-1">
					{{ nameIssue(piece) ?? offsetIssue(piece) }}
				</p>
			</div>

			<button type="button" @click="add" class="w-full py-1.5 text-sm text-zinc-400 hover:text-emerald-300 hover:border-emerald-700 border border-dashed border-zinc-700 rounded-md transition">+ Add custom piece</button>
		</div>

		<p class="text-xs text-zinc-500 mt-3">Create an (a, b) leaper. For example (1, 2) is the knight.</p>
	</section>
</template>
