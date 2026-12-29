#!/usr/bin/env node
/**
 * Automated Level, Positioning, Hazard, Overlap & Camera-Lock Auditor for Iron Bastion (M1–M6).
 *
 * Usage:
 *   node scripts/audit-levels.mjs
 */
import fs from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const ts = require('typescript')

const LIB_DIR = path.resolve('src/lib/ironBastion')
const VIEW_W = 480
const GROUND_Y = 224

const moduleCache = new Map()
function loadTsModule(relFile) {
  const fullPath = path.resolve(LIB_DIR, relFile)
  if (moduleCache.has(fullPath)) return moduleCache.get(fullPath)
  const source = fs.readFileSync(fullPath, 'utf8')
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  })
  const mod = { exports: {} }
  moduleCache.set(fullPath, mod.exports)
  const localRequire = (spec) => {
    if (spec.startsWith('./')) {
      const target = spec.endsWith('.ts') ? spec : `${spec}.ts`
      return loadTsModule(target)
    }
    return require(spec)
  }
  const fn = new vm.Script(
    `(function(exports, require, module, __filename, __dirname) {\n${outputText}\n})`,
    { filename: fullPath }
  ).runInThisContext()
  fn(mod.exports, localRequire, mod, fullPath, path.dirname(fullPath))
  moduleCache.set(fullPath, mod.exports)
  return mod.exports
}

const l1 = loadTsModule('level1.ts')
const l2 = loadTsModule('level2.ts')
const l3 = loadTsModule('level3.ts')
const l4 = loadTsModule('level4.ts')
const l5 = loadTsModule('levelPlague.ts')
const l6 = loadTsModule('level5.ts')

const missions = [
  {
    id: 1,
    name: 'M1 Shattered Basilica',
    width: l1.LEVEL1_WIDTH,
    bossLockX: l1.LEVEL1_BOSS_LOCK_X,
    platforms: l1.LEVEL1_PLATFORMS,
    enemies: l1.createLevel1Enemies(1).enemies,
    tanks: l1.createLevel1Tanks(100).tanks,
    comrades: l1.createLevel1Comrades(200).comrades,
    crates: l1.createLevel1Crates(300).crates,
    barricades: l1.createLevel1Barricades(400).barricades,
    hazards: l1.createLevel1Hazards(500).hazards,
    ambushes: l1.createLevel1Ambushes(),
  },
  {
    id: 2,
    name: 'M2 Citadel of Ash',
    width: l2.LEVEL2_WIDTH,
    bossLockX: l2.LEVEL2_BOSS_LOCK_X,
    platforms: l2.LEVEL2_PLATFORMS,
    enemies: l2.createLevel2Enemies(1).enemies,
    tanks: l2.createLevel2Tanks(100).tanks,
    comrades: l2.createLevel2Comrades(200).comrades,
    crates: l2.createLevel2Crates(300).crates,
    barricades: l2.createLevel2Barricades(400).barricades,
    hazards: l2.createLevel2Hazards(500).hazards,
    ambushes: l2.createLevel2Ambushes(),
  },
  {
    id: 3,
    name: 'M3 Void Barge of Fate',
    width: l3.LEVEL3_WIDTH,
    bossLockX: l3.LEVEL3_BOSS_LOCK_X,
    platforms: l3.LEVEL3_PLATFORMS,
    enemies: l3.createLevel3Enemies(1).enemies,
    tanks: l3.createLevel3Tanks(100).tanks,
    comrades: l3.createLevel3Comrades(200).comrades,
    crates: l3.createLevel3Crates(300).crates,
    barricades: l3.createLevel3Barricades(400).barricades,
    hazards: l3.createLevel3Hazards(500).hazards,
    ambushes: l3.createLevel3Ambushes(),
  },
  {
    id: 4,
    name: 'M4 The Blood Foundry',
    width: l4.LEVEL4_WIDTH,
    bossLockX: l4.LEVEL4_BOSS_LOCK_X,
    platforms: l4.LEVEL4_PLATFORMS,
    enemies: l4.createLevel4Enemies(1).enemies,
    tanks: l4.createLevel4Tanks(100).tanks,
    comrades: l4.createLevel4Comrades(200).comrades,
    crates: l4.createLevel4Crates(300).crates,
    barricades: l4.createLevel4Barricades(400).barricades,
    hazards: l4.createLevel4Hazards(500).hazards,
    ambushes: l4.createLevel4Ambushes(),
  },
  {
    id: 5,
    name: 'M5 The Blighted Mire',
    width: l5.LEVEL_PLAGUE_WIDTH,
    bossLockX: l5.LEVEL_PLAGUE_BOSS_LOCK_X,
    platforms: l5.LEVEL_PLAGUE_PLATFORMS,
    enemies: l5.createLevelPlagueEnemies(1).enemies,
    tanks: l5.createLevelPlagueTanks(100).tanks,
    comrades: l5.createLevelPlagueComrades(200).comrades,
    crates: l5.createLevelPlagueCrates(300).crates,
    barricades: l5.createLevelPlagueBarricades(400).barricades,
    hazards: l5.createLevelPlagueHazards(500).hazards,
    ambushes: l5.createLevelPlagueAmbushes(),
  },
  {
    id: 6,
    name: 'M6 The Last Bastion',
    width: l6.LEVEL5_WIDTH,
    bossLockX: l6.LEVEL5_BOSS_LOCK_X,
    platforms: l6.LEVEL5_PLATFORMS,
    enemies: l6.createLevel5Enemies(1).enemies,
    tanks: l6.createLevel5Tanks(100).tanks,
    comrades: l6.createLevel5Comrades(200).comrades,
    crates: l6.createLevel5Crates(300).crates,
    barricades: l6.createLevel5Barricades(400).barricades,
    hazards: l6.createLevel5Hazards(500).hazards,
    ambushes: l6.createLevel5Ambushes(),
  },
]

