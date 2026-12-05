'use client'

import { VAD_SAMPLE_RATE, splitAudioForMaxDuration } from './wav'

export interface ChunkedAudioSegment {
  samples: Float32Array
  durationSec: number
}

function mixToMono(buffer: AudioBuffer): Float32Array {
  const { numberOfChannels, length } = buffer
  if (numberOfChannels === 1) {
    return buffer.getChannelData(0).slice()
  }

  const mono = new Float32Array(length)
  for (let ch = 0; ch < numberOfChannels; ch += 1) {
    const channelData = buffer.getChannelData(ch)
    for (let i = 0; i < length; i += 1) {
      mono[i] += channelData[i] / numberOfChannels
    }
  }
  return mono
}

async function resampleTo16kMono(
  mono: Float32Array,
  sourceRate: number
): Promise<Float32Array> {
  if (sourceRate === VAD_SAMPLE_RATE || mono.length === 0) {
    return mono
  }

  const targetLength = Math.max(
    1,
    Math.ceil((mono.length * VAD_SAMPLE_RATE) / sourceRate)
  )
  const offline = new OfflineAudioContext(1, targetLength, VAD_SAMPLE_RATE)
  const buffer = offline.createBuffer(1, mono.length, sourceRate)
  buffer.copyToChannel(new Float32Array(mono), 0)
  const source = offline.createBufferSource()
  source.buffer = buffer
  source.connect(offline.destination)
  source.start(0)
  const rendered = await offline.startRendering()
  return rendered.getChannelData(0).slice()
}

/**
 * Decodes an uploaded audio file (m4a, mp3, wav, etc.) in the browser and
 * splits it into <=28s 16kHz speech chunks using Silero `NonRealTimeVAD`.
 */
export async function chunkAudioFile(
  file: File,
  signal?: AbortSignal
): Promise<ChunkedAudioSegment[]> {
  const arrayBuffer = await file.arrayBuffer()
  if (signal?.aborted) return []

  const AudioCtx =
    window.AudioContext ||
    (
      window as Window & {
        webkitAudioContext?: typeof AudioContext
      }
    ).webkitAudioContext

  const audioContext = new AudioCtx()
  let audioBuffer: AudioBuffer
  try {
    audioBuffer = await audioContext.decodeAudioData(arrayBuffer)
  } finally {
    if (audioContext.state !== 'closed') {
      await audioContext.close().catch(() => {})
    }
  }

  if (signal?.aborted || audioBuffer.length === 0) return []

  const mono = mixToMono(audioBuffer)
  const { NonRealTimeVAD } = await import('@ricky0123/vad-web')
  const vad = await NonRealTimeVAD.new({
    modelURL: '/vad/silero_vad_legacy.onnx',
    modelFetcher: async (path: string) => {
      const res = await fetch(path)
      if (!res.ok) {
        throw new Error(`Failed to fetch VAD model (${res.status})`)
      }
      return res.arrayBuffer()
    },
    ortConfig: (ort) => {
      ort.env.wasm.wasmPaths = '/vad/'
      ort.env.wasm.numThreads = 1
    },
    minSpeechMs: 350,
    redemptionMs: 750,
    preSpeechPadMs: 300,
    positiveSpeechThreshold: 0.6,
    negativeSpeechThreshold: 0.4,
  })

  const segments: ChunkedAudioSegment[] = []
  for await (const speech of vad.run(mono, audioBuffer.sampleRate)) {
    if (signal?.aborted) return []
    const chunks = splitAudioForMaxDuration(speech.audio, VAD_SAMPLE_RATE)
    for (const chunk of chunks) {
      segments.push({
        samples: chunk,
        durationSec: Math.max(0.1, chunk.length / VAD_SAMPLE_RATE),
      })
    }
  }

  if (segments.length > 0) {
    return segments
  }

  // Fallback for quiet/short clips where VAD did not trigger
  const resampled = await resampleTo16kMono(mono, audioBuffer.sampleRate)
  if (signal?.aborted) return []
  return splitAudioForMaxDuration(resampled, VAD_SAMPLE_RATE).map((chunk) => ({
    samples: chunk,
    durationSec: Math.max(0.1, chunk.length / VAD_SAMPLE_RATE),
  }))
}
