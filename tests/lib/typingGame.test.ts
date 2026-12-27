import {
  buildWaveQueue,
  getEnemyPromptDisplay,
  getHudSnapshot,
  handleKeyChar,
  registerPromptPicker,
  spawnEnemy,
  startNewGame,
  stepGame,
  unlockTarget,
} from '../../src/lib/typingGame/engine'
import {
  createRomajiProgress,
  getRomajiDisplay,
  matchRomajiChar,
} from '../../src/lib/typingGame/romaji'
import {
  EN_BOSS,
  EN_EASY,
  EN_HARD,
  EN_MEDIUM,
  EN_PROJECTILE,
  FE_BOSS,
  FE_EASY,
  FE_HARD,
  FE_MEDIUM,
  FE_PROJECTILE,
  JP_BOSS,
  JP_EASY,
  JP_HARD,
  JP_MEDIUM,
  JP_PROJECTILE,
  pickPromptsForEnemy,
  POWERUP_PROMPTS,
} from '../../src/lib/typingGame/words'

registerPromptPicker(pickPromptsForEnemy)

function typeWord(
  state: ReturnType<typeof startNewGame>,
  word: string
): { hits: number; killed: boolean } {
  let hits = 0
  let killed = false
  for (const ch of word) {
    const res = handleKeyChar(state, ch)
    if (res.hit) hits += 1
    if (res.killed) killed = true
  }
  return { hits, killed }
}

describe('Japanese Romaji flexible matcher', () => {
  it('accepts Hepburn and Kunrei variants (shi/si, tsu/tu, chi/ti, fu/hu)', () => {
    // かいぶつ -> kaibutsu OR kaibutu
    let prog = createRomajiProgress('かいぶつ', 'kaibutsu')
    for (const ch of 'kaibutu') {
      const res = matchRomajiChar(prog, ch)
      expect(res.matched).toBe(true)
      prog = res.next
    }
    expect(getRomajiDisplay(prog)).toEqual({ typed: 'kaibutu', remaining: '' })

    // あらし -> arashi OR arasi
    let prog2 = createRomajiProgress('あらし', 'arashi')
    for (const ch of 'arasi') {
      const res = matchRomajiChar(prog2, ch)
      expect(res.matched).toBe(true)
      prog2 = res.next
    }
    expect(getRomajiDisplay(prog2)).toEqual({ typed: 'arasi', remaining: '' })
  })

  it('handles sokuon (っ) doubled consonants and moraic ん cleanly', () => {
    // ぜったい -> zettai
    let prog = createRomajiProgress('ぜったい', 'zettai')
    let completed = false
    for (const ch of 'zettai') {
      const res = matchRomajiChar(prog, ch)
      expect(res.matched).toBe(true)
      completed = res.completed
      prog = res.next
    }
    expect(completed).toBe(true)

    // ぞんび -> zonbi (single n before consonant b)
    let progN = createRomajiProgress('ぞんび', 'zonbi')
    let completedN = false
    for (const ch of 'zonbi') {
      const res = matchRomajiChar(progN, ch)
      expect(res.matched).toBe(true)
      completedN = res.completed
      progN = res.next
    }
    expect(completedN).toBe(true)
  })

  it('includes a non-empty meaning for every English dictionary and power-up entry', () => {
    const allEn = [
      ...EN_EASY,
      ...EN_MEDIUM,
      ...EN_HARD,
      ...EN_PROJECTILE,
      ...EN_BOSS,
      POWERUP_PROMPTS.en.medkit,
      POWERUP_PROMPTS.en.freeze,
    ]
    expect(allEn.length).toBeGreaterThanOrEqual(480)
    for (const entry of allEn) {
      expect(entry.text).toMatch(/^[a-z ]+$/)
      expect(entry.meaning?.trim().length).toBeGreaterThan(0)
    }
  })

  it('completes every Japanese and FE IT Exam dictionary entry cleanly via its display romaji', () => {
    const allJp = [
      ...JP_EASY,
      ...JP_MEDIUM,
      ...JP_HARD,
      ...JP_PROJECTILE,
      ...JP_BOSS,
      ...FE_EASY,
      ...FE_MEDIUM,
      ...FE_HARD,
      ...FE_PROJECTILE,
      ...FE_BOSS,
    ]
    expect(allJp.length).toBeGreaterThanOrEqual(680)

    for (const entry of allJp) {
      expect(entry.meaning).toBeTruthy()
      let prog = createRomajiProgress(entry.kana, entry.text)
      const target = getRomajiDisplay(prog).remaining
      let completed = false
      for (const ch of target) {
        const res = matchRomajiChar(prog, ch)
        expect(res.matched).toBe(true)
        completed = res.completed
        prog = res.next
      }
      expect(completed).toBe(true)
    }
  })
})

