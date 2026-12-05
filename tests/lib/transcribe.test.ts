import { ApiError } from '@google/genai'
import { sanitizeNextPath } from '../../src/lib/supabase/redirect'
import {
  clearAudioClips,
  deleteAudioClip,
  getAudioClip,
  saveAudioClip,
} from '../../src/lib/transcribe/audioStore'
import {
  buildGdocTitle,
  fallbackDescriptiveTitle,
  formatBracketDate,
} from '../../src/lib/transcribe/docTitle'
import { formatLinesForNotes } from '../../src/lib/transcribe/formatNotes'
import { toAnkiCsv } from '../../src/lib/transcribe/ankiCsv'
import {
  extractVocabWithFallback,
  parseVocabJson,
} from '../../src/lib/transcribe/extractVocab'
import {
  GdocExportError,
  exportToGoogleDoc,
} from '../../src/lib/transcribe/gdocExport'
import {
  TranscribeConfigError,
  buildTranscribePrompt,
  isQuotaOrBillingError,
  parseTranscribeJson,
  sanitizeRecentContext,
  transcribeAudioWithFallback,
} from '../../src/lib/transcribe/geminiTranscribe'
import {
  BILLING_COOLDOWN_MS,
  RATE_LIMIT_COOLDOWN_MS,
  cooldownDurationForStatus,
} from '../../src/lib/transcribe/quotaCooldown'
import {
  VAD_SAMPLE_RATE,
  encodeWavBuffer,
  splitAudioForMaxDuration,
} from '../../src/lib/transcribe/wav'

describe('sanitizeNextPath', () => {
  it('allows safe relative paths', () => {
    expect(sanitizeNextPath('/transcribe')).toBe('/transcribe')
    expect(sanitizeNextPath('/blog/editor?tab=1')).toBe('/blog/editor?tab=1')
  })

  it('rejects protocol-relative or external URLs', () => {
    expect(sanitizeNextPath('//evil.com')).toBe('/blog/editor')
    expect(sanitizeNextPath('https://evil.com')).toBe('/blog/editor')
    expect(sanitizeNextPath('/\\evil.com')).toBe('/blog/editor')
    expect(sanitizeNextPath('/ok\r\nLocation: //evil.com')).toBe('/blog/editor')
  })
})

describe('WAV encoder and clip splitting', () => {
  it('encodes 16-bit mono PCM WAV header and samples', () => {
    const samples = new Float32Array([0, 0.5, -0.5, 1, -1])
    const buf = encodeWavBuffer(samples, VAD_SAMPLE_RATE)
    const view = new DataView(buf)

    expect(buf.byteLength).toBe(44 + samples.length * 2)
    expect(
      String.fromCharCode(
        view.getUint8(0),
        view.getUint8(1),
        view.getUint8(2),
        view.getUint8(3)
      )
    ).toBe('RIFF')
    expect(
      String.fromCharCode(
        view.getUint8(8),
        view.getUint8(9),
        view.getUint8(10),
        view.getUint8(11)
      )
    ).toBe('WAVE')
    expect(view.getUint32(24, true)).toBe(16000)
    expect(view.getUint16(34, true)).toBe(16)
    expect(view.getInt16(44, true)).toBe(0)
    expect(view.getInt16(44 + 6, true)).toBe(32767)
    expect(view.getInt16(44 + 8, true)).toBe(-32768)
  })

  it('splits utterances longer than maxDurationMs', () => {
    const samples = new Float32Array(16_000 * 35) // 35s
    const chunks = splitAudioForMaxDuration(samples, 16_000, 20_000)
    expect(chunks).toHaveLength(2)
    expect(chunks[0].length).toBe(16_000 * 20)
    expect(chunks[1].length).toBe(16_000 * 15)
  })
})

