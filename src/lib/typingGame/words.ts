import type { EnemyKind, GameMode, PromptEntry } from './types'

const EN_EASY: PromptEntry[] = [
  'bone',
  'crypt',
  'dark',
  'dead',
  'doom',
  'dusk',
  'fang',
  'fear',
  'fog',
  'ghost',
  'ghoul',
  'grave',
  'grim',
  'howl',
  'mist',
  'moon',
  'night',
  'omen',
  'pale',
  'rot',
  'ruin',
  'scar',
  'skull',
  'soul',
  'tomb',
  'void',
  'wail',
  'ward',
  'ash',
  'bite',
  'claw',
  'cold',
  'crawl',
  'dread',
  'eerie',
  'flesh',
  'gloom',
  'haunt',
  'lurk',
  'moan',
  'pulse',
  'reap',
  'shade',
  'slash',
  'spine',
  'stalk',
  'thorn',
  'witch',
].map((text) => ({ text }))

const EN_MEDIUM: PromptEntry[] = [
  'lantern',
  'phantom',
  'skeleton',
  'vampire',
  'banshee',
  'cemetery',
  'midnight',
  'shadow',
  'specter',
  'eclipse',
  'gargoyle',
  'requiem',
  'shrouded',
  'undead',
  'werewolf',
  'catacomb',
  'cursed',
  'headless',
  'labyrinth',
  'monolith',
  'obsidian',
  'reckoning',
  'revenant',
  'sentinel',
  'sinister',
  'sorcerer',
  'stalker',
  'twilight',
  'wraith',
  'apparition',
  'blackout',
  'bloodmoon',
  'coffin',
  'creeping',
  'deadbolt',
  'exorcist',
  'forsaken',
  'graveyard',
  'hellhound',
  'nightmare',
  'poltergeist',
  'ritual',
].map((text) => ({ text }))

const EN_HARD: PromptEntry[] = [
  'bone crusher',
  'dark ritual',
  'cold iron',
  'dead silence',
  'final stand',
  'grave keeper',
  'iron gate',
  'last breath',
  'lunar eclipse',
  'midnight bell',
  'pale rider',
  'red moon',
  'shadow walker',
  'silver bullet',
  'soul reaper',
  'tomb raider',
  'cursed blade',
  'bloody fang',
  'hollow knight',
  'phantom limb',
  'necromancer',
  'abomination',
  'resurrection',
  'overwhelming',
  'barricade',
  'headshot',
  'nightwatch',
  'gravebound',
].map((text) => ({ text }))

const EN_PROJECTILE: PromptEntry[] = [
  'bat',
  'hex',
  'zap',
  'jaw',
  'cut',
  'hit',
  'run',
  'aim',
  'axe',
  'bow',
  'fog',
  'ice',
  'ash',
  'imp',
  'orb',
  'maw',
].map((text) => ({ text }))

const EN_BOSS: PromptEntry[] = [
  'reload your keyboard',
  'hold the barricade',
  'aim for the shadows',
  'dawn is still far away',
  'the dead never sleep',
  'strike before midnight',
  'no mercy for the horde',
  'stand your ground now',
  'light the final lantern',
  'break the ancient curse',
  'survive the endless night',
  'faster than the darkness',
].map((text) => ({ text }))

const JP_EASY: PromptEntry[] = [
  { display: '闇', kana: 'やみ', text: 'yami' },
  { display: '墓', kana: 'はか', text: 'haka' },
  { display: '夜', kana: 'よる', text: 'yoru' },
  { display: '月', kana: 'つき', text: 'tsuki' },
  { display: '霧', kana: 'きり', text: 'kiri' },
  { display: '影', kana: 'かげ', text: 'kage' },
  { display: '鬼', kana: 'おに', text: 'oni' },
  { display: '骨', kana: 'ほね', text: 'hone' },
  { display: '牙', kana: 'きば', text: 'kiba' },
  { display: '爪', kana: 'つめ', text: 'tsume' },
  { display: '門', kana: 'もん', text: 'monn' },
  { display: '鐘', kana: 'かね', text: 'kane' },
  { display: '声', kana: 'こえ', text: 'koe' },
  { display: '森', kana: 'もり', text: 'mori' },
  { display: '毒', kana: 'どく', text: 'doku' },
  { display: '呪い', kana: 'のろい', text: 'noroi' },
  { display: '霊', kana: 'れい', text: 'rei' },
  { display: '罠', kana: 'わな', text: 'wana' },
  { display: '炎', kana: 'ほのお', text: 'honoo' },
  { display: '嵐', kana: 'あらし', text: 'arashi' },
]