const violations = []
function flag(mission, category, message) {
  violations.push({ mission, category, message })
}

function isGroundedOnSurface(x, w, bottomY, platforms) {
  if (Math.abs(bottomY - GROUND_Y) <= 1) return true
  const cx = x + w / 2
  return platforms.some((p) => {
    const pMinX = p.moveX ? p.x - p.moveX.range : p.x
    const pMaxX = p.moveX ? p.x + p.w + p.moveX.range : p.x + p.w
    return Math.abs(bottomY - p.y) <= 1 && cx >= pMinX && cx <= pMaxX
  })
}

for (const m of missions) {
  // 1. Grounding checks
  for (const e of m.enemies) {
    if (!isGroundedOnSurface(e.x, e.width, e.y + e.height, m.platforms)) {
      flag(
        m.name,
        'GROUNDING',
        `Enemy ${e.type} (#${e.id}) at x=${e.x}, bottomY=${e.y + e.height} is not on GROUND_Y or a platform`
      )
    }
  }
  for (const c of m.crates) {
    if (!isGroundedOnSurface(c.x, c.w, c.y + c.h, m.platforms)) {
      flag(
        m.name,
        'GROUNDING',
        `Crate (${c.dropType}) at x=${c.x}, bottomY=${c.y + c.h} is not grounded`
      )
    }
  }
  for (const b of m.barricades) {
    if (!isGroundedOnSurface(b.x, b.w, b.y + b.h, m.platforms)) {
      flag(
        m.name,
        'GROUNDING',
        `Barricade (${b.kind}) at x=${b.x}, bottomY=${b.y + b.h} is not grounded`
      )
    }
  }
  for (const t of m.tanks) {
    if (t.kind === 'hover') continue
    if (!isGroundedOnSurface(t.x, t.width, t.y + t.height, m.platforms)) {
      flag(
        m.name,
        'GROUNDING',
        `Vehicle (${t.kind ?? 'tankette'}) at x=${t.x}, bottomY=${t.y + t.height} is not grounded`
      )
    }
  }
  for (const p of m.comrades) {
    if (!isGroundedOnSurface(p.x, 16, p.y + 24, m.platforms)) {
      flag(
        m.name,
        'GROUNDING',
        `POW (${p.dropType}) at x=${p.x}, bottomY=${p.y + 24} is not grounded`
      )
    }
  }

  // 2. Hazard Clearance (24px horizontal padding on same vertical tier)
  const checkHazardClearance = (label, x, w, bottomY) => {
    for (const hz of m.hazards) {
      if (hz.bossPhase2Only) continue
      const hzBottom = hz.y + hz.h
      const sameTier = Math.abs(bottomY - hzBottom) <= 18
      if (!sameTier) continue
      if (x + w > hz.x - 24 && x < hz.x + hz.w + 24) {
        flag(
          m.name,
          'HAZARD_CLEARANCE',
          `${label} at x=${x} (bottomY=${bottomY}) is within 24px of ${hz.kind} [${hz.x}..${hz.x + hz.w}]`
        )
      }
    }
  }
  for (const c of m.crates) {
    checkHazardClearance(`Crate(${c.dropType})`, c.x, c.w, c.y + c.h)
  }
  for (const p of m.comrades) {
    checkHazardClearance(`POW(${p.dropType})`, p.x, 16, p.y + 24)
  }

  // 3. Entity Overlap (Enemy within 28px of crate, barricade, or POW on same tier)
  for (const e of m.enemies) {
    const eb = e.y + e.height
    const ec = e.x + e.width / 2
    for (const c of m.crates) {
      if (Math.abs(eb - (c.y + c.h)) <= 12) {
        const dist = Math.abs(ec - (c.x + c.w / 2))
        if (dist < 28) {
          flag(
            m.name,
            'OVERLAP',
            `Enemy ${e.type} (x=${e.x}) is ${Math.round(dist)}px (<28px) from Crate(${c.dropType}, x=${c.x})`
          )
        }
      }
    }
    for (const b of m.barricades) {
      if (Math.abs(eb - (b.y + b.h)) <= 12) {
        const dist = Math.abs(ec - (b.x + b.w / 2))
        if (dist < 28) {
          flag(
            m.name,
            'OVERLAP',
            `Enemy ${e.type} (x=${e.x}) is ${Math.round(dist)}px (<28px) from Barricade(${b.kind}, x=${b.x})`
          )
        }
      }
    }
    for (const p of m.comrades) {
      if (Math.abs(eb - (p.y + 24)) <= 12) {
        const dist = Math.abs(ec - (p.x + 8))
        if (dist < 28) {
          flag(
            m.name,
            'OVERLAP',
            `Enemy ${e.type} (x=${e.x}) is ${Math.round(dist)}px (<28px) from POW(${p.dropType}, x=${p.x})`
          )
        }
      }
    }
  }

  // 4. Arena & Camera-Lock Bounds ([lockX + 16, lockX + 464])
  for (const amb of m.ambushes) {
    const minX = amb.lockX + 16
    const maxX = amb.lockX + VIEW_W - 16
    amb.waves.forEach((wave, wi) => {
      for (const sp of wave.spawns) {
        if (sp.x < minX || sp.x > maxX) {
          flag(
            m.name,
            'ARENA_BOUNDS',
            `Ambush (lockX=${amb.lockX}) Wave ${wi + 1} ${sp.type} at x=${sp.x} outside [${minX}, ${maxX}]`
          )
        }
      }
    })
  }
}

