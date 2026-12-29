import {
  createInitialState,
  EMPTY_INPUT,
  respawnAtCheckpoint,
  stepGame,
} from '../../src/lib/ironBastion/engine'
import {
  LEVEL1_BOSS_TRIGGER_X,
  LEVEL1_CHECKPOINT_X,
} from '../../src/lib/ironBastion/level1'
import { FIXED_DT, GROUND_Y } from '../../src/lib/ironBastion/types'

describe('Iron Bastion game engine', () => {
  it('moves, jumps, shoots, and scrolls camera forward cleanly', () => {
    const state = createInitialState('playing')
    const startX = state.player.x

    // Run right & jump
    stepGame(state, { ...EMPTY_INPUT, right: true, jump: true }, FIXED_DT)
    expect(state.player.vy).toBeLessThan(0)
    expect(state.player.grounded).toBe(false)

    // Advance 30 frames moving right and shooting
    for (let i = 0; i < 30; i++) {
      stepGame(state, { ...EMPTY_INPUT, right: true, shoot: true }, FIXED_DT)
    }
    expect(state.player.x).toBeGreaterThan(startX + 40)
    expect(state.projectiles.length).toBeGreaterThan(0)
    expect(state.soundQueue).toContain('las')
  })

  it('allows boarding the Bastion Tankette, firing cannon, and ejecting safely', () => {
    const state = createInitialState('playing')
    const tank = state.tanks[0]
    state.player.x = tank.x + 10
    state.player.y = GROUND_Y - state.player.height

    // Press E to board
    stepGame(state, { ...EMPTY_INPUT, tank: true }, FIXED_DT)
    expect(state.player.inTankId).toBe(tank.id)
    expect(tank.occupied).toBe(true)

    // Release E, then fire siege cannon (grenade button)
    const initialShells = tank.shells
    stepGame(state, { ...EMPTY_INPUT, grenade: true }, FIXED_DT)
    expect(tank.shells).toBe(initialShells - 1)
    expect(state.projectiles.some((p) => p.kind === 'tank_shell')).toBe(true)

    // Press E again to eject with invulnerability frames
    stepGame(state, { ...EMPTY_INPUT, tank: true }, FIXED_DT)
    expect(state.player.inTankId).toBeNull()
    expect(tank.occupied).toBe(false)
    expect(state.player.invulnTimer).toBeGreaterThan(1.0)
  })

  it('rescues tied comrades for score and drops a weapon pickup', () => {
    const state = createInitialState('playing')
    const comrade = state.comrades[0]
    state.player.x = comrade.x - 4
    state.player.y = comrade.y

    stepGame(state, EMPTY_INPUT, FIXED_DT)
    expect(comrade.freed).toBe(true)
    expect(state.comradesRescued).toBe(1)
    expect(state.score).toBeGreaterThanOrEqual(500)
    // Player is standing right next to the comrade, so they immediately collect the dropped Heavy Autocannon
    expect(state.player.weapon).toBe('heavy')
    expect(state.player.ammo).toBe(120)
  })

  it('activates checkpoint, triggers boss arena, transitions to Phase 2, and achieves victory', () => {
    const state = createInitialState('playing')
    state.player.hp = 2
    state.player.x = LEVEL1_CHECKPOINT_X + 5

    stepGame(state, EMPTY_INPUT, FIXED_DT)
    expect(state.checkpointReached).toBe(true)
    expect(state.player.hp).toBe(4)

    // Verify checkpoint respawn works cleanly
    const respawned = respawnAtCheckpoint(state)
    expect(respawned.checkpointReached).toBe(true)
    expect(respawned.player.x).toBe(LEVEL1_CHECKPOINT_X)
    expect(respawned.tanks).toHaveLength(0)

    // Trigger boss fight
    state.player.x = LEVEL1_BOSS_TRIGGER_X + 10
    stepGame(state, EMPTY_INPUT, FIXED_DT)
    expect(state.bossArenaLocked).toBe(true)
    expect(state.boss.active).toBe(true)

    // Fire rockets directly at boss to drop it into Phase 2 and defeat it
    state.player.weapon = 'rocket'
    state.player.ammo = 90
    state.player.x = state.boss.x - 40
    state.player.facing = 1
    state.player.invulnTimer = 40
    state.boss.state = 'idle'
    state.boss.stateTimer = 5

    for (let i = 0; i < 1300 && state.status === 'playing'; i++) {
      // Keep aiming at the boss as it charges or leaps
      state.player.facing = state.boss.x >= state.player.x ? 1 : -1
      stepGame(state, { ...EMPTY_INPUT, shoot: true }, FIXED_DT)
    }

    expect(state.boss.phase).toBe(2)
    expect(state.boss.defeated).toBe(true)
    expect(state.status).toBe('victory')
  })

  it('sweeps bullets diagonally when aiming up/forward with Heavy Autocannon', () => {
    const state = createInitialState('playing')
    state.player.weapon = 'heavy'
    state.player.ammo = 60

    // Sweep from forward (0) toward straight up (-PI/2) while holding shoot
    for (let i = 0; i < 16; i++) {
      stepGame(state, { ...EMPTY_INPUT, up: true, shoot: true }, FIXED_DT)
    }

    const diagonalShots = state.projectiles.filter(
      (p) => p.kind === 'heavy' && Math.abs(p.vx) > 40 && p.vy < -40
    )
    expect(diagonalShots.length).toBeGreaterThan(0)
  })

  it('decouples upper-body shooting from lower-body running and supports Level 2 heretic legion', () => {
    const l2 = createInitialState('playing', 2)
    expect(l2.level).toBe(2)
    expect(l2.bannerText).toContain('CITADEL OF ASH')

    // Run right AND shoot simultaneously -> lowerState='run', upperState='shoot'
    stepGame(l2, { ...EMPTY_INPUT, right: true, shoot: true }, FIXED_DT)
    expect(l2.player.lowerState).toBe('run')
    expect(l2.player.upperState).toBe('shoot')

    // Verify Level 2 ranged cultist gunner fires heretic_bolt
    const gunner = l2.enemies.find((e) => e.type === 'spitter')!
    gunner.activated = true
    gunner.attackCooldown = 0
    l2.player.x = gunner.x - 100
    stepGame(l2, EMPTY_INPUT, FIXED_DT)
    expect(l2.projectiles.some((p) => p.kind === 'heretic_bolt')).toBe(true)
  })
})
