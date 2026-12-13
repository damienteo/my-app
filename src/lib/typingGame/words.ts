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
  { display: '闇', kana: 'やみ', text: 'yami', meaning: 'darkness' },
  { display: '墓', kana: 'はか', text: 'haka', meaning: 'grave' },
  { display: '夜', kana: 'よる', text: 'yoru', meaning: 'night' },
  { display: '月', kana: 'つき', text: 'tsuki', meaning: 'moon' },
  { display: '霧', kana: 'きり', text: 'kiri', meaning: 'fog' },
  { display: '影', kana: 'かげ', text: 'kage', meaning: 'shadow' },
  { display: '鬼', kana: 'おに', text: 'oni', meaning: 'demon' },
  { display: '骨', kana: 'ほね', text: 'hone', meaning: 'bone' },
  { display: '牙', kana: 'きば', text: 'kiba', meaning: 'fang' },
  { display: '爪', kana: 'つめ', text: 'tsume', meaning: 'claw' },
  { display: '門', kana: 'もん', text: 'monn', meaning: 'gate' },
  { display: '鐘', kana: 'かね', text: 'kane', meaning: 'bell' },
  { display: '声', kana: 'こえ', text: 'koe', meaning: 'voice' },
  { display: '森', kana: 'もり', text: 'mori', meaning: 'forest' },
  { display: '毒', kana: 'どく', text: 'doku', meaning: 'poison' },
  { display: '呪い', kana: 'のろい', text: 'noroi', meaning: 'curse' },
  { display: '霊', kana: 'れい', text: 'rei', meaning: 'spirit' },
  { display: '罠', kana: 'わな', text: 'wana', meaning: 'trap' },
  { display: '炎', kana: 'ほのお', text: 'honoo', meaning: 'flame' },
  { display: '嵐', kana: 'あらし', text: 'arashi', meaning: 'storm' },
]

const JP_MEDIUM: PromptEntry[] = [
  { display: 'ゾンビ', kana: 'ぞんび', text: 'zonbi', meaning: 'zombie' },
  { display: '墓場', kana: 'はかば', text: 'hakaba', meaning: 'graveyard' },
  { display: '幽霊', kana: 'ゆうれい', text: 'yuurei', meaning: 'ghost' },
  { display: '怪物', kana: 'かいぶつ', text: 'kaibutsu', meaning: 'monster' },
  { display: '悪夢', kana: 'あくむ', text: 'akumu', meaning: 'nightmare' },
  {
    display: '暗闇',
    kana: 'くらやみ',
    text: 'kurayami',
    meaning: 'pitch dark',
  },
  { display: '満月', kana: 'まんげつ', text: 'mangetsu', meaning: 'full moon' },
  { display: '骸骨', kana: 'がいこつ', text: 'gaikotsu', meaning: 'skeleton' },
  {
    display: '吸血鬼',
    kana: 'きゅうけつき',
    text: 'kyuuketsuki',
    meaning: 'vampire',
  },
  {
    display: '真夜中',
    kana: 'まよなか',
    text: 'mayonaka',
    meaning: 'midnight',
  },
  { display: '足音', kana: 'あしおと', text: 'ashioto', meaning: 'footsteps' },
  { display: '悲鳴', kana: 'ひめい', text: 'himei', meaning: 'scream' },
  { display: '恐怖', kana: 'きょうふ', text: 'kyoufu', meaning: 'terror' },
  { display: '妖怪', kana: 'ようかい', text: 'youkai', meaning: 'yokai' },
  { display: '魔法', kana: 'まほう', text: 'mahou', meaning: 'magic' },
  { display: '稲妻', kana: 'いなずま', text: 'inazuma', meaning: 'lightning' },
  {
    display: '迷宮',
    kana: 'めいきゅう',
    text: 'meikyuu',
    meaning: 'labyrinth',
  },
  { display: '亡霊', kana: 'ぼうれい', text: 'bourei', meaning: 'phantom' },
  { display: '棺桶', kana: 'かんおけ', text: 'kanoke', meaning: 'coffin' },
  {
    display: '狼男',
    kana: 'おおかみおとこ',
    text: 'ookamiotoko',
    meaning: 'werewolf',
  },
]