describe('Night of the Typing Dead game engine', () => {
  it('auto-locks onto the closest matching enemy and defeats it on completion', () => {
    const state = startNewGame('en')
    state.pendingSpawns = []
    state.enemies = []

    const far = spawnEnemy(state, 'walker', 0.2)
    far.prompts = [{ text: 'dark' }]
    const near = spawnEnemy(state, 'walker', 0.7)
    near.prompts = [{ text: 'doom' }]

    const first = handleKeyChar(state, 'd')
    expect(first.hit).toBe(true)
    expect(state.lockedEnemyId).toBe(near.id)

    // Mistype resets combo but keeps lock
    const bad = handleKeyChar(state, 'z')
    expect(bad.hit).toBe(false)
    expect(state.combo).toBe(0)
    expect(state.lockedEnemyId).toBe(near.id)

    // Finish 'oom' to defeat near enemy
    const finish = typeWord(state, 'oom')
    expect(finish.killed).toBe(true)
    expect(state.kills).toBe(1)
    expect(state.lockedEnemyId).toBeNull()
    expect(state.enemies).toHaveLength(1)
    expect(state.enemies[0].id).toBe(far.id)
  })

  it('unlocks target cleanly when Esc/Tab is pressed', () => {
    const state = startNewGame('en')
    state.pendingSpawns = []
    const walker = spawnEnemy(state, 'walker', 0.4)
    walker.prompts = [{ text: 'grave' }]

    handleKeyChar(state, 'g')
    expect(state.lockedEnemyId).toBe(walker.id)
    unlockTarget(state)
    expect(state.lockedEnemyId).toBeNull()
  })

  it('spawns a Boss every 5 waves and requires multiple phrases to defeat', () => {
    const wave5Queue = buildWaveQueue(5, 5, 5)
    expect(wave5Queue[0]).toBe('boss')

    const state = startNewGame('en')
    state.wave = 5
    state.isBossWave = true
    state.pendingSpawns = []
    const boss = spawnEnemy(state, 'boss', 0.4)
    boss.prompts = [{ text: 'hold the line' }, { text: 'break the curse' }]

    const phase1 = typeWord(state, 'hold the line')
    expect(phase1.killed).toBe(false)
    expect(boss.promptIndex).toBe(1)
    expect(boss.depth).toBeLessThan(0.4)

    // Halfway through Boss phrase 2, shoot down an incoming bat seamlessly without Esc/Tab
    typeWord(state, 'break')
    expect(state.lockedEnemyId).toBe(boss.id)
    const bat = spawnEnemy(state, 'bat', 0.6)
    bat.prompts = [{ text: 'zap' }]
    const batRes = typeWord(state, 'zap')
    expect(batRes.killed).toBe(true)
    // Boss progress ('break') is preserved; finishing ' the curse' defeats the Boss
    const phase2 = typeWord(state, ' the curse')
    expect(phase2.killed).toBe(true)
    expect(state.enemies).toHaveLength(0)
    expect(state.kills).toBe(2)
  })

  it('applies MEDKIT (+1 HP) and FREEZE power-ups and ignores them if missed', () => {
    const state = startNewGame('en')
    state.pendingSpawns = []
    state.hp = 3

    const med = spawnEnemy(state, 'medkit', 0.4)
    typeWord(state, med.prompts[0].text)
    expect(state.hp).toBe(4)

    const frz = spawnEnemy(state, 'freeze', 0.4)
    typeWord(state, frz.prompts[0].text)
    expect(state.freezeTimer).toBeGreaterThan(0)

    // Drifting power-up past 1.0 depth does NOT damage the player
    spawnEnemy(state, 'medkit', 0.99)
    stepGame(state, 0.2)
    expect(state.hp).toBe(4)
  })

  it('supports Japanese Romaji mode end-to-end and triggers gameover at 0 HP', () => {
    const state = startNewGame('jp')
    state.pendingSpawns = []
    const zombie = spawnEnemy(state, 'walker', 0.4)
    const display = getEnemyPromptDisplay(zombie, 'jp')
    expect(display.remaining.length).toBeGreaterThan(0)

    const res = typeWord(state, display.remaining)
    expect(res.killed).toBe(true)

    // Barricade breach reduces HP to 0 -> gameover
    state.hp = 1
    spawnEnemy(state, 'walker', 0.995)
    stepGame(state, 0.1)
    expect(state.status).toBe('gameover')
    expect(getHudSnapshot(state).hp).toBe(0)
  })

  it('accepts ASCII space, iOS non-breaking space, and full-width space in multi-word English prompts', () => {
    for (const spaceChar of [' ', '\u00A0', '\u3000']) {
      const state = startNewGame('en')
      state.enemies = []
      state.pendingSpawns = []
      const enemy = spawnEnemy(state, 'brute', 0.4)
      enemy.prompts = [{ text: 'red moon', meaning: 'blood-tinted lunar disc' }]
      enemy.promptIndex = 0
      enemy.enTypedCount = 0

      const res = typeWord(state, `red${spaceChar}moon`)
      expect(res.killed).toBe(true)
      expect(state.enemies).toHaveLength(0)
    }
  })
})
