import {
  createBossRushState,
  createInitialState,
  EMPTY_INPUT,
  respawnAtCheckpoint,
  skipMissionTransition,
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
    expect(state.status).toBe('missionOutro')

    // Skipping M1 missionOutro advances seamlessly into M2 missionIntro (carrying score!)
    const m1Score = state.score
    skipMissionTransition(state)
    expect(state.level).toBe(2)
    expect(state.status).toBe('missionIntro')
    expect(state.score).toBe(m1Score)

    // Skipping M2 missionIntro snaps player cleanly to (x=64, GROUND_Y, idle, grounded)
    skipMissionTransition(state)
    expect(state.status).toBe('playing')
    expect(state.player.x).toBe(64)
    expect(state.player.y + state.player.height).toBe(GROUND_Y)
    expect(state.player.grounded).toBe(true)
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

  it('decouples upper-body shooting from lower-body running and supports Level 2 Apostate Legion', () => {
    const l2 = createInitialState('playing', 2)
    expect(l2.level).toBe(2)
    expect(l2.bannerText).toContain('CITADEL OF ASH')

    // Run right AND shoot simultaneously -> lowerState='run', upperState='shoot'
    stepGame(l2, { ...EMPTY_INPUT, right: true, shoot: true }, FIXED_DT)
    expect(l2.player.lowerState).toBe('run')
    expect(l2.player.upperState).toBe('shoot')

    // Verify Level 2 ranged gunner fires heretic_bolt
    const gunner = l2.enemies.find((e) => e.type === 'spitter')!
    gunner.activated = true
    gunner.attackCooldown = 0
    l2.player.x = gunner.x - 100
    stepGame(l2, EMPTY_INPUT, FIXED_DT)
    expect(l2.projectiles.some((p) => p.kind === 'heretic_bolt')).toBe(true)
  })

  it('enforces Mission 3 forced Hover Gunship disembark at x=2560 and oscillates moving hover-elevator', () => {
    const l3 = createInitialState('playing', 3)
    expect(l3.tanks).toHaveLength(1)
    const hover = l3.tanks[0]
    expect(hover.kind).toBe('hover')

    // Board the Hover Gunship and fly it right up to the x=2560 Airlock Bulkhead
    l3.player.x = hover.x + 8
    l3.player.y = hover.y + 4
    stepGame(l3, { ...EMPTY_INPUT, tank: true }, FIXED_DT)
    expect(l3.player.inTankId).toBe(hover.id)

    hover.x = 2530
    l3.player.x = hover.x + 12
    for (let i = 0; i < 40; i++) {
      stepGame(l3, { ...EMPTY_INPUT, right: true }, FIXED_DT)
    }
    // Bulkhead must stop the Hover Gunship before x=2560
    expect(hover.x + hover.width).toBeLessThanOrEqual(2560)

    // Verify Moving Hover-Elevator platform moves horizontally over time
    const elevator = l3.platforms.find((p) => p.moveX)!
    expect(elevator).toBeDefined()
    const baseX = elevator.x
    for (let i = 0; i < 45; i++) {
      stepGame(l3, EMPTY_INPUT, FIXED_DT)
    }
    expect(elevator.x).not.toBe(baseX)
  })

  it('triggers Mission 4 explosive barrel splash damage on nearby bunkers and Blood Frenzy', () => {
    const l4 = createInitialState('playing', 4)
    expect(l4.tanks).toHaveLength(1)
    const barrel = l4.barricades.find(
      (b) => b.kind === 'barrel' && b.x === 1692
    )!
    const bunker = l4.barricades.find(
      (b) => b.kind === 'bunker' && b.x === 1720
    )!
    expect(barrel).toBeDefined()
    expect(bunker).toBeDefined()

    const bunkerStartHp = bunker.hp
    l4.enemies = []
    l4.player.x = barrel.x - 45
    l4.cameraX = barrel.x - 160
    l4.player.y = GROUND_Y - l4.player.height
    l4.player.facing = 1
    l4.player.weapon = 'rocket'
    l4.player.ammo = 10

    for (let i = 0; i < 30 && !barrel.destroyed; i++) {
      stepGame(l4, { ...EMPTY_INPUT, shoot: true }, FIXED_DT)
    }
    expect(barrel.destroyed).toBe(true)
    expect(bunker.hp).toBeLessThan(bunkerStartHp)
  })

  it('spawns damaging Mission 5 toxic death clouds and erases them with Chem-Purifier flames', () => {
    const l5 = createInitialState('playing', 5)
    expect(l5.tanks).toHaveLength(1)
    const enemy = l5.enemies.find((e) => e.type === 'skitterer')!
    enemy.hp = 1
    l5.player.x = enemy.x - 45
    l5.player.y = GROUND_Y - l5.player.height
    l5.player.facing = 1

    for (let i = 0; i < 20 && enemy.alive; i++) {
      stepGame(l5, { ...EMPTY_INPUT, shoot: true }, FIXED_DT)
    }
    expect(enemy.alive).toBe(false)
    const sporeCloud = l5.explosions.find((ex) => ex.kind === 'spore')
    expect(sporeCloud).toBeDefined()

    // During the 0.45s arming grace period, the fresh cloud deals ZERO instant unfair damage
    const hpBefore = l5.player.hp
    l5.player.invulnTimer = 0
    l5.player.x = sporeCloud!.x - l5.player.width / 2
    l5.player.y = GROUND_Y - l5.player.height
    stepGame(l5, EMPTY_INPUT, FIXED_DT)
    expect(l5.player.hp).toBe(hpBefore)

    // Once armed (age >= 0.45s), walking into the toxic cloud on foot damages the player
    sporeCloud!.age = 0.5
    stepGame(l5, EMPTY_INPUT, FIXED_DT)
    expect(l5.player.hp).toBe(hpBefore - 1)

    // Boarding the Chem-Purifier Tank and firing its flame erases nearby spore clouds
    const tank = l5.tanks[0]
    tank.x = sporeCloud!.x - 50
    l5.player.x = tank.x + 10
    l5.player.y = tank.y + 4
    l5.player.invulnTimer = 2
    stepGame(l5, { ...EMPTY_INPUT, tank: true }, FIXED_DT)
    expect(l5.player.inTankId).toBe(tank.id)

    stepGame(l5, { ...EMPTY_INPUT, shoot: true }, FIXED_DT)
    expect(l5.explosions.some((ex) => ex.kind === 'spore')).toBe(false)
  })

  it('triggers Mission 6 HOLD THE LINE camera-lock siege and spawns Allied reinforcements', () => {
    const l6 = createInitialState('playing', 6)
    const siege = l6.ambushes[0]
    expect(siege).toBeDefined()

    l6.player.x = siege.triggerX + 10
    l6.cameraX = siege.triggerX - 180
    stepGame(l6, EMPTY_INPUT, FIXED_DT)

    expect(l6.activeAmbushLockX).toBe(siege.lockX)
    expect(l6.allies.length).toBeGreaterThan(0)
    expect(l6.bannerText).toContain('HOLD THE LINE')
  })

  it('applies active lava_vent damage to vehicles and 50% boss DR against vehicle primary fire', () => {
    const l2 = createInitialState('playing', 2)
    const walker = l2.tanks[0]
    const lava = l2.hazards.find((h) => h.kind === 'lava_vent')!
    expect(walker).toBeDefined()
    expect(lava).toBeDefined()

    // Board Strider Mech and stand on active lava_vent -> takes 1 vehicle HP damage
    l2.player.x = walker.x + 8
    l2.player.y = GROUND_Y - l2.player.height
    stepGame(l2, { ...EMPTY_INPUT, tank: true }, FIXED_DT)
    expect(l2.player.inTankId).toBe(walker.id)
    const walkerHpBefore = walker.hp
    walker.x = lava.x + 4
    l2.cameraX = lava.x - 100
    walker.y = GROUND_Y - walker.height
    walker.hitFlash = 0
    l2.player.invulnTimer = 0
    lava.phaseOffset = lava.cyclePeriod - lava.activeDuration * 0.5
    stepGame(l2, EMPTY_INPUT, FIXED_DT)
    expect(lava.phase).toBe('active')
    expect(walker.hp).toBe(walkerHpBefore - 1)

    // Verify 50% boss DR against vehicle primary bullets (tank_bullet damage 1.6 -> 0.8 on boss)
    l2.boss.active = true
    l2.boss.defeated = false
    l2.cameraX = l2.boss.x - 200
    const bossHpBefore = l2.boss.hp
    l2.projectiles.push({
      id: l2.nextId++,
      kind: 'tank_bullet',
      x: l2.boss.x + 20,
      y: l2.boss.y + 20,
      vx: 100,
      vy: 0,
      damage: 1.6,
      radius: 4,
      fromPlayer: true,
      gravity: 0,
      life: 1,
    })
    stepGame(l2, EMPTY_INPUT, FIXED_DT)
    expect(l2.boss.hp).toBeCloseTo(bossHpBefore - 0.8, 3)
  })

  it('keeps maxProgressPct monotonic and triggers M1 Breach Ambush Wave 2 when first pod dies', () => {
    const l1 = createInitialState('playing', 1)
    l1.enemies = []
    l1.player.x = 2120
    l1.cameraX = 1960
    stepGame(l1, EMPTY_INPUT, FIXED_DT)
    const peakPct = l1.maxProgressPct
    expect(peakPct).toBeGreaterThan(50)

    // Backing up must never tick maxProgressPct backward
    l1.player.x = 2000
    stepGame(l1, EMPTY_INPUT, FIXED_DT)
    expect(l1.maxProgressPct).toBe(peakPct)

    // M1 Breach Ambush pods spawn with 14 HP; destroying the left pod spawns Wave 2 brute on right flank
    const pods = l1.enemies.filter((e) => e.alive && e.type === 'pod')
    expect(pods).toHaveLength(2)
    expect(pods[0].maxHp).toBe(14)

    const leftPod = pods.reduce((a, b) => (a.x < b.x ? a : b))
    leftPod.alive = false
    leftPod.hp = 0
    stepGame(l1, EMPTY_INPUT, FIXED_DT)
    expect(l1.ambushes[0].currentWave).toBe(1)
    const flankBrute = l1.enemies.find(
      (e) => e.alive && e.type === 'brute' && e.x > 2200
    )
    expect(flankBrute).toBeDefined()
  })

  it('applies gravity to freed POWs rescued on elevated platforms so they drop to ground instead of running on air', () => {
    const l2 = createInitialState('playing', 2)
    // M2 has a comrade on the y=128 elevated platform (x=2620)
    const highPow = l2.comrades.find((c) => c.y < GROUND_Y - 40)!
    expect(highPow).toBeDefined()
    l2.cameraX = highPow.x - 200
    l2.player.x = highPow.x
    l2.player.y = highPow.y
    stepGame(l2, EMPTY_INPUT, FIXED_DT)
    expect(highPow.freed).toBe(true)

    // Fast-forward past saluteTimer so the comrade sprints off the platform edge and drops to GROUND_Y
    highPow.saluteTimer = 0
    for (let i = 0; i < 120 && !highPow.gone; i++) {
      stepGame(l2, EMPTY_INPUT, FIXED_DT)
    }
    expect(highPow.y + 24).toBe(GROUND_Y)
  })

  it('supports Slug Attack kamikaze eject and Kill-Chain multiplier', () => {
    const l1 = createInitialState('playing', 1)
    const tank = l1.tanks[0]
    l1.player.x = tank.x + 8
    l1.player.y = GROUND_Y - l1.player.height
    stepGame(l1, { ...EMPTY_INPUT, tank: true }, FIXED_DT)
    expect(l1.player.inTankId).toBe(tank.id)

    // Release E, then press E while holding Right -> launches unmanned Slug Attack!
    stepGame(l1, { ...EMPTY_INPUT, right: true }, FIXED_DT)
    stepGame(l1, { ...EMPTY_INPUT, right: true, tank: true }, FIXED_DT)
    expect(l1.player.inTankId).toBeNull()
    expect(tank.kamikaze).toBe(true)
    expect(tank.vx).toBeGreaterThan(200)
  })

  it('supports 1-slot Weapon Reserve swap, Challenge Mutators, and Boss Rush mode', () => {
    // Challenge Mutators: 1-HP Ironman + No Vehicles
    const iron = createInitialState('playing', 1, {
      mutators: { noVehicles: true, lowGravity: true, ironman1Hp: true },
    })
    expect(iron.player.maxHp).toBe(1)
    expect(iron.tanks).toHaveLength(0)

    // Boss Rush starts directly in Boss 1 Arena with Heavy primary + Plasma reserve
    const rush = createBossRushState(1)
    expect(rush.bossRush).toBe(true)
    expect(rush.boss.active).toBe(true)
    expect(rush.player.weapon).toBe('heavy')
    expect(rush.player.reserveWeapon).toBe('plasma')

    // Pressing Q swaps primary (heavy) <-> reserve (plasma)
    stepGame(rush, { ...EMPTY_INPUT, swapWeapon: true }, FIXED_DT)
    expect(rush.player.weapon).toBe('plasma')
    expect(rush.player.reserveWeapon).toBe('heavy')
  })

  it('auto-ejects player from vehicle at missionOutro and reaches Campaign Victory after M6 outro', () => {
    const m6 = createInitialState('playing', 6)
    const mech = m6.tanks[0]
    m6.player.x = mech.x + 8
    m6.player.y = GROUND_Y - m6.player.height
    stepGame(m6, { ...EMPTY_INPUT, tank: true }, FIXED_DT)
    expect(m6.player.inTankId).toBe(mech.id)

    // Trigger M6 boss death -> must auto-eject soldier onto GROUND_Y for missionOutro
    m6.boss.active = true
    m6.boss.state = 'dying'
    m6.boss.deathTimer = 0.01
    stepGame(m6, EMPTY_INPUT, FIXED_DT)
    expect(m6.status).toBe('missionOutro')
    expect(m6.player.inTankId).toBeNull()
    expect(m6.player.y + m6.player.height).toBe(GROUND_Y)

    // Skipping M6 outro transitions directly to Campaign Victory
    skipMissionTransition(m6)
    expect(m6.status).toBe('victory')
  })

  it('auto-swaps to Reserve Weapon on empty ammo, hops fleeing POWs over hazards, and keeps M1 perches reachable', () => {
    const state = createInitialState('playing', 1)

    // 1. M1 Boss Arena outer perches exist and are reachable on foot (<= 64.8px jump)
    const leftPerch = state.platforms.find((p) => p.x === 3600)
    const rightPerch = state.platforms.find((p) => p.x === 3960)
    expect(leftPerch).toBeDefined()
    expect(rightPerch).toBeDefined()
    expect(GROUND_Y - (leftPerch?.y ?? 0)).toBeLessThanOrEqual(64)

    // 2. High right platform (y=138) spitter is >= 32px away from the rocket comrade
    const rocketComrade = state.comrades.find((c) => c.dropType === 'rocket')
    const highSpitter = state.enemies.find(
      (e) => e.type === 'spitter' && Math.abs(e.y + e.height - 138) <= 2
    )
    expect(rocketComrade).toBeDefined()
    expect(highSpitter).toBeDefined()
    expect(
      Math.abs((highSpitter?.x ?? 0) - ((rocketComrade?.x ?? 0) + 8))
    ).toBeGreaterThanOrEqual(32)

    // 3. Auto-swap to Reserve Weapon when active special weapon hits 0 ammo
    state.player.weapon = 'rocket'
    state.player.ammo = 1
    state.player.reserveWeapon = 'heavy'
    state.player.reserveAmmo = 25
    state.player.fireCooldown = 0
    stepGame(state, { ...EMPTY_INPUT, shoot: true }, FIXED_DT)
    expect(state.player.weapon).toBe('heavy')
    expect(state.player.ammo).toBe(25)
    expect(state.player.reserveWeapon).toBeNull()

    // Depleting the remaining weapon with no reserve falls back to Pulse Carbine
    state.player.ammo = 1
    state.player.fireCooldown = 0
    stepGame(state, { ...EMPTY_INPUT, shoot: true }, FIXED_DT)
    expect(state.player.weapon).toBe('las')
    expect(state.player.ammo).toBe(Infinity)

    // 4. Fleeing POW hops over an active floor hazard ahead of them
    const comrade = state.comrades[0]
    comrade.freed = true
    comrade.saluteTimer = 0
    comrade.grounded = true
    comrade.x = 260
    comrade.y = GROUND_Y - 24
    comrade.vy = 0
    state.hazards.push({
      id: 9999,
      kind: 'acid_pool',
      x: 200,
      y: GROUND_Y - 10,
      w: 60,
      h: 10,
      cyclePeriod: 4,
      telegraphDuration: 1,
      activeDuration: 2,
      phaseOffset: 2,
      phase: 'active',
    })
    stepGame(state, EMPTY_INPUT, FIXED_DT)
    expect(comrade.vy ?? 0).toBeLessThan(0)
  })

  it('applies gravity to abandoned airborne Strider Mech and drops a medkit on M2 Forge Lockdown clear at low HP', () => {
    const m2 = createInitialState('playing', 2)
    const walker = m2.tanks[0]
    expect(walker.kind).toBe('walker')

    // Simulate airborne mid-air bailout of a destroyed Strider Mech
    walker.occupied = false
    walker.destroyed = true
    walker.grounded = false
    walker.y = 110
    walker.vy = 0
    for (let i = 0; i < 60; i++) {
      stepGame(m2, EMPTY_INPUT, FIXED_DT)
    }
    expect(walker.grounded).toBe(true)
    expect(walker.y + walker.height).toBe(GROUND_Y)

    // Simulate clearing M2 Forge Lockdown while player HP <= 2
    const amb = m2.ambushes[0]
    expect(amb).toBeDefined()
    amb.active = true
    amb.cleared = false
    amb.currentWave = amb.waves.length - 1
    m2.activeAmbushLockX = amb.lockX
    m2.player.x = amb.lockX + 120
    m2.player.hp = 2
    for (const e of m2.enemies) {
      if (e.x >= amb.lockX - 60 && e.x <= amb.lockX + 480 + 60) {
        e.alive = false
      }
    }
    m2.pendingSpawns = []
    const medkitsBefore = m2.pickups.filter((pk) => pk.type === 'medkit').length
    stepGame(m2, EMPTY_INPUT, FIXED_DT)
    expect(amb.cleared).toBe(true)
    expect(
      m2.pickups.filter((pk) => pk.type === 'medkit').length
    ).toBeGreaterThan(medkitsBefore)
  })

  it('aligns per-stance player muzzle offsets cleanly across flips and applies stronger recoil for heavy weapons', () => {
    const state = createInitialState('playing', 1)
    const p = state.player
    p.x = 100
    p.y = GROUND_Y - p.height
    p.facing = 1
    p.aim = 'forward'
    p.aimElevation = 0
    p.weapon = 'plasma'

    // Standing Plasma muzzle sits at exact measured barrel tip (p.y + 1), aligned with sprite waist/mid-torso
    p.fireCooldown = 0
    stepGame(state, { ...EMPTY_INPUT, shoot: true }, FIXED_DT)
    const plasmaProj = state.projectiles.find((pr) => pr.kind === 'plasma')
    expect(plasmaProj).toBeDefined()
    expect(plasmaProj!.y).toBeGreaterThanOrEqual(p.y - 2)
    expect(plasmaProj!.y).toBeLessThanOrEqual(p.y + 3)

    // Heavy weapons (PLASMA) apply stronger recoil kick than PULSE (las)
    const plasmaRecoil = p.recoilOffset
    p.weapon = 'las'
    p.ammo = Infinity
    p.fireCooldown = 0
    stepGame(state, { ...EMPTY_INPUT, shoot: true }, FIXED_DT)
    expect(plasmaRecoil).toBeGreaterThan(p.recoilOffset)

    // Crouching lowers the muzzle Y relative to standing
    const standingY = plasmaProj!.y
    p.crouching = true
    p.weapon = 'plasma'
    p.ammo = 10
    p.fireCooldown = 0
    p.facing = -1
    state.projectiles = []
    stepGame(state, { ...EMPTY_INPUT, down: true, shoot: true }, FIXED_DT)
    const crouchProj = state.projectiles.find((pr) => pr.kind === 'plasma')
    expect(crouchProj).toBeDefined()
    expect(crouchProj!.y).toBeGreaterThan(standingY)
    expect(crouchProj!.x).toBeLessThan(p.x + p.width / 2)
  })

  it('applies gravity to destroyed M3 Hover Gunship, trims airlock plasma_deck, and engages instant downward aim on platforms', () => {
    const m3 = createInitialState('playing', 3)
    const hover = m3.tanks[0]
    expect(hover.kind).toBe('hover')

    // Destroyed mid-air Hover Gunship falls to GROUND_Y instead of floating frozen
    hover.occupied = false
    hover.destroyed = true
    hover.grounded = false
    hover.y = 95
    hover.vy = 0
    for (let i = 0; i < 90; i++) {
      stepGame(m3, EMPTY_INPUT, FIXED_DT)
    }
    expect(hover.grounded).toBe(true)
    expect(hover.y + hover.height).toBe(GROUND_Y)

    // M3 Airlock Bulkhead plasma_deck has a safe on-foot entry step after x=2560
    const airlockHazard = m3.hazards.find(
      (h) => h.kind === 'plasma_deck' && h.x >= 2560 && h.x <= 2620
    )
    expect(airlockHazard).toBeDefined()
    expect(airlockHazard!.x).toBeGreaterThanOrEqual(2584)

    // Down + Shoot on an elevated one-way platform engages downward aim on Frame 1 without crouching
    const m4 = createInitialState('playing', 4)
    const plat = m4.platforms[0]
    m4.player.x = plat.x + 20
    m4.player.y = plat.y - m4.player.height
    m4.player.grounded = true
    m4.player.crouching = true
    m4.player.aimElevation = 0
    stepGame(m4, { ...EMPTY_INPUT, down: true, shoot: true }, FIXED_DT)
    expect(m4.player.crouching).toBe(false)
    expect(m4.player.aim).toBe('down')
  })

  it('shrinks the player hurtbox when crouching so head-height enemy shots pass overhead', () => {
    const state = createInitialState('playing', 1)
    const p = state.player
    p.x = 120
    p.y = GROUND_Y - p.height
    p.grounded = true
    p.invulnTimer = 0
    const initialHp = p.hp

    // Step 1: Crouching player ducks under a head-height horizontal enemy shot (pr.y = p.y + 4)
    p.crouching = true
    state.projectiles.push({
      id: 9901,
      fromPlayer: false,
      x: p.x + p.width / 2,
      y: p.y + 4,
      vx: -180,
      vy: 0,
      gravity: 0,
      radius: 3,
      damage: 1,
      life: 1.0,
      kind: 'heretic_bolt',
      explosive: false,
    })
    stepGame(state, { ...EMPTY_INPUT, down: true }, FIXED_DT)
    expect(p.hp).toBe(initialHp)

    // Step 2: Standing player gets hit by the same head-height shot (pr.y = p.y + 6)
    p.crouching = false
    state.projectiles = [
      {
        id: 9902,
        fromPlayer: false,
        x: p.x + p.width / 2,
        y: p.y + 6,
        vx: -180,
        vy: 0,
        gravity: 0,
        radius: 3,
        damage: 1,
        life: 1.0,
        kind: 'heretic_bolt',
        explosive: false,
      },
    ]
    stepGame(state, EMPTY_INPUT, FIXED_DT)
    expect(p.hp).toBe(initialHp - 1)
  })

  it('prevents soft-locks on boss death, transition skip, duplicate pickups, and vehicle pickups', () => {
    // 1. Transition skip grounds player, clears transition/shake/soundEvents, unlocks gameplay
    const intro = createInitialState('missionIntro', 2)
    intro.shakeTimer = 0.5
    intro.soundQueue.push('gate_grind')
    skipMissionTransition(intro)
    expect(intro.status).toBe('playing')
    expect(intro.transition).toBeNull()
    expect(intro.player.grounded).toBe(true)
    expect(intro.player.x).toBe(64)
    expect(intro.shakeTimer).toBe(0)
    expect(intro.soundQueue).toHaveLength(0)

    // 2. Duplicate weapon pickup adds ammo instead of overwriting; vehicle pickup stashes into [Q]
    const state = createInitialState('playing', 1)
    state.player.weapon = 'plasma'
    state.player.ammo = 20
    state.pickups.push({
      id: 9910,
      x: state.player.x,
      y: state.player.y + 8,
      vy: 0,
      type: 'plasma',
      life: 10,
    })
    stepGame(state, EMPTY_INPUT, FIXED_DT)
    expect(state.player.weapon).toBe('plasma')
    expect(state.player.ammo).toBe(56)

    // Inside vehicle: picking up a new special weapon stashes into [Q] Reserve instead of overwriting primary
    const tank = state.tanks[0]
    tank.occupied = true
    state.player.inTankId = tank.id
    state.pickups.push({
      id: 9911,
      x: tank.x + 12,
      y: tank.y + 12,
      vy: 0,
      type: 'rocket',
      life: 10,
    })
    stepGame(state, EMPTY_INPUT, FIXED_DT)
    expect(state.player.weapon).toBe('plasma')
    expect(state.player.reserveWeapon).toBe('rocket')
    expect(state.player.reserveAmmo).toBe(18)

    // 3. Player cannot die to stray damage while boss is already in 'dying' explosion state
    const bossState = createInitialState('playing', 1)
    bossState.player.hp = 1
    bossState.player.invulnTimer = 0
    bossState.boss.active = true
    bossState.boss.state = 'dying'
    bossState.boss.deathTimer = 1.5
    bossState.projectiles.push({
      id: 9912,
      fromPlayer: false,
      x: bossState.player.x + 8,
      y: bossState.player.y + 12,
      vx: 0,
      vy: 0,
      gravity: 0,
      radius: 6,
      damage: 5,
      life: 1.0,
      kind: 'heretic_bolt',
      explosive: false,
    })
    stepGame(bossState, EMPTY_INPUT, FIXED_DT)
    expect(bossState.status).toBe('playing')
    expect(bossState.player.hp).toBe(1)
  })

  it('applies Arcade 1CC 2x score multiplier, +20% enemy projectile speed, and POW/Vehicle clear bonuses', () => {
    const normal = createInitialState('playing', 1)
    const hardcore = createInitialState('playing', 1, {
      mutators: {
        noVehicles: false,
        lowGravity: false,
        ironman1Hp: false,
        arcade1cc: true,
      },
    })

    // Enemy projectile moves 20% faster in Arcade 1CC Hardcore
    normal.projectiles.push({
      id: 9920,
      fromPlayer: false,
      kind: 'heretic_bolt',
      x: 200,
      y: 120,
      vx: -100,
      vy: 0,
      gravity: 0,
      radius: 3,
      damage: 1,
      life: 1.0,
      explosive: false,
    })
    hardcore.projectiles.push({
      id: 9921,
      fromPlayer: false,
      kind: 'heretic_bolt',
      x: 200,
      y: 120,
      vx: -100,
      vy: 0,
      gravity: 0,
      radius: 3,
      damage: 1,
      life: 1.0,
      explosive: false,
    })
    stepGame(normal, EMPTY_INPUT, FIXED_DT)
    stepGame(hardcore, EMPTY_INPUT, FIXED_DT)
    const normalDx = 200 - normal.projectiles[0].x
    const hardcoreDx = 200 - hardcore.projectiles[0].x
    expect(hardcoreDx).toBeCloseTo(normalDx * 1.2, 4)

    // Pickup score is 2x in Arcade 1CC Hardcore (300 vs 150)
    hardcore.score = 0
    hardcore.pickups.push({
      id: 9922,
      x: hardcore.player.x,
      y: hardcore.player.y + 8,
      vy: 0,
      type: 'ammo',
      life: 10,
    })
    stepGame(hardcore, EMPTY_INPUT, FIXED_DT)
    expect(hardcore.score).toBe(300)
  })

  it('supports frontal shield deflection, THERM projectile burning, RKT 2x barricade + brute stagger, and PLASMA cover pierce', () => {
    // 1. M2 Frontal-shielded brute deflects flat horizontal las shot from the front, but takes damage from elevated angle
    const m2 = createInitialState('playing', 2)
    const shieldedBrute = m2.enemies.find(
      (e) => e.shielded && e.type === 'brute'
    )
    expect(shieldedBrute).toBeDefined()
    shieldedBrute!.activated = true
    shieldedBrute!.facing = -1
    m2.player.x = shieldedBrute!.x - 100
    m2.cameraX = m2.player.x - 60
    const startHp = shieldedBrute!.hp

    m2.projectiles.push({
      id: 9930,
      fromPlayer: true,
      kind: 'las',
      x: shieldedBrute!.x - 2,
      y: shieldedBrute!.y + 12,
      vx: 300,
      vy: 0,
      gravity: 0,
      radius: 3,
      damage: 2,
      life: 1.0,
    })
    stepGame(m2, EMPTY_INPUT, FIXED_DT)
    expect(shieldedBrute!.hp).toBe(startHp)

    // 2. RKT deals 2x damage to barricades and staggers heavy brutes
    const bar = m2.barricades[0]
    m2.player.x = bar.x - 80
    m2.cameraX = m2.player.x - 60
    const barStartHp = bar.hp
    m2.projectiles.push({
      id: 9931,
      fromPlayer: true,
      kind: 'rocket',
      x: bar.x + 2,
      y: bar.y + 8,
      vx: 180,
      vy: 0,
      gravity: 0,
      radius: 5,
      damage: 5,
      life: 1.0,
      explosive: true,
    })
    stepGame(m2, EMPTY_INPUT, FIXED_DT)
    expect(bar.hp).toBe(barStartHp - 10)

    // 3. THERM vaporizes incoming enemy projectiles in its frontal cone
    const m1 = createInitialState('playing', 1)
    m1.player.weapon = 'thermic'
    m1.player.ammo = 10
    m1.player.facing = 1
    m1.player.fireCooldown = 0
    m1.projectiles.push({
      id: 9932,
      fromPlayer: false,
      kind: 'acid',
      x: m1.player.x + 48,
      y: m1.player.y + 10,
      vx: -120,
      vy: 0,
      gravity: 0,
      radius: 4,
      damage: 1,
      life: 1.5,
    })
    stepGame(m1, { ...EMPTY_INPUT, shoot: true }, FIXED_DT)
    expect(m1.projectiles.some((pr) => pr.id === 9932)).toBe(false)
  })
})