const JP_MEDIUM: PromptEntry[] = [
  { display: 'ゾンビ', kana: 'ぞんび', text: 'zonbi' },
  { display: '墓場', kana: 'はかば', text: 'hakaba' },
  { display: '幽霊', kana: 'ゆうれい', text: 'yuurei' },
  { display: '怪物', kana: 'かいぶつ', text: 'kaibutsu' },
  { display: '悪夢', kana: 'あくむ', text: 'akumu' },
  { display: '暗闇', kana: 'くらやみ', text: 'kurayami' },
  { display: '満月', kana: 'まんげつ', text: 'mangetsu' },
  { display: '骸骨', kana: 'がいこつ', text: 'gaikotsu' },
  { display: '吸血鬼', kana: 'きゅうけつき', text: 'kyuuketsuki' },
  { display: '真夜中', kana: 'まよなか', text: 'mayonaka' },
  { display: '足音', kana: 'あしおと', text: 'ashioto' },
  { display: '悲鳴', kana: 'ひめい', text: 'himei' },
  { display: '恐怖', kana: 'きょうふ', text: 'kyoufu' },
  { display: '妖怪', kana: 'ようかい', text: 'youkai' },
  { display: '魔法', kana: 'まほう', text: 'mahou' },
  { display: '稲妻', kana: 'いなずま', text: 'inazuma' },
  { display: '迷宮', kana: 'めいきゅう', text: 'meikyuu' },
  { display: '亡霊', kana: 'ぼうれい', text: 'bourei' },
  { display: '棺桶', kana: 'かんおけ', text: 'kanoke' },
  { display: '狼男', kana: 'おおかみおとこ', text: 'ookamiotoko' },
]

const JP_HARD: PromptEntry[] = [
  { display: '死霊術師', kana: 'しりょうじゅつし', text: 'shiryoujutsushi' },
  { display: '気をつけて', kana: 'きをつけて', text: 'kiwotsukete' },
  { display: '逃げられない', kana: 'にげられない', text: 'nigerarenai' },
  { display: '銀の弾丸', kana: 'ぎんのだんがん', text: 'ginnodangann' },
  { display: '赤い満月', kana: 'あかいまんげつ', text: 'akaimangetsu' },
  { display: '暗黒の森', kana: 'あんこくのもり', text: 'ankokunomori' },
  { display: '最後の防衛', kana: 'さいごのぼうえい', text: 'saigonobouei' },
  { display: '呪いの館', kana: 'のろいのやかた', text: 'noroinoyakata' },
  { display: '静かな夜', kana: 'しずかなよる', text: 'shizukanayoru' },
  { display: '影が迫る', kana: 'かげがせまる', text: 'kagegasemaru' },
  { display: '夜明け前', kana: 'よあけまえ', text: 'yoakemae' },
  { display: '絶対絶命', kana: 'ぜったいぜつめい', text: 'zettaizetsumei' },
]

const JP_PROJECTILE: PromptEntry[] = [
  { display: '蝙蝠', kana: 'こうもり', text: 'koumori' },
  { display: '火球', kana: 'かきゅう', text: 'kakyuu' },
  { display: '矢', kana: 'や', text: 'ya' },
  { display: '刃', kana: 'やいば', text: 'yaiba' },
  { display: '牙', kana: 'きば', text: 'kiba' },
  { display: '雷', kana: 'かみなり', text: 'kaminari' },
]

