import { VAD_SAMPLE_RATE, encodeWavBlob } from './wav'

const OPUS_BITRATE = 24_000
const AAC_BITRATE = 32_000
const OPUS_GRANULE_RATE = 48_000
const OPUS_PRE_SKIP = 312
const MAX_OGG_SEGMENTS_PER_PAGE = 255
const MAX_PACKETS_PER_OGG_PAGE = 50

const OGG_CRC_TABLE = (() => {
  const table = new Uint32Array(256)
  for (let i = 0; i < 256; i += 1) {
    let r = i << 24
    for (let j = 0; j < 8; j += 1) {
      r =
        (r & 0x80000000) !== 0 ? ((r << 1) ^ 0x04c11db7) >>> 0 : (r << 1) >>> 0
    }
    table[i] = r >>> 0
  }
  return table
})()

/**
 * Standard non-reflected Ogg CRC-32 (RFC 3533, polynomial 0x04C11DB7).
 */
export function oggCrc32(bytes: Uint8Array): number {
  let crc = 0
  for (let i = 0; i < bytes.length; i += 1) {
    crc =
      (((crc << 8) >>> 0) ^ OGG_CRC_TABLE[((crc >>> 24) ^ bytes[i]) & 0xff]) >>>
      0
  }
  return crc >>> 0
}

function buildOggPage(options: {
  headerType: number
  granulePosition: number
  serialNumber: number
  pageSequence: number
  packets: Uint8Array[]
}): Uint8Array {
  const { headerType, granulePosition, serialNumber, pageSequence, packets } =
    options

  const lacingValues: number[] = []
  let bodyLength = 0
  for (const packet of packets) {
    bodyLength += packet.byteLength
    let remaining = packet.byteLength
    while (remaining >= 255) {
      lacingValues.push(255)
      remaining -= 255
    }
    lacingValues.push(remaining)
  }

  const headerLength = 27 + lacingValues.length
  const page = new Uint8Array(headerLength + bodyLength)
  const view = new DataView(page.buffer)

  // Capture pattern "OggS"
  page[0] = 0x4f
  page[1] = 0x67
  page[2] = 0x67
  page[3] = 0x53
  page[4] = 0 // stream_structure_version
  page[5] = headerType

  // 64-bit little-endian granule position
  view.setUint32(6, granulePosition >>> 0, true)
  view.setUint32(10, Math.floor(granulePosition / 0x100000000) >>> 0, true)
  view.setUint32(14, serialNumber >>> 0, true)
  view.setUint32(18, pageSequence >>> 0, true)
  view.setUint32(22, 0, true) // CRC placeholder
  page[26] = lacingValues.length

  for (let i = 0; i < lacingValues.length; i += 1) {
    page[27 + i] = lacingValues[i]
  }

  let offset = headerLength
  for (const packet of packets) {
    page.set(packet, offset)
    offset += packet.byteLength
  }

  const crc = oggCrc32(page)
  view.setUint32(22, crc, true)
  return page
}

function buildOpusHeadPacket(
  inputSampleRate: number,
  channels = 1
): Uint8Array {
  const buf = new Uint8Array(19)
  const view = new DataView(buf.buffer)
  const magic = 'OpusHead'
  for (let i = 0; i < magic.length; i += 1) {
    buf[i] = magic.charCodeAt(i)
  }
  buf[8] = 1 // version
  buf[9] = channels
  view.setUint16(10, OPUS_PRE_SKIP, true)
  view.setUint32(12, inputSampleRate >>> 0, true)
  view.setInt16(16, 0, true) // output gain
  buf[18] = 0 // channel mapping family
  return buf
}

function buildOpusTagsPacket(vendor = 'my-app'): Uint8Array {
  const vendorBytes = new TextEncoder().encode(vendor)
  const buf = new Uint8Array(8 + 4 + vendorBytes.byteLength + 4)
  const view = new DataView(buf.buffer)
  const magic = 'OpusTags'
  for (let i = 0; i < magic.length; i += 1) {
    buf[i] = magic.charCodeAt(i)
  }
  view.setUint32(8, vendorBytes.byteLength, true)
  buf.set(vendorBytes, 12)
  view.setUint32(12 + vendorBytes.byteLength, 0, true) // 0 comments
  return buf
}