describe('Gemini transcription and Paid-to-Free fallback', () => {
  it('uses paid key first and sets usedFreeTier: false', async () => {
    const generateFn = jest.fn().mockResolvedValue(
      JSON.stringify({
        lines: [
          {
            japanese: 'おはようございます',
            romaji: 'Ohayou gozaimasu',
            english: 'Good morning',
          },
        ],
      })
    )

    const result = await transcribeAudioWithFallback(
      {
        audioBase64: 'AAAA',
        mimeType: 'audio/wav',
        recentContext: ['こんにちは'],
        paidApiKey: 'paid-key',
        freeApiKey: 'free-key',
      },
      generateFn
    )

    expect(generateFn).toHaveBeenCalledTimes(1)
    expect(generateFn.mock.calls[0][0].apiKey).toBe('paid-key')
    expect(result.usedFreeTier).toBe(false)
    expect(result.lines).toHaveLength(1)
  })

  it.each([402, 429])(
    'falls back to free key when paid key fails with %i',
    async (status) => {
      const apiErr = new ApiError({ message: 'Quota exceeded', status })
      const generateFn = jest
        .fn()
        .mockRejectedValueOnce(apiErr)
        .mockResolvedValueOnce(
          JSON.stringify({
            lines: [
              {
                japanese: 'ありがとう',
                romaji: 'Arigatou',
                english: 'Thank you',
              },
            ],
          })
        )

      const result = await transcribeAudioWithFallback(
        {
          audioBase64: 'AAAA',
          mimeType: 'audio/wav',
          recentContext: [],
          paidApiKey: 'paid-key',
          freeApiKey: 'free-key',
        },
        generateFn
      )

      expect(generateFn).toHaveBeenCalledTimes(2)
      expect(generateFn.mock.calls[0][0].apiKey).toBe('paid-key')
      expect(generateFn.mock.calls[1][0].apiKey).toBe('free-key')
      expect(result.usedFreeTier).toBe(true)
      expect(result.lines[0].japanese).toBe('ありがとう')
    }
  )

  it('does not fall back on non-billing 400 errors', async () => {
    const badReq = new ApiError({ message: 'Bad audio', status: 400 })
    const generateFn = jest.fn().mockRejectedValueOnce(badReq)

    await expect(
      transcribeAudioWithFallback(
        {
          audioBase64: 'AAAA',
          mimeType: 'audio/wav',
          recentContext: [],
          paidApiKey: 'paid-key',
          freeApiKey: 'free-key',
        },
        generateFn
      )
    ).rejects.toThrow('Bad audio')

    expect(generateFn).toHaveBeenCalledTimes(1)
  })

  it('throws TranscribeConfigError when no keys are configured', async () => {
    await expect(
      transcribeAudioWithFallback({
        audioBase64: 'AAAA',
        mimeType: 'audio/wav',
        recentContext: [],
      })
    ).rejects.toBeInstanceOf(TranscribeConfigError)
  })

  it('handles empty noise responses cleanly', () => {
    expect(parseTranscribeJson('{"lines":[]}')).toEqual([])
    expect(
      isQuotaOrBillingError(
        new ApiError({ message: 'Billing disabled', status: 403 })
      )
    ).toBe(true)
    expect(
      sanitizeRecentContext(['  a  ', 'b', 'c', 'd', 'e', 'f'])
    ).toHaveLength(5)
  })

  it('skips paid key during active cooldown and marks cooldown on quota error', async () => {
    const cooldownStore = {
      isInCooldown: jest.fn().mockResolvedValue(true),
      markCooldown: jest.fn().mockResolvedValue(undefined),
    }
    const generateFn = jest
      .fn()
      .mockResolvedValue(JSON.stringify({ lines: [] }))

    const result = await transcribeAudioWithFallback(
      {
        audioBase64: 'AAAA',
        mimeType: 'audio/wav',
        recentContext: [],
        paidApiKey: 'paid-key',
        freeApiKey: 'free-key',
      },
      generateFn,
      cooldownStore
    )

    expect(generateFn).toHaveBeenCalledTimes(1)
    expect(generateFn.mock.calls[0][0].apiKey).toBe('free-key')
    expect(result.usedFreeTier).toBe(true)

    const activeStore = {
      isInCooldown: jest.fn().mockResolvedValue(false),
      markCooldown: jest.fn().mockResolvedValue(undefined),
    }
    const failThenSucceed = jest
      .fn()
      .mockRejectedValueOnce(new ApiError({ message: 'Cap', status: 402 }))
      .mockResolvedValueOnce(JSON.stringify({ lines: [] }))

    await transcribeAudioWithFallback(
      {
        audioBase64: 'AAAA',
        mimeType: 'audio/wav',
        recentContext: [],
        paidApiKey: 'paid-key',
        freeApiKey: 'free-key',
      },
      failThenSucceed,
      activeStore
    )

    expect(activeStore.markCooldown).toHaveBeenCalledWith(402)
    expect(cooldownDurationForStatus(402)).toBe(BILLING_COOLDOWN_MS)
    expect(cooldownDurationForStatus(429)).toBe(RATE_LIMIT_COOLDOWN_MS)
  })

  it('parses Mandarin Chinese (Hanyu Pinyin) and English-only lines', () => {
    const prompt = buildTranscribePrompt(['こんにちは'])
    expect(prompt).toContain('Hanyu Pinyin')
    expect(prompt).toContain('do NOT translate English')

    const parsed = parseTranscribeJson(
      JSON.stringify({
        lines: [
          {
            language: 'zh',
            japanese: '你好吗？',
            romaji: 'Nǐ hǎo ma?',
            english: 'How are you?',
          },
          {
            language: 'en',
            japanese: '',
            romaji: '',
            english: 'Let us meet at three.',
          },
        ],
      })
    )

    expect(parsed).toEqual([
      {
        language: 'zh',
        japanese: '你好吗？',
        romaji: 'Nǐ hǎo ma?',
        english: 'How are you?',
      },
      {
        language: 'en',
        japanese: '',
        romaji: '',
        english: 'Let us meet at three.',
      },
    ])
  })
})