const JP_HARD: PromptEntry[] = [
  {
    display: '死霊術師',
    kana: 'しりょうじゅつし',
    text: 'shiryoujutsushi',
    meaning: 'necromancer',
  },
  {
    display: '気をつけて',
    kana: 'きをつけて',
    text: 'kiwotsukete',
    meaning: 'watch out',
  },
  {
    display: '逃げられない',
    kana: 'にげられない',
    text: 'nigerarenai',
    meaning: 'no escape',
  },
  {
    display: '銀の弾丸',
    kana: 'ぎんのだんがん',
    text: 'ginnodangann',
    meaning: 'silver bullet',
  },
  {
    display: '赤い満月',
    kana: 'あかいまんげつ',
    text: 'akaimangetsu',
    meaning: 'blood moon',
  },
  {
    display: '暗黒の森',
    kana: 'あんこくのもり',
    text: 'ankokunomori',
    meaning: 'dark forest',
  },
  {
    display: '最後の防衛',
    kana: 'さいごのぼうえい',
    text: 'saigonobouei',
    meaning: 'last defense',
  },
  {
    display: '呪いの館',
    kana: 'のろいのやかた',
    text: 'noroinoyakata',
    meaning: 'cursed manor',
  },
  {
    display: '静かな夜',
    kana: 'しずかなよる',
    text: 'shizukanayoru',
    meaning: 'silent night',
  },
  {
    display: '影が迫る',
    kana: 'かげがせまる',
    text: 'kagegasemaru',
    meaning: 'shadows close in',
  },
  {
    display: '夜明け前',
    kana: 'よあけまえ',
    text: 'yoakemae',
    meaning: 'before dawn',
  },
  {
    display: '絶対絶命',
    kana: 'ぜったいぜつめい',
    text: 'zettaizetsumei',
    meaning: 'desperate straits',
  },
]

const JP_PROJECTILE: PromptEntry[] = [
  { display: '蝙蝠', kana: 'こうもり', text: 'koumori', meaning: 'bat' },
  { display: '火球', kana: 'かきゅう', text: 'kakyuu', meaning: 'fireball' },
  { display: '矢', kana: 'や', text: 'ya', meaning: 'arrow' },
  { display: '刃', kana: 'やいば', text: 'yaiba', meaning: 'blade' },
  { display: '牙', kana: 'きば', text: 'kiba', meaning: 'fang' },
  { display: '雷', kana: 'かみなり', text: 'kaminari', meaning: 'thunder' },
]

const JP_BOSS: PromptEntry[] = [
  {
    display: 'ここを守り抜け',
    kana: 'ここをまもりぬけ',
    text: 'kokowomamorinuke',
    meaning: 'hold this line',
  },
  {
    display: '闇を切り裂け',
    kana: 'やみをきりさけ',
    text: 'yamiwokirisake',
    meaning: 'cut through darkness',
  },
  {
    display: '朝まで生き残れ',
    kana: 'あさまでいきのこれ',
    text: 'asamadeikinokore',
    meaning: 'survive till dawn',
  },
  {
    display: '狙いを定めろ',
    kana: 'ねらいをさだめろ',
    text: 'neraiwosadamero',
    meaning: 'lock your aim',
  },
  {
    display: '呪いを打ち砕け',
    kana: 'のろいをうちくだけ',
    text: 'noroiwouchikudake',
    meaning: 'shatter the curse',
  },
  {
    display: '怯まず立ち向かえ',
    kana: 'ひるまずたちむかえ',
    text: 'hirumazutachimukae',
    meaning: 'face them fearlessly',
  },
  {
    display: '今が反撃の時だ',
    kana: 'いまがはんげきのときだ',
    text: 'imagahangekinotokida',
    meaning: 'time to strike back',
  },
  {
    display: '光を呼び戻せ',
    kana: 'ひかりをよびもどせ',
    text: 'hikariwoyobimodose',
    meaning: 'bring back the light',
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
    medkit: {
      display: '回復',
      kana: 'かいふく',
      text: 'kaifuku',
      meaning: '+1 HP heal',
    },
    freeze: {
      display: '凍結',
      kana: 'とうけつ',
      text: 'touketsu',
      meaning: 'slow-mo freeze',
    },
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