export interface OpusPacketInput {
  data: Uint8Array
  durationUs?: number | null
}

/**
 * Wraps raw Opus packets in a valid RFC 7845 Ogg Opus container (`audio/ogg`).
 */
export function muxOggOpus(
  packets: OpusPacketInput[],
  inputSampleRate = VAD_SAMPLE_RATE,
  serialNumber = 0x5452414e
): Uint8Array {
  const pages: Uint8Array[] = []
  let pageSequence = 0

  // Page 0: BOS + OpusHead
  pages.push(
    buildOggPage({
      headerType: 0x02,
      granulePosition: 0,
      serialNumber,
      pageSequence: pageSequence++,
      packets: [buildOpusHeadPacket(inputSampleRate, 1)],
    })
  )

  // Page 1: OpusTags
  pages.push(
    buildOggPage({
      headerType: 0x00,
      granulePosition: 0,
      serialNumber,
      pageSequence: pageSequence++,
      packets: [buildOpusTagsPacket()],
    })
  )

  // Audio pages
  let batch: Uint8Array[] = []
  let batchSegments = 0
  let granulePos = OPUS_PRE_SKIP

  for (let i = 0; i < packets.length; i += 1) {
    const packet = packets[i]
    const segmentsNeeded = Math.floor(packet.data.byteLength / 255) + 1
    const durationUs =
      packet.durationUs && packet.durationUs > 0 ? packet.durationUs : 20_000
    const frameGranules = Math.max(
      1,
      Math.round((durationUs * OPUS_GRANULE_RATE) / 1_000_000)
    )

    if (
      batch.length > 0 &&
      (batch.length >= MAX_PACKETS_PER_OGG_PAGE ||
        batchSegments + segmentsNeeded > MAX_OGG_SEGMENTS_PER_PAGE)
    ) {
      pages.push(
        buildOggPage({
          headerType: 0x00,
          granulePosition: granulePos,
          serialNumber,
          pageSequence: pageSequence++,
          packets: batch,
        })
      )
      batch = []
      batchSegments = 0
    }

    batch.push(packet.data)
    batchSegments += segmentsNeeded
    granulePos += frameGranules
  }

  if (batch.length > 0) {
    pages.push(
      buildOggPage({
        headerType: 0x04, // EOS
        granulePosition: granulePos,
        serialNumber,
        pageSequence: pageSequence++,
        packets: batch,
      })
    )
  }

  const totalLength = pages.reduce((sum, page) => sum + page.byteLength, 0)
  const out = new Uint8Array(totalLength)
  let offset = 0
  for (const page of pages) {
    out.set(page, offset)
    offset += page.byteLength
  }
  return out
}

/**
 * Returns a file extension matching the uploaded audio MIME type.
 */
export function audioExtensionForMime(mimeType: string): string {
  const base = mimeType.split(';')[0].trim().toLowerCase()
  switch (base) {
    case 'audio/ogg':
      return 'ogg'
    case 'audio/aac':
      return 'aac'
    case 'audio/mp4':
      return 'm4a'
    case 'audio/mpeg':
    case 'audio/mp3':
      return 'mp3'
    case 'audio/webm':
      return 'webm'
    default:
      return 'wav'
  }
}

function browserCanPlayMime(mimeType: string): boolean {
  if (typeof document === 'undefined') return true
  try {
    const audio = document.createElement('audio')
    return audio.canPlayType(mimeType) !== ''
  } catch {
    return false
  }
}