describe('exportToGoogleDoc', () => {
  it('sends secret in JSON body and returns doc metadata', async () => {
    const mockFetch = jest.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          ok: true,
          docId: 'doc-123',
          docUrl: 'https://docs.google.com/document/d/doc-123/edit',
          appended: false,
        }),
        {
          status: 200,
          headers: { 'content-type': 'application/json' },
        }
      )
    )

    const result = await exportToGoogleDoc(
      {
        sessionTitle: 'Practice',
        createdAt: '2026-12-02T10:00:00.000Z',
        lines: [{ japanese: '猫', romaji: 'Neko', english: 'Cat' }],
      },
      {
        webhookUrl: 'https://script.google.com/macros/s/abc/exec',
        secret: 'my-secret',
      },
      mockFetch
    )

    expect(result.docId).toBe('doc-123')
    const [, init] = mockFetch.mock.calls[0]
    const parsedBody = JSON.parse(init.body as string) as {
      secret?: string
      folderName?: string
    }
    expect(parsedBody.secret).toBe('my-secret')
    expect(parsedBody.folderName).toBe('Transcriptions')
  })

  it('rejects HTML login pages returned with 200 OK', async () => {
    const mockFetch = jest.fn().mockResolvedValue(
      new Response('<html><body>Sign in</body></html>', {
        status: 200,
        headers: { 'content-type': 'text/html' },
      })
    )

    await expect(
      exportToGoogleDoc(
        {
          sessionTitle: 'Practice',
          createdAt: '2026-12-02T10:00:00.000Z',
          lines: [{ japanese: '猫', romaji: 'Neko', english: 'Cat' }],
        },
        { webhookUrl: 'https://script.google.com/macros/s/abc/exec' },
        mockFetch as unknown as typeof fetch
      )
    ).rejects.toBeInstanceOf(GdocExportError)
  })
})

describe('formatLinesForNotes', () => {
  it('formats Japanese, Romaji, and English blocks cleanly', () => {
    const text = formatLinesForNotes('Session 1', [
      {
        japanese: '今日はいい天気ですね。',
        romaji: 'Kyou wa ii tenki desu ne.',
        english: 'Nice weather today, isn’t it?',
      },
    ])
    expect(text).toContain('Session 1')
    expect(text).toContain('今日はいい天気ですね。')
    expect(text).toContain('Kyou wa ii tenki desu ne.')
    expect(text).toContain('Nice weather today, isn’t it?')
  })
})

