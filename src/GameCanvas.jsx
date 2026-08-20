import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react'
import spriteSheetUrl from './assets/tank-frontier-sprites.png'
import {
  ARENA_HEIGHT,
  ARENA_WIDTH,
  DIRECTIONS,
  TILE_SIZE,
  bulletTargets,
  canMoveTo,
  countRemainingEnemies,
  createInitialState,
  directionAngle,
  nextLevelIndex,
  parseLevel,
} from './gameLogic.js'

const PLAYER_SPEED = 230
const ENEMY_LIMIT = 3
const SPRITES = {
  player: { sx: 50, sy: 16, sw: 540, sh: 550 },
  enemy: { sx: 650, sy: 16, sw: 560, sh: 550 },
  base: { sx: 32, sy: 620, sw: 590, sh: 630 },
  brick: { sx: 690, sy: 700, sw: 315, sh: 500 },
  steel: { sx: 1000, sy: 700, sw: 270, sh: 500 },
}

function directionFromKeys(keys) {
  if (keys.ArrowUp || keys.KeyW) return ['up', DIRECTIONS.up]
  if (keys.ArrowRight || keys.KeyD) return ['right', DIRECTIONS.right]
  if (keys.ArrowDown || keys.KeyS) return ['down', DIRECTIONS.down]
  if (keys.ArrowLeft || keys.KeyA) return ['left', DIRECTIONS.left]
  return [null, null]
}

function rectFor(entity) {
  return { x: entity.x, y: entity.y, size: entity.size }
}

function moveEntity(entity, direction, distance, walls, tanks) {
  const next = { ...entity, x: entity.x + direction.x * distance, y: entity.y + direction.y * distance }
  const bounds = next.x >= 0 && next.y >= 0 && next.x + next.size <= ARENA_WIDTH && next.y + next.size <= ARENA_HEIGHT
  const blockers = walls.map(rectFor)
  const otherTanks = tanks.filter((tank) => tank !== entity).map(rectFor)
  if (bounds && canMoveTo(rectFor(next), blockers, otherTanks)) {
    entity.x = next.x
    entity.y = next.y
    return true
  }
  return false
}

function randomDirection() {
  const names = Object.keys(DIRECTIONS)
  const name = names[Math.floor(Math.random() * names.length)]
  return [name, DIRECTIONS[name]]
}

export const GameCanvas = forwardRef(function GameCanvas({ onHud, onScreen }, ref) {
  const canvasRef = useRef(null)
  const engineRef = useRef(null)
  const keysRef = useRef({})
  const imageRef = useRef(null)

  useImperativeHandle(ref, () => ({
    command(command) {
      engineRef.current?.command(command)
    },
    touch(direction, active) {
      engineRef.current?.touch(direction, active)
    },
  }), [])

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d')
    const image = new Image()
    image.src = spriteSheetUrl
    imageRef.current = image

    const initial = parseLevel(0, createInitialState())
    initial.screen = 'menu'
    engineRef.current = createEngine({ canvas, ctx, image, state: initial, onHud, onScreen, keysRef })
    engineRef.current.start()

    const onKeyDown = (event) => {
      const blocked = ['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft', 'Space']
      if (blocked.includes(event.code)) event.preventDefault()
      keysRef.current[event.code] = true
      engineRef.current?.key(event.code)
    }
    const onKeyUp = (event) => {
      keysRef.current[event.code] = false
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)

    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      engineRef.current?.stop()
      engineRef.current = null
    }
  }, [onHud, onScreen])

  return <canvas ref={canvasRef} width={ARENA_WIDTH} height={ARENA_HEIGHT} className="game-canvas" aria-label="坦克前线游戏战场" />
})

