export type Coord = readonly [number, number]

export const LEAPER_SPECS: Record<string, Coord> = {
	wazir: [0, 1],
	dabbaba: [0, 2],
	ferz: [1, 1],
	knight: [1, 2],
	camel: [1, 3],
	giraffe: [1, 4],
	alfil: [2, 2],
	zebra: [2, 3],
	stag: [2, 4],
	tripper: [3, 3],
	antelope: [3, 4],
	commuter: [4, 4]
}

export const BUILT_IN_NAMES: readonly string[] = Object.freeze(Object.keys(LEAPER_SPECS))

export const RANDOM_PIECE_NAMES: readonly string[] = Object.freeze([
	'phoenix',
	'dragon',
	'hippogriff',
	'manticore',
	'basilisk',
	'chimera',
	'gryphon',
	'kraken',
	'leviathan',
	'minotaur',
	'pegasus',
	'sphinx',
	'wyvern',
	'gargoyle',
	'harpy',
	'banshee',
	'valkyrie',
	'satyr',
	'centaur',
	'cerberus',
	'hydra',
	'nymph',
	'golem',
	'jester',
	'oracle',
	'druid',
	'sorcerer',
	'ranger',
	'paladin',
	'archer',
	'lancer',
	'raven',
	'falcon',
	'viper',
	'scorpion',
	'panther',
	'jaguar',
	'lynx',
	'ocelot',
	'tiger',
	'wolf',
	'fox',
	'hawk',
	'owl',
	'eagle',
	'shark',
	'serpent',
	'spider'
])

export interface CustomPiece {
	name: string
	a: number
	b: number
}

export function capitalize(name: string): string {
	if (!name) return name
	return name.charAt(0).toUpperCase() + name.slice(1)
}

export function canonicalCoordKey(a: number, b: number): string {
	const [lo, hi] = a <= b ? [a, b] : [b, a]
	return `${lo},${hi}`
}

export function builtInCoordKeys(): Set<string> {
	const out = new Set<string>()
	for (const [a, b] of Object.values(LEAPER_SPECS)) {
		out.add(canonicalCoordKey(a, b))
	}
	return out
}

export function pickRandomPieceName(used: ReadonlySet<string>): string {
	const available = RANDOM_PIECE_NAMES.filter((n) => !used.has(n))
	const pool = available.length > 0 ? available : RANDOM_PIECE_NAMES
	return pool[Math.floor(Math.random() * pool.length)]
}

export function mergePieceSpecs(custom: readonly CustomPiece[]): Record<string, Coord> {
	const out: Record<string, Coord> = { ...LEAPER_SPECS }

	for (const piece of custom) {
		const name = piece.name.trim()
		if (!name || name in LEAPER_SPECS) {
			continue
		}

		out[name] = [piece.a, piece.b]
	}

	return out
}

export function leaperOffsets([a, b]: Coord): Coord[] {
	if (a === 0 && b === 0) {
		return [[0, 0]]
	}

	const pairs: Coord[] =
		a === b
			? [[a, b]]
			: [
					[a, b],
					[b, a]
				]

	const seen = new Set<string>()
	const out: Coord[] = []

	for (const [x, y] of pairs) {
		for (const sx of [-1, 1]) {
			for (const sy of [-1, 1]) {
				const dx = sx * x
				const dy = sy * y

				if (dx === 0 && dy === 0) {
					continue
				}

				const key = `${dx},${dy}`

				if (seen.has(key)) {
					continue
				}

				seen.add(key)
				out.push([dx, dy])
			}
		}
	}

	return out
}