const JP_BOSS: PromptEntry[] = [
  {
    display: 'ここを守り抜け',
    kana: 'ここをまもりぬけ',
    text: 'kokowomamorinuke',
  },
  { display: '闇を切り裂け', kana: 'やみをきりさけ', text: 'yamiwokirisake' },
  {
    display: '朝まで生き残れ',
    kana: 'あさまでいきのこれ',
    text: 'asamadeikinokore',
  },
  {
    display: '狙いを定めろ',
    kana: 'ねらいをさだめろ',
    text: 'neraiwosadamero',
  },
  {
    display: '呪いを打ち砕け',
    kana: 'のろいをうちくだけ',
    text: 'noroiwouchikudake',
  },
  {
    display: '怯まず立ち向かえ',
    kana: 'ひるまずたちむかえ',
    text: 'hirumazutachimukae',
  },
  {
    display: '今が反撃の時だ',
    kana: 'いまがはんげきのときだ',
    text: 'imagahangekinotokida',
  },
  {
    display: '光を呼び戻せ',
    kana: 'ひかりをよびもどせ',
    text: 'hikariwoyobimodose',
  },
]

export const POWERUP_PROMPTS: Record<
  GameMode,
  { medkit: PromptEntry; freeze: PromptEntry }
> = {
  en: {
    medkit: { text: 'medkit' },
    freeze: { text: 'freeze' },
  },
  jp: {
    medkit: { display: '回復', kana: 'かいふく', text: 'kaifuku' },
    freeze: { display: '凍結', kana: 'とうけつ', text: 'touketsu' },
  },
}

function pickUnused(
  pool: PromptEntry[],
  used: Set<string>,
  avoidFirstChars: Set<string>
): PromptEntry {
  // Prefer entries that are both unused AND don't share a first letter with an active enemy
  const ideal = pool.filter(
    (entry) =>
      !used.has(entry.text) && !avoidFirstChars.has(entry.text[0].toLowerCase())
  )
  if (ideal.length > 0) {
    const chosen = ideal[Math.floor(Math.random() * ideal.length)]
    used.add(chosen.text)
    return chosen
  }

  const nonColliding = pool.filter(
    (entry) => !avoidFirstChars.has(entry.text[0].toLowerCase())
  )
  if (nonColliding.length > 0) {
    const chosen = nonColliding[Math.floor(Math.random() * nonColliding.length)]
    used.add(chosen.text)
    return chosen
  }

  const chosen = pool[Math.floor(Math.random() * pool.length)]
  used.add(chosen.text)
  return chosen
}

export function pickPromptsForEnemy(
  kind: EnemyKind,
  mode: GameMode,
  wave: number,
  used: Set<string>,
  avoidFirstChars: Set<string>
): PromptEntry[] {
  if (kind === 'medkit') return [POWERUP_PROMPTS[mode].medkit]
  if (kind === 'freeze') return [POWERUP_PROMPTS[mode].freeze]

  const isEn = mode === 'en'
  if (kind === 'boss') {
    const count = Math.min(6, 4 + Math.floor(wave / 10))
    const pool = isEn ? EN_BOSS : JP_BOSS
    const prompts: PromptEntry[] = []
    const localUsed = new Set(used)
    for (let i = 0; i < count; i++) {
      prompts.push(
        pickUnused(pool, localUsed, i === 0 ? avoidFirstChars : new Set())
      )
    }
    return prompts
  }

  if (kind === 'bat') {
    return [
      pickUnused(isEn ? EN_PROJECTILE : JP_PROJECTILE, used, avoidFirstChars),
    ]
  }
  if (kind === 'runner') {
    return [pickUnused(isEn ? EN_EASY : JP_EASY, used, avoidFirstChars)]
  }
  if (kind === 'brute') {
    return [pickUnused(isEn ? EN_HARD : JP_HARD, used, avoidFirstChars)]
  }

  // Walker scales from easy (waves 1-2) -> medium (waves 3+) -> occasional hard (wave 7+)
  const pool =
    wave <= 2
      ? isEn
        ? EN_EASY
        : JP_EASY
      : wave <= 6
        ? isEn
          ? EN_MEDIUM
          : JP_MEDIUM
        : Math.random() < 0.35
          ? isEn
            ? EN_HARD
            : JP_HARD
          : isEn
            ? EN_MEDIUM
            : JP_MEDIUM

  return [pickUnused(pool, used, avoidFirstChars)]
}
