export const VAD_SAMPLE_RATE = 16_000
export const MAX_CLIP_DURATION_MS = 28_000

/**
 * Encodes 16 kHz mono Float32 PCM samples (-1..1) into a 16-bit PCM WAV buffer.
 */
export function encodeWavBuffer(
  samples: Float32Array,
  sampleRate = VAD_SAMPLE_RATE
): ArrayBuffer {
  const numChannels = 1
  const bitsPerSample = 16
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8
  const blockAlign = (numChannels * bitsPerSample) / 8
  const dataSize = samples.length * 2
  const buffer = new ArrayBuffer(44 + dataSize)
  const view = new DataView(buffer)

  writeAscii(view, 0, 'RIFF')
  view.setUint32(4, 36 + dataSize, true)
  writeAscii(view, 8, 'WAVE')
  writeAscii(view, 12, 'fmt ')
  view.setUint32(16, 16, true) // PCM subchunk size
  view.setUint16(20, 1, true) // PCM format
  view.setUint16(22, numChannels, true)
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, byteRate, true)
  view.setUint16(32, blockAlign, true)
  view.setUint16(34, bitsPerSample, true)
  writeAscii(view, 36, 'data')
  view.setUint32(40, dataSize, true)

  let offset = 44
  for (let i = 0; i < samples.length; i += 1) {
    const clamped = Math.max(-1, Math.min(1, samples[i]))
    const int16 = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff
    view.setInt16(offset, Math.round(int16), true)
    offset += 2
  }

  return buffer
}

export function encodeWavBlob(
  samples: Float32Array,
  sampleRate = VAD_SAMPLE_RATE
): Blob {
  return new Blob([encodeWavBuffer(samples, sampleRate)], { type: 'audio/wav' })
}

/**
 * Splits a long Float32Array utterance into chunks of at most `maxDurationMs`
 * so uploads stay well below Vercel's 4.5 MB request body limit.
 */
export function splitAudioForMaxDuration(
  samples: Float32Array,
  sampleRate = VAD_SAMPLE_RATE,
  maxDurationMs = MAX_CLIP_DURATION_MS
): Float32Array[] {
  if (samples.length === 0) return []
  const maxSamples = Math.max(
    1,
    Math.floor((sampleRate * maxDurationMs) / 1000)
  )
  if (samples.length <= maxSamples) return [samples]

  const chunks: Float32Array[] = []
  for (let start = 0; start < samples.length; start += maxSamples) {
    chunks.push(
      samples.subarray(start, Math.min(start + maxSamples, samples.length))
    )
  }
  return chunks
}

function writeAscii(view: DataView, offset: number, text: string) {
  for (let i = 0; i < text.length; i += 1) {
    view.setUint8(offset + i, text.charCodeAt(i))
  }
}