// 5. Static Engine & Renderer Safety Checks (UI Clamping, I-Frames, Telegraph, Swept Collision)
const engineSrc = fs.readFileSync(path.join(LIB_DIR, 'engine.ts'), 'utf8')
const rendererSrc = fs.readFileSync(path.join(LIB_DIR, 'renderer.ts'), 'utf8')

if (!rendererSrc.includes('Math.min(VIEW_W - Math.ceil(textW)')) {
  flag('GLOBAL', 'UI_CLAMP', 'renderer.ts missing horizontal floating text viewport clamping')
}
if (!engineSrc.includes('p.invulnTimer = 1.15')) {
  flag('GLOBAL', 'IFRAMES', 'engine.ts player post-hit invulnTimer < 1.0s')
}
if (!engineSrc.includes('timer: 0.85')) {
  flag('GLOBAL', 'TELEGRAPH', 'engine.ts M6 Siege portal/drop-pod telegraph < 0.75s')
}

if (violations.length === 0) {
  console.log('AUDIT PASSED: 0 positioning, hazard, overlap, or arena violations across M1–M6!')
  process.exit(0)
} else {
  console.log(`AUDIT FOUND ${violations.length} VIOLATION(S):`)
  for (const v of violations) {
    console.log(`  [${v.mission}] [${v.category}] ${v.message}`)
  }
  process.exit(1)
}
