import { describe, expect, it } from 'vitest'
import {
  MAP_COLS,
  MAP_ROWS,
  bulletTargets,
  canMoveTo,
  countRemainingEnemies,
  createInitialState,
  directionAngle,
  getLevel,
  nextLevelIndex,
} from '../src/gameLogic.js'

describe('Tank Frontier game logic', () => {
  it('returns a complete level grid with a base and player spawn', () => {
    const level = getLevel(0)
    expect(level).toHaveLength(MAP_ROWS)
    expect(level.every((row) => row.length === MAP_COLS)).toBe(true)
    expect(level.join('')).toContain('B')
    expect(level.join('')).toContain('P')
  })

  it('rejects movement into walls or tanks', () => {
    const candidate = { x: 40, y: 40, size: 28 }
    expect(canMoveTo(candidate, [{ x: 40, y: 40, size: 40 }], [])).toBe(false)
    expect(canMoveTo(candidate, [], [{ x: 40, y: 40, size: 28 }])).toBe(false)
    expect(canMoveTo({ x: 200, y: 200, size: 28 }, [], [])).toBe(true)
  })

  it('keeps projectile ownership rules explicit', () => {
    expect(bulletTargets('player', 'enemy')).toBe(true)
    expect(bulletTargets('player', 'base')).toBe(false)
    expect(bulletTargets('enemy', 'player')).toBe(true)
    expect(bulletTargets('enemy', 'enemy')).toBe(false)
  })

  it('advances through three levels and stops after the last one', () => {
    expect(nextLevelIndex(0)).toBe(1)
    expect(nextLevelIndex(2)).toBe(null)
  })

  it('counts active and pending enemies together', () => {
    expect(countRemainingEnemies({ enemies: [{ id: 1 }], pendingEnemies: 2 })).toBe(3)
    expect(countRemainingEnemies({ enemies: [], pendingEnemies: 0 })).toBe(0)
  })

  it('creates a fresh playable state', () => {
    const state = createInitialState()
    expect(state.screen).toBe('menu')
    expect(state.levelIndex).toBe(0)
    expect(state.player.lives).toBe(3)
  })

  it('maps tank directions to visual rotation angles', () => {
    expect(directionAngle('up')).toBe(0)
    expect(directionAngle('right')).toBe(Math.PI / 2)
    expect(directionAngle('down')).toBe(Math.PI)
    expect(directionAngle('left')).toBe(-Math.PI / 2)
  })
})
