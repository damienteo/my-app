import type { RomajiProgress, RomajiToken } from './types'

const KANA_TABLE: Record<string, string[]> = {
  // Digraphs (yoon)
  きゃ: ['kya'],
  きゅ: ['kyu'],
  きょ: ['kyo'],
  しゃ: ['sha', 'sya'],
  しゅ: ['shu', 'syu'],
  しょ: ['sho', 'syo'],
  ちゃ: ['cha', 'tya', 'cya'],
  ちゅ: ['chu', 'tyu', 'cyu'],
  ちょ: ['cho', 'tyo', 'cyo'],
  にゃ: ['nya'],
  にゅ: ['nyu'],
  にょ: ['nyo'],
  ひゃ: ['hya'],
  ひゅ: ['hyu'],
  ひょ: ['hyo'],
  みゃ: ['mya'],
  みゅ: ['myu'],
  みょ: ['myo'],
  りゃ: ['rya'],
  りゅ: ['ryu'],
  りょ: ['ryo'],
  ぎゃ: ['gya'],
  ぎゅ: ['gyu'],
  ぎょ: ['gyo'],
  じゃ: ['ja', 'zya', 'jya'],
  じゅ: ['ju', 'zyu', 'jyu'],
  じょ: ['jo', 'zyo', 'jyo'],
  びゃ: ['bya'],
  びゅ: ['byu'],
  びょ: ['byo'],
  ぴゃ: ['pya'],
  ぴゅ: ['pyu'],
  ぴょ: ['pyo'],
  ふぁ: ['fa', 'fua'],
  ふぃ: ['fi', 'fui'],
  ふぇ: ['fe', 'fue'],
  ふぉ: ['fo', 'fuo'],
  てぃ: ['ti', 'thi'],
  でぃ: ['di', 'dhi'],
  うぃ: ['wi'],
  うぇ: ['we'],
  ヴぁ: ['va'],
  ヴぃ: ['vi'],
  ヴぇ: ['ve'],
  ヴぉ: ['vo'],
  // Basic vowels
  あ: ['a'],
  い: ['i'],
  う: ['u'],
  え: ['e'],
  お: ['o'],
  // K / G
  か: ['ka', 'ca'],
  き: ['ki'],
  く: ['ku', 'cu'],
  け: ['ke'],
  こ: ['ko', 'co'],
  が: ['ga'],
  ぎ: ['gi'],
  ぐ: ['gu'],
  げ: ['ge'],
  ご: ['go'],
  // S / Z
  さ: ['sa'],
  し: ['shi', 'si'],
  す: ['su'],
  せ: ['se'],
  そ: ['so'],
  ざ: ['za'],
  じ: ['ji', 'zi'],
  ず: ['zu'],
  ぜ: ['ze'],
  ぞ: ['zo'],
  // T / D
  た: ['ta'],
  ち: ['chi', 'ti'],
  つ: ['tsu', 'tu'],
  て: ['te'],
  と: ['to'],
  だ: ['da'],
  ぢ: ['di', 'ji'],
  づ: ['du', 'zu'],
  で: ['de'],
  ど: ['do'],
  // N
  な: ['na'],
  に: ['ni'],
  ぬ: ['nu'],
  ね: ['ne'],
  の: ['no'],
  // H / B / P
  は: ['ha'],
  ひ: ['hi'],
  ふ: ['fu', 'hu'],
  へ: ['he'],
  ほ: ['ho'],
  ば: ['ba'],
  び: ['bi'],
  ぶ: ['bu'],
  べ: ['be'],
  ぼ: ['bo'],
  ぱ: ['pa'],
  ぴ: ['pi'],
  ぷ: ['pu'],
  ぺ: ['pe'],
  ぽ: ['po'],
  // M
  ま: ['ma'],
  み: ['mi'],
  む: ['mu'],
  め: ['me'],
  も: ['mo'],
  // Y
  や: ['ya'],
  ゆ: ['yu'],
  よ: ['yo'],
  // R
  ら: ['ra'],
  り: ['ri'],
  る: ['ru'],
  れ: ['re'],
  ろ: ['ro'],
  // W / N
  わ: ['wa'],
  を: ['wo', 'o'],
  ん: ['n', 'nn'],
  // Long vowel mark / punctuation
  ー: ['-'],
}

function toHiragana(input: string): string {
  let out = ''
  for (let i = 0; i < input.length; i++) {
    const code = input.charCodeAt(i)
    // Katakana ァ..ヶ -> Hiragana ぁ..ゖ
    if (code >= 0x30a1 && code <= 0x30f6) {
      out += String.fromCharCode(code - 0x60)
    } else {
      out += input[i]
    }
  }
  return out
}

const VOWEL_OR_Y_OR_N = /^[aiueoyn]/