function createEngine({ canvas, ctx, image, state, onHud, onScreen, keysRef }) {
  let animationFrame = 0
  let previousTime = 0

  const emit = () => {
    onHud({
      level: state.levelIndex + 1,
      score: state.score,
      lives: state.player.lives,
      enemies: countRemainingEnemies(state),
      muted: state.muted,
    })
    onScreen(state.screen)
  }

  const setScreen = (screen) => {
    state.screen = screen
    emit()
  }

  const resetLevel = (levelIndex, fresh = false) => {
    const previous = fresh
      ? { ...createInitialState(), score: 0, muted: state.muted }
      : state
    state = parseLevel(levelIndex, previous)
    state.screen = 'playing'
    state.enemies = []
    fillEnemyWave()
    emit()
  }

  const fillEnemyWave = () => {
    while (state.pendingEnemies > 0 && state.enemies.length < ENEMY_LIMIT) {
      if (!spawnEnemy()) break
    }
  }

  const spawnEnemy = () => {
    if (!state.enemySpawns?.length || state.pendingEnemies <= 0) return false
    const spawn = state.enemySpawns[(state.pendingEnemies + state.levelIndex) % state.enemySpawns.length]
    const candidate = { x: spawn.x, y: spawn.y, size: 28 }
    const walls = state.walls.map(rectFor)
    const tanks = [state.player, ...state.enemies].map(rectFor)
    if (!canMoveTo(candidate, walls, tanks)) return false
    const variant = state.pendingEnemies % 3 === 0 ? 'hunter' : state.pendingEnemies % 2 === 0 ? 'guard' : 'scout'
    state.enemies.push({ ...candidate, variant, hp: variant === 'guard' ? 2 : 1, maxHp: variant === 'guard' ? 2 : 1, direction: 'down', turnTimer: 0.5 + Math.random(), shootTimer: 0.8 + Math.random() })
    state.pendingEnemies -= 1
    return true
  }

  const fire = (owner, tank) => {
    if (tank.fireCooldown > 0) return
    const direction = DIRECTIONS[tank.direction || 'up']
    state.bullets.push({ x: tank.x + tank.size / 2 - 4 + direction.x * 14, y: tank.y + tank.size / 2 - 4 + direction.y * 14, size: 8, direction, owner, speed: owner === 'player' ? 470 : 300 })
    tank.fireCooldown = owner === 'player' ? 0.3 : 0.9
  }

  const loseLife = () => {
    state.player.lives -= 1
    if (state.player.lives <= 0) {
      setScreen('gameOver')
      return
    }
    state.player.x = 12 * TILE_SIZE + 6
    state.player.y = 14 * TILE_SIZE + 6
    state.player.direction = 'up'
    emit()
  }

  const update = (dt) => {
    if (state.screen !== 'playing') return
    const [directionName, direction] = directionFromKeys(keysRef.current)
    if (direction) {
      state.player.direction = directionName
      moveEntity(state.player, direction, PLAYER_SPEED * dt, state.walls, [state.player, ...state.enemies])
    }
    state.player.fireCooldown = Math.max(0, (state.player.fireCooldown || 0) - dt)

    for (const enemy of state.enemies) {
      enemy.turnTimer -= dt
      if (enemy.turnTimer <= 0) {
        const [name, nextDirection] = randomDirection()
        enemy.direction = name
        enemy.vector = nextDirection
        enemy.turnTimer = 0.7 + Math.random() * 1.2
      }
      const vector = enemy.vector || DIRECTIONS.down
      if (!moveEntity(enemy, vector, (enemy.variant === 'hunter' ? 155 : 105) * dt, state.walls, [state.player, ...state.enemies])) {
        const [name, nextDirection] = randomDirection()
        enemy.direction = name
        enemy.vector = nextDirection
      }
      enemy.shootTimer -= dt
      enemy.fireCooldown = Math.max(0, (enemy.fireCooldown || 0) - dt)
      if (enemy.shootTimer <= 0) {
        fire('enemy', enemy)
        enemy.shootTimer = enemy.variant === 'hunter' ? 0.9 : 1.5
      }
    }

    for (const bullet of [...state.bullets]) {
      bullet.x += bullet.direction.x * bullet.speed * dt
      bullet.y += bullet.direction.y * bullet.speed * dt
      if (bullet.x < -20 || bullet.y < -20 || bullet.x > ARENA_WIDTH + 20 || bullet.y > ARENA_HEIGHT + 20) {
        state.bullets = state.bullets.filter((item) => item !== bullet)
        continue
      }
      const wall = state.walls.find((item) => overlaps(bullet, item))
      if (wall) {
        if (wall.destructible) state.walls = state.walls.filter((item) => item !== wall)
        state.bullets = state.bullets.filter((item) => item !== bullet)
        continue
      }
      if (bullet.owner === 'player') {
        const enemy = state.enemies.find((item) => overlaps(bullet, item))
        if (enemy && bulletTargets('player', 'enemy')) {
          enemy.hp -= 1
          state.bullets = state.bullets.filter((item) => item !== bullet)
          if (enemy.hp <= 0) {
            state.enemies = state.enemies.filter((item) => item !== enemy)
            state.score += enemy.variant === 'guard' ? 150 : enemy.variant === 'hunter' ? 200 : 100
          }
        }
      } else if (overlaps(bullet, state.player) && bulletTargets('enemy', 'player')) {
        state.bullets = state.bullets.filter((item) => item !== bullet)
        loseLife()
      } else if (overlaps(bullet, state.base) && bulletTargets('enemy', 'base')) {
        state.bullets = state.bullets.filter((item) => item !== bullet)
        state.base.destroyed = true
        setScreen('gameOver')
      }
    }

    if (state.pendingEnemies > 0 && state.enemies.length < ENEMY_LIMIT) fillEnemyWave()
    if (countRemainingEnemies(state) === 0) setScreen(nextLevelIndex(state.levelIndex) === null ? 'victory' : 'levelClear')
    emit()
  }

  const overlaps = (a, b) => a.x < b.x + b.size && a.x + a.size > b.x && a.y < b.y + b.size && a.y + a.size > b.y

  const drawSprite = (sprite, x, y, size, fallback) => {
    if (image.complete && image.naturalWidth > 0) {
      ctx.drawImage(image, sprite.sx, sprite.sy, sprite.sw, sprite.sh, x, y, size, size)
      return
    }
    fallback()
  }

  const drawRotatedSprite = (sprite, tank, size, fallback) => {
    if (!(image.complete && image.naturalWidth > 0)) {
      fallback()
      return
    }
    ctx.save()
    ctx.translate(tank.x + tank.size / 2, tank.y + tank.size / 2)
    ctx.rotate(directionAngle(tank.direction))
    ctx.drawImage(image, sprite.sx, sprite.sy, sprite.sw, sprite.sh, -size / 2, -size / 2, size, size)
    ctx.restore()
  }

  const draw = () => {
    ctx.clearRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT)
    ctx.fillStyle = '#0a1119'
    ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT)
    ctx.strokeStyle = '#172534'
    ctx.lineWidth = 1
    for (let x = 0; x <= ARENA_WIDTH; x += TILE_SIZE) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, ARENA_HEIGHT); ctx.stroke()
    }
    for (let y = 0; y <= ARENA_HEIGHT; y += TILE_SIZE) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(ARENA_WIDTH, y); ctx.stroke()
    }
    for (const wall of state.walls) {
      drawSprite(wall.destructible ? SPRITES.brick : SPRITES.steel, wall.x, wall.y, TILE_SIZE, () => {
        ctx.fillStyle = wall.destructible ? '#b15c3e' : '#64778a'
        ctx.fillRect(wall.x + 2, wall.y + 2, TILE_SIZE - 4, TILE_SIZE - 4)
      })
    }
    drawSprite(SPRITES.base, state.base.x - 4, state.base.y - 4, 48, () => {
      ctx.fillStyle = state.base.destroyed ? '#68444a' : '#49c97e'
      ctx.fillRect(state.base.x + 2, state.base.y + 2, TILE_SIZE - 4, TILE_SIZE - 4)
    })
    for (const bullet of state.bullets) {
      ctx.fillStyle = bullet.owner === 'player' ? '#f7c948' : '#eb5454'
      ctx.fillRect(bullet.x, bullet.y, bullet.size, bullet.size)
    }
    drawRotatedSprite(SPRITES.player, state.player, 42, () => drawTankFallback(state.player, '#f7c948'))
    for (const enemy of state.enemies) {
      drawRotatedSprite(SPRITES.enemy, enemy, 42, () => drawTankFallback(enemy, enemy.variant === 'guard' ? '#f48b36' : '#eb5454'))
      if (enemy.maxHp > 1) {
        ctx.fillStyle = '#2d3944'; ctx.fillRect(enemy.x, enemy.y - 6, 28, 3)
        ctx.fillStyle = '#f48b36'; ctx.fillRect(enemy.x, enemy.y - 6, 28 * (enemy.hp / enemy.maxHp), 3)
      }
    }
  }

  const drawTankFallback = (tank, color) => {
    ctx.fillStyle = color
    ctx.fillRect(tank.x, tank.y, tank.size, tank.size)
    ctx.strokeStyle = '#0b1118'; ctx.strokeRect(tank.x + 2, tank.y + 2, tank.size - 4, tank.size - 4)
    ctx.fillStyle = '#13202d'; ctx.fillRect(tank.x + 10, tank.y + 10, 8, 8)
  }

  const command = (name) => {
    if (name === 'start' || name === 'restart') resetLevel(0, true)
    if (name === 'help') setScreen('help')
    if (name === 'menu') setScreen('menu')
    if (name === 'pause' && state.screen === 'playing') setScreen('paused')
    else if (name === 'pause' && state.screen === 'paused') setScreen('playing')
    if (name === 'mute') { state.muted = !state.muted; emit() }
    if (name === 'fire' && state.screen === 'playing') fire('player', state.player)
    if (name === 'confirm' && state.screen === 'levelClear') {
      const next = nextLevelIndex(state.levelIndex)
      if (next === null) setScreen('victory')
      else resetLevel(next)
    }
  }

  const key = (code) => {
    if (code === 'Enter' && state.screen === 'menu') command('start')
    else if (code === 'KeyH' && state.screen === 'menu') command('help')
    else if (['Enter', 'Escape', 'KeyH'].includes(code) && state.screen === 'help') command('menu')
    else if (code === 'Space' && state.screen === 'menu') command('start')
    else if (code === 'Space' && state.screen === 'playing') command('fire')
    else if (code === 'KeyP' && ['playing', 'paused'].includes(state.screen)) command('pause')
    else if (code === 'KeyM' && ['playing', 'paused'].includes(state.screen)) command('mute')
    else if (code === 'Escape' && ['playing', 'paused', 'levelClear', 'gameOver', 'victory'].includes(state.screen)) command('menu')
    else if (code === 'Enter' && state.screen === 'levelClear') command('confirm')
    else if (code === 'KeyR' && ['gameOver', 'victory', 'levelClear'].includes(state.screen)) command('restart')
    else if (['Enter', 'Space'].includes(code) && ['gameOver', 'victory'].includes(state.screen)) command('restart')
  }

  const touch = (direction, active) => {
    if (direction === 'fire') {
      if (active) command('fire')
      return
    }
    const codes = { up: 'ArrowUp', right: 'ArrowRight', down: 'ArrowDown', left: 'ArrowLeft' }
    if (codes[direction]) keysRef.current[codes[direction]] = active
  }

  const frame = (timestamp) => {
    const dt = previousTime ? Math.min((timestamp - previousTime) / 1000, 0.05) : 0
    previousTime = timestamp
    update(dt)
    draw()
    animationFrame = window.requestAnimationFrame(frame)
  }

  return {
    start() { emit(); animationFrame = window.requestAnimationFrame(frame) },
    stop() { window.cancelAnimationFrame(animationFrame) },
    command,
    key,
    touch,
  }
}