async function encodeWithWebCodecs(
  samples: Float32Array,
  sampleRate: number,
  config: AudioEncoderConfig
): Promise<OpusPacketInput[] | null> {
  if (typeof AudioEncoder === 'undefined' || typeof AudioData === 'undefined') {
    return null
  }

  const support = await AudioEncoder.isConfigSupported(config).catch(() => null)
  if (!support?.supported) return null

  const packets: OpusPacketInput[] = []
  let encodeError: Error | null = null

  const encoder = new AudioEncoder({
    output: (chunk) => {
      const data = new Uint8Array(chunk.byteLength)
      chunk.copyTo(data)
      packets.push({ data, durationUs: chunk.duration })
    },
    error: (err) => {
      encodeError = err instanceof Error ? err : new Error(String(err))
    },
  })

  // Copy into a tightly-packed Float32Array so byteOffset is always 0.
  const tightSamples = new Float32Array(samples)
  const audioData = new AudioData({
    format: 'f32',
    sampleRate,
    numberOfFrames: tightSamples.length,
    numberOfChannels: 1,
    timestamp: 0,
    data: tightSamples,
  })

  try {
    encoder.configure(config)
    encoder.encode(audioData)
    await encoder.flush()
  } finally {
    audioData.close()
    if (encoder.state !== 'closed') {
      encoder.close()
    }
  }

  if (encodeError || packets.length === 0) return null
  return packets
}

/**
 * Encodes 16 kHz mono PCM samples into a compact speech audio Blob for fast,
 * low-bandwidth uploads to `/api/transcribe` (typically 8–10x smaller than WAV).
 *
 * Strategy:
 * 1. WebCodecs Opus -> Ogg Opus (`audio/ogg`, 24 kbps) on browsers that play Ogg Opus.
 * 2. WebCodecs AAC-LC ADTS (`audio/aac`, 32 kbps) on Safari/WebKit where Ogg playback isn't supported.
 * 3. Automatic fallback to 16-bit PCM WAV (`audio/wav`) if WebCodecs is unavailable or fails.
 */
export async function encodeSpeechAudioBlob(
  samples: Float32Array,
  sampleRate = VAD_SAMPLE_RATE
): Promise<Blob> {
  const wavFallback = () => encodeWavBlob(samples, sampleRate)
  if (samples.length === 0) return wavFallback()

  const wavSize = 44 + samples.length * 2

  try {
    // 1. Prefer Ogg Opus when browser supports Ogg Opus playback (Chrome, Edge, Firefox, modern Safari).
    if (browserCanPlayMime('audio/ogg; codecs=opus')) {
      const opusPackets = await encodeWithWebCodecs(samples, sampleRate, {
        codec: 'opus',
        sampleRate,
        numberOfChannels: 1,
        bitrate: OPUS_BITRATE,
      })
      if (opusPackets && opusPackets.length > 0) {
        const oggBytes = muxOggOpus(opusPackets, sampleRate)
        if (oggBytes.byteLength > 0 && oggBytes.byteLength < wavSize) {
          return new Blob([oggBytes.buffer as ArrayBuffer], {
            type: 'audio/ogg',
          })
        }
      }
    }

    // 2. Fallback to AAC ADTS (natively supported by Safari & Gemini).
    const aacPackets = await encodeWithWebCodecs(samples, sampleRate, {
      codec: 'mp4a.40.2',
      sampleRate,
      numberOfChannels: 1,
      bitrate: AAC_BITRATE,
      aac: { format: 'adts' },
    })
    if (aacPackets && aacPackets.length > 0) {
      const totalBytes = aacPackets.reduce(
        (sum, p) => sum + p.data.byteLength,
        0
      )
      if (totalBytes > 0 && totalBytes < wavSize) {
        const aacBytes = new Uint8Array(totalBytes)
        let offset = 0
        for (const p of aacPackets) {
          aacBytes.set(p.data, offset)
          offset += p.data.byteLength
        }
        return new Blob([aacBytes.buffer], {
          type: 'audio/aac',
        })
      }
    }
  } catch {
    // Fall through to WAV
  }

  return wavFallback()
}