export function tokenizeKanaToRomaji(kanaInput: string): RomajiToken[] {
  const hira = toHiragana(kanaInput.trim())
  const tokens: RomajiToken[] = []

  let i = 0
  while (i < hira.length) {
    const ch = hira[i]

    // Ignore spaces in kana reading
    if (ch === ' ' || ch === '　') {
      i += 1
      continue
    }

    // Sokuon (small tsu っ): double the first consonant of the following token
    if (ch === 'っ' && i + 1 < hira.length) {
      const nextPair = hira.slice(i + 1, i + 3)
      const nextBase = KANA_TABLE[nextPair]
        ? nextPair
        : KANA_TABLE[hira[i + 1]]
          ? hira[i + 1]
          : null

      if (nextBase) {
        const baseOptions = KANA_TABLE[nextBase]
        const doubledOptions: string[] = []
        for (const opt of baseOptions) {
          const first = opt[0]
          if (first && !/[aiueon]/.test(first)) {
            doubledOptions.push(first + opt)
          }
          doubledOptions.push(`ltu${opt}`, `xtu${opt}`)
        }
        tokens.push({
          kana: `っ${nextBase}`,
          options: Array.from(new Set(doubledOptions)),
        })
        i += 1 + nextBase.length
        continue
      }
    }

    // Check 2-char digraph first
    if (i + 1 < hira.length) {
      const pair = hira.slice(i, i + 2)
      if (KANA_TABLE[pair]) {
        tokens.push({ kana: pair, options: [...KANA_TABLE[pair]] })
        i += 2
        continue
      }
    }

    // Special handling for ん: allow single 'n' before non-vowel/y/n consonants,
    // require 'nn' at end of word or before vowel/y/n to avoid ambiguity.
    if (ch === 'ん') {
      const nextCh = hira[i + 1]
      const nextOpts = nextCh ? KANA_TABLE[nextCh] : null
      const nextStartsAmbiguous =
        !nextCh || (nextOpts ? VOWEL_OR_Y_OR_N.test(nextOpts[0]) : true)
      tokens.push({
        kana: 'ん',
        options: nextStartsAmbiguous ? ['nn'] : ['n', 'nn'],
      })
      i += 1
      continue
    }

    if (KANA_TABLE[ch]) {
      tokens.push({ kana: ch, options: [...KANA_TABLE[ch]] })
      i += 1
      continue
    }

    // Fallback for ASCII / punctuation
    tokens.push({ kana: ch, options: [ch.toLowerCase()] })
    i += 1
  }

  return tokens
}

export function createRomajiProgress(
  kana: string | undefined,
  fallbackRomaji: string
): RomajiProgress {
  const tokens = kana
    ? tokenizeKanaToRomaji(kana)
    : fallbackRomaji
        .toLowerCase()
        .split('')
        .map((ch) => ({ kana: ch, options: [ch] }))
  return {
    tokens,
    tokenIndex: 0,
    buffer: '',
    typed: '',
  }
}

export function getRomajiFirstChars(progress: RomajiProgress): string[] {
  const token = progress.tokens[progress.tokenIndex]
  if (!token) return []
  const chars = new Set<string>()
  for (const opt of token.options) {
    if (
      opt.startsWith(progress.buffer) &&
      opt.length > progress.buffer.length
    ) {
      chars.add(opt[progress.buffer.length])
    }
  }
  return Array.from(chars)
}

export function matchRomajiChar(
  progress: RomajiProgress,
  rawChar: string
): { matched: boolean; completed: boolean; next: RomajiProgress } {
  const ch = rawChar.toLowerCase()
  const token = progress.tokens[progress.tokenIndex]
  if (!token) {
    return { matched: false, completed: true, next: progress }
  }

  const candidate = progress.buffer + ch
  const matchingOptions = token.options.filter((opt) =>
    opt.startsWith(candidate)
  )

  if (matchingOptions.length === 0) {
    return { matched: false, completed: false, next: progress }
  }

  // Exact match on the shortest valid option completes this token immediately
  // (e.g. 'n' completes ん before a consonant, 'shi' or 'si' completes し)
  if (matchingOptions.includes(candidate)) {
    const nextIndex = progress.tokenIndex + 1
    return {
      matched: true,
      completed: nextIndex >= progress.tokens.length,
      next: {
        tokens: progress.tokens,
        tokenIndex: nextIndex,
        buffer: '',
        typed: progress.typed + ch,
      },
    }
  }

  return {
    matched: true,
    completed: false,
    next: {
      tokens: progress.tokens,
      tokenIndex: progress.tokenIndex,
      buffer: candidate,
      typed: progress.typed + ch,
    },
  }
}

export function getRomajiDisplay(progress: RomajiProgress): {
  typed: string
  remaining: string
} {
  let remaining = ''
  for (let i = progress.tokenIndex; i < progress.tokens.length; i++) {
    const token = progress.tokens[i]
    if (i === progress.tokenIndex) {
      const preferred =
        token.options.find((opt) => opt.startsWith(progress.buffer)) ??
        token.options[0] ??
        ''
      remaining += preferred.slice(progress.buffer.length)
    } else {
      remaining += token.options[0] ?? ''
    }
  }
  return {
    typed: progress.typed,
    remaining,
  }
}