describe('Google Doc title formatting and generation', () => {
  it('formats date as [YYYY^DD^MM] in Asia/Tokyo', () => {
    expect(formatBracketDate('2026-12-03T01:00:00.000Z', 'Asia/Tokyo')).toBe(
      '[2026^03^12]'
    )
  })

  it('builds [YYYY^DD^MM] title using Gemini summary when available', async () => {
    const generateFn = jest
      .fn()
      .mockResolvedValue('"[2026^03^12] Ordering Coffee and Pastries."')

    const title = await buildGdocTitle(
      '2026-12-03T01:00:00.000Z',
      [
        {
          japanese: 'コーヒーをください。',
          romaji: 'Koohii o kudasai.',
          english: 'Coffee please.',
        },
      ],
      { paidApiKey: 'paid-key', timeZone: 'Asia/Tokyo' },
      generateFn
    )

    expect(title).toBe('[2026^03^12] Ordering Coffee and Pastries')
  })

  it('falls back to first line snippet if Gemini title generation fails', async () => {
    const generateFn = jest.fn().mockRejectedValue(new Error('Network error'))

    const title = await buildGdocTitle(
      '2026-12-03T01:00:00.000Z',
      [
        {
          japanese: '駅はどこですか。',
          romaji: 'Eki wa doko desu ka.',
          english: 'Where is the train station?',
        },
      ],
      { paidApiKey: 'paid-key', timeZone: 'Asia/Tokyo' },
      generateFn
    )

    expect(title).toBe('[2026^03^12] Where is the train station')
    expect(
      fallbackDescriptiveTitle([
        { japanese: '', romaji: '', english: 'Hello world.' },
      ])
    ).toBe('Hello world')
  })
})

describe('audioStore fail-open behavior', () => {
  it('handles missing indexedDB gracefully without throwing', async () => {
    const saved = await saveAudioClip(
      'clip-1',
      new Blob([new Uint8Array(10)], { type: 'audio/wav' })
    )
    expect(saved).toBe(false)
    expect(await getAudioClip('clip-1')).toBeNull()
    await expect(deleteAudioClip('clip-1')).resolves.toBeUndefined()
    await expect(clearAudioClips()).resolves.toBeUndefined()
  })
})

describe('Vocabulary extraction, Anki CSV, and speaker notes formatting', () => {
  it('formats speaker tags and vocab items in formatLinesForNotes', () => {
    const text = formatLinesForNotes(
      'Tutoring',
      [
        {
          speaker: 'Partner',
          japanese: '最近どうですか。',
          romaji: 'Saikin dou desu ka.',
          english: 'How have you been lately?',
        },
      ],
      [
        {
          term: '最近',
          reading: 'さいきん (saikin)',
          meaning: 'recently, lately',
          level: 'JLPT N4',
          exampleSentence: '最近どうですか。',
          note: 'Common conversation starter.',
        },
      ]
    )

    expect(text).toContain('[Partner] 最近どうですか。')
    expect(text).toContain('Vocabulary & Grammar')
    expect(text).toContain(
      '• 最近 (さいきん (saikin)) [JLPT N4] — recently, lately'
    )
  })

  it('escapes quotes, commas, and newlines in toAnkiCsv with UTF-8 BOM', () => {
    const csv = toAnkiCsv([
      {
        term: '「なるほど」',
        reading: 'naruhodo',
        meaning: 'I see, "makes sense"',
        level: 'JLPT N3',
        exampleSentence: 'なるほど、分かりました。',
        note: 'Polite acknowledgement, often used with peers.',
      },
    ])

    expect(csv.startsWith('\uFEFFFront,Back\r\n')).toBe(true)
    expect(csv).toContain('「なるほど」 (naruhodo)')
    expect(csv).toContain('""makes sense""')
  })

  it('parses valid vocab JSON and falls back to free key on 429', async () => {
    const generateFn = jest
      .fn()
      .mockRejectedValueOnce(
        new ApiError({ message: 'Rate limit', status: 429 })
      )
      .mockResolvedValueOnce(
        JSON.stringify({
          items: [
            {
              term: 'せっかく',
              reading: 'sekkaku',
              meaning: 'with much trouble / specially',
              level: 'JLPT N3',
              exampleSentence: 'せっかく来たのに。',
              note: 'Expresses appreciation or regret.',
            },
          ],
        })
      )

    const result = await extractVocabWithFallback(
      {
        lines: [
          {
            japanese: 'せっかく来たのに。',
            romaji: 'Sekkaku kita noni.',
            english: 'Even though I came all this way.',
          },
        ],
        paidApiKey: 'paid-key',
        freeApiKey: 'free-key',
      },
      generateFn
    )

    expect(result.usedFreeTier).toBe(true)
    expect(result.items).toHaveLength(1)
    expect(result.items[0].term).toBe('せっかく')
    expect(parseVocabJson('{"items":[{"term":"","meaning":"x"}]}')).toEqual([])
  })
})
