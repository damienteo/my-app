import { ApiError } from '@google/genai'
import {
  isRawPcmMimeType,
  parsePcmSampleRate,
  parseTranslatedLinesJson,
  synthesizeJapaneseSpeechWithFallback,
  translateTextbookPageWithFallback,
  wrapPcmAsWav,
} from '../../src/lib/textbook/geminiTextbook'
import {
  runConcurrentQueue,
  sortFilesByName,
} from '../../src/lib/textbook/imageQueue'
import {
  buildTtsCacheKey,
  getCachedTtsBlob,
  normalizeJapaneseForTts,
  saveCachedTtsBlob,
} from '../../src/lib/textbook/ttsCache'

describe('Textbook Gemini translation & PCM-to-WAV TTS', () => {
  it('parses structured translated lines and drops blank jp entries', () => {
    const parsed = parseTranslatedLinesJson(
      JSON.stringify({
        lines: [
          {
            jp: '今日はいい天気ですね。',
            romaji: 'Kyō wa ii tenki desu ne.',
            en: 'The weather is nice today, isn’t it?',
            notes: 'は is read as "wa" as the topic particle.',
          },
          { jp: '   ', romaji: '', en: 'noise', notes: '' },
        ],
      })
    )

    expect(parsed).toEqual([
      {
        jp: '今日はいい天気ですね。',
        romaji: 'Kyō wa ii tenki desu ne.',
        en: 'The weather is nice today, isn’t it?',
        notes: 'は is read as "wa" as the topic particle.',
      },
    ])
  })

  it('falls back from paid key to free key on 429 during page translation', async () => {
    const generateFn = jest
      .fn()
      .mockRejectedValueOnce(
        new ApiError({ message: 'Rate limit', status: 429 })
      )
      .mockResolvedValueOnce(
        JSON.stringify({
          lines: [
            {
              jp: '第一章',
              romaji: 'Dai isshō',
              en: 'Chapter 1',
              notes: '',
            },
          ],
        })
      )

    const result = await translateTextbookPageWithFallback(
      {
        imageBase64: 'AAAA',
        mimeType: 'image/jpeg',
        paidApiKey: 'paid-key',
        freeApiKey: 'free-key',
      },
      generateFn
    )

    expect(result.usedFreeTier).toBe(true)
    expect(result.lines).toHaveLength(1)
    expect(result.lines[0].jp).toBe('第一章')
  })

  it('wraps raw 24 kHz PCM bytes into a valid 44-byte RIFF/WAVE buffer', () => {
    expect(isRawPcmMimeType('audio/L16;codec=pcm;rate=24000')).toBe(true)
    expect(isRawPcmMimeType('audio/mpeg')).toBe(false)
    expect(parsePcmSampleRate('audio/L16;codec=pcm;rate=24000')).toBe(24_000)

    const pcm = new Uint8Array([1, 2, 3, 4, 5, 6])
    const wav = wrapPcmAsWav(pcm, 24_000, 1, 16)
    const view = new DataView(wav.buffer, wav.byteOffset, wav.byteLength)

    expect(wav.byteLength).toBe(44 + pcm.byteLength)
    expect(String.fromCharCode(wav[0], wav[1], wav[2], wav[3])).toBe('RIFF')
    expect(String.fromCharCode(wav[8], wav[9], wav[10], wav[11])).toBe('WAVE')
    expect(view.getUint16(20, true)).toBe(1) // PCM
    expect(view.getUint16(22, true)).toBe(1) // mono
    expect(view.getUint32(24, true)).toBe(24_000) // sample rate
    expect(view.getUint32(40, true)).toBe(pcm.byteLength)
    expect(Array.from(wav.slice(44))).toEqual([1, 2, 3, 4, 5, 6])
  })

  it('converts Gemini PCM TTS response to audio/wav and falls back on 429', async () => {
    const pcmBase64 = Buffer.from(new Uint8Array([10, 20, 30, 40])).toString(
      'base64'
    )
    const generateFn = jest
      .fn()
      .mockRejectedValueOnce(new ApiError({ message: 'Quota', status: 429 }))
      .mockResolvedValueOnce({
        audioBase64: pcmBase64,
        mimeType: 'audio/L16;codec=pcm;rate=24000',
      })

    const res = await synthesizeJapaneseSpeechWithFallback(
      {
        text: 'おはようございます。',
        paidApiKey: 'paid-key',
        freeApiKey: 'free-key',
      },
      generateFn
    )

    expect(res.usedFreeTier).toBe(true)
    expect(res.contentType).toBe('audio/wav')
    expect(res.audioBytes.byteLength).toBe(48)
    expect(String.fromCharCode(...res.audioBytes.slice(0, 4))).toBe('RIFF')
  })
})

describe('Textbook concurrency queue, filename sorting & TTS cache keys', () => {
  it('sorts files naturally so page2 precedes page10', () => {
    const files = [
      new File(['a'], 'page10.jpg', { type: 'image/jpeg' }),
      new File(['a'], 'page2.jpg', { type: 'image/jpeg' }),
      new File(['a'], 'page1.jpg', { type: 'image/jpeg' }),
    ]
    expect(sortFilesByName(files).map((f) => f.name)).toEqual([
      'page1.jpg',
      'page2.jpg',
      'page10.jpg',
    ])
  })

  it('enforces bounded concurrency without exceeding the worker cap', async () => {
    let active = 0
    let maxObserved = 0
    const completed: number[] = []

    await runConcurrentQueue([1, 2, 3, 4, 5, 6, 7], 3, async (item) => {
      active += 1
      maxObserved = Math.max(maxObserved, active)
      await new Promise((r) => setTimeout(r, 10))
      completed.push(item)
      active -= 1
    })

    expect(maxObserved).toBeLessThanOrEqual(3)
    expect(completed.sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7])
  })

  it('builds stable TTS cache keys for normalized text + voice and fails open without IndexedDB', async () => {
    expect(normalizeJapaneseForTts('  こんにちは   世界  ')).toBe(
      'こんにちは 世界'
    )
    const k1 = await buildTtsCacheKey('おはようございます。', 'Kore')
    const k2 = await buildTtsCacheKey('  おはようございます。 ', 'kore')
    const k3 = await buildTtsCacheKey('おはようございます。', 'Puck')

    expect(k1).toBe(k2)
    expect(k1).not.toBe(k3)

    // In Jest (no IndexedDB), cache helpers must fail open without throwing.
    await expect(getCachedTtsBlob(k1)).resolves.toBeNull()
    await expect(
      saveCachedTtsBlob(k1, new Blob(['x'], { type: 'audio/wav' }))
    ).resolves.toBe(false)
  })
})
