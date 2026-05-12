<script setup lang="ts">
import { computed } from 'vue'
import type { AnimationData } from '../lib/animator'
import type { Playback } from '../lib/playback'
import { capitalize } from '../lib/pieces'

const props = defineProps<{ data: AnimationData; playback: Playback }>()

interface Row {
	label: string
	color: string
	count: number
	borderColor?: string
}

const rows = computed<Row[]>(() => {
	const stats = props.playback.stats.value

	const out: Row[] = props.data.pieceNames.map((name, i) => ({
		label: `${capitalize(name)} #${i + 1}`,
		color: props.data.colors[i],
		count: stats.byPiece[i] ?? 0
	}))

	out.push({
		label: 'Unclaimable',
		color: '#000000',
		count: stats.unclaimable
	})

	out.push({
		label: 'Unclaimed',
		color: '#ffffff',
		count: stats.empty,
		borderColor: '#3f3f46'
	})

	return out
})

function pct(count: number): number {
	const total = props.playback.stats.value.total
	return total === 0 ? 0 : (count / total) * 100
}
</script>

<template>
	<section class="bg-zinc-900/60 border border-zinc-800 rounded-xl p-5 space-y-4 shadow-sm">
		<div class="flex justify-between items-baseline">
			<h2 class="text-sm font-semibold uppercase tracking-wide text-zinc-400">Stats</h2>
			<span class="text-xs text-zinc-500">{{ data.totalCells.toLocaleString() }} cells · {{ data.sideLength }}×{{ data.sideLength }}</span>
		</div>
		<div class="space-y-3 sm:space-y-2">
			<div v-for="row in rows" :key="row.label" class="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">
				<div class="w-4 h-4 rounded-sm flex-shrink-0 border" :style="{ backgroundColor: row.color, borderColor: row.borderColor ?? '#3f3f46' }" />
				<span class="flex-1 sm:flex-none sm:w-32 min-w-0 truncate text-zinc-300">{{ row.label }}</span>
				<div class="order-last w-full sm:order-none sm:w-auto sm:flex-1 h-5 bg-zinc-800 rounded-md overflow-hidden border border-zinc-800">
					<div class="h-full transition-[width] duration-100 border-r" :style="{ width: `${pct(row.count)}%`, backgroundColor: row.color, borderColor: row.borderColor ?? row.color }" />
				</div>
				<span class="sm:w-32 text-right tabular-nums text-zinc-300">
					{{ row.count.toLocaleString() }}
					<span class="text-zinc-500 text-xs ml-1">{{ pct(row.count).toFixed(1) }}%</span>
				</span>
			</div>
		</div>
	</section>
</template>
