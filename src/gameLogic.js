export const TILE_SIZE = 40
export const MAP_COLS = 24
export const MAP_ROWS = 16
export const ARENA_WIDTH = MAP_COLS * TILE_SIZE
export const ARENA_HEIGHT = MAP_ROWS * TILE_SIZE

const RAW_LEVELS = [
  [
    '########################',
    '#....+.....#......E...#',
    '#..++......#..+.......#',
    '#.............+.......#',
    '#..####..+...........##',
    '#..#.......#..........#',
    '#..#..+....#....+.....#',
    '#......+..............#',
    '#..+........+.........#',
    '#...........+.........#',
    '#..#......#...........#',
    '#..#..+...#....+......#',
    '#......+.........E....#',
    '#........#............#',
    '#.......B...P........#',
    '########################',
  ],
  [
    '########################',
    '#E....+.....#.........E#',
    '#..####.....#..++.....#',
    '#.....+..........+....#',
    '#........##..........##',
    '#..+.....##....+......#',
    '#..#...........#......#',
    '#..#..++++.....#......#',
    '#......+..............#',
    '#....+........+.......#',
    '#..#.......#..........#',
    '#..#..+....#....+.....#',
    '#......+.........E....#',
    '#........#............#',
    '#.......B...P........#',
    '########################',
  ],
  [
    '########################',
    '#E..+......#......+..E#',
    '#..####....#..++......#',
    '#.....+...............#',
    '#..+......##......+..##',
    '#..#..+...##..+.......#',
    '#..#.......#..........#',
    '#..#..++++.#..++++....#',
    '#......+..............#',
    '#....+........+.......#',
    '#..#.......#..........#',
    '#..#..+....#....+.....#',
    '#......+.........E....#',
    '#........#............#',
    '#.......B...P........#',
    '########################',
  ],
].map((level) => level.map((row) => row.padEnd(MAP_COLS, '.')))

export const DIRECTIONS = {
  up: { x: 0, y: -1 },
  right: { x: 1, y: 0 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
}

export function directionAngle(direction) {
  return { up: 0, right: Math.PI / 2, down: Math.PI, left: -Math.PI / 2 }[direction] ?? 0
}

export function getLevel(levelIndex = 0) {
  const index = Math.max(0, Math.min(levelIndex, RAW_LEVELS.length - 1))
  return RAW_LEVELS[index].map((row) => row.split(''))
}

export function canMoveTo(candidate, walls, tanks) {
  const overlaps = (item) => (
    candidate.x < item.x + item.size &&
    candidate.x + candidate.size > item.x &&
    candidate.y < item.y + item.size &&
    candidate.y + candidate.size > item.y
  )
  return !walls.some(overlaps) && !tanks.some(overlaps)
}

export function bulletTargets(owner, target) {
  if (owner === 'player') return target === 'enemy'
  if (owner === 'enemy') return target === 'player' || target === 'base'
  return false
}

export function nextLevelIndex(levelIndex) {
  const next = levelIndex + 1
  return next < RAW_LEVELS.length ? next : null
}

export function countRemainingEnemies(state) {
  return state.enemies.length + state.pendingEnemies
}

export function createInitialState() {
  return {
    screen: 'menu',
    levelIndex: 0,
    score: 0,
    muted: false,
    player: { x: 12 * TILE_SIZE + 6, y: 14 * TILE_SIZE + 6, size: 28, lives: 3, direction: 'up' },
    enemies: [],
    pendingEnemies: 0,
    bullets: [],
    walls: [],
    base: { x: 8 * TILE_SIZE, y: 14 * TILE_SIZE, size: TILE_SIZE, destroyed: false },
  }
}

export function parseLevel(levelIndex, previousState = createInitialState()) {
  const grid = getLevel(levelIndex)
  const walls = []
  const enemySpawns = []
  let playerSpawn = { x: 12 * TILE_SIZE + 6, y: 14 * TILE_SIZE + 6 }
  let base = { x: 8 * TILE_SIZE, y: 14 * TILE_SIZE, size: TILE_SIZE, destroyed: false }

  grid.forEach((row, rowIndex) => row.forEach((symbol, colIndex) => {
    const x = colIndex * TILE_SIZE
    const y = rowIndex * TILE_SIZE
    if (symbol === '#' || symbol === '+') walls.push({ x, y, size: TILE_SIZE, destructible: symbol === '+' })
    if (symbol === 'E') enemySpawns.push({ x: x + 6, y: y + 6 })
    if (symbol === 'P') playerSpawn = { x: x + 6, y: y + 6 }
    if (symbol === 'B') base = { x, y, size: TILE_SIZE, destroyed: false }
  }))

  return {
    ...createInitialState(),
    screen: 'playing',
    levelIndex,
    score: previousState.score,
    muted: previousState.muted,
    player: { ...previousState.player, ...playerSpawn, direction: 'up' },
    walls,
    base,
    enemySpawns,
    pendingEnemies: 3 + levelIndex * 2,
  }
}
