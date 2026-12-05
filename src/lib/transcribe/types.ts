export type TranscriptLanguage = 'ja' | 'zh' | 'en' | 'mixed'

export interface TranscriptLine {
  language?: TranscriptLanguage
  speaker?: string
  japanese: string
  romaji: string
  english: string
}

export interface TranscribeResponse {
  lines: TranscriptLine[]
  usedFreeTier: boolean
  model: string
}

export interface VocabItem {
  term: string
  reading: string
  meaning: string
  level: string
  exampleSentence: string
  note: string
}

export interface ExtractVocabResponse {
  items: VocabItem[]
  usedFreeTier: boolean
  model: string
}

export interface PersistedTranscriptEntry {
  id: string
  timestamp: string
  durationSec: number
  lines: TranscriptLine[]
  usedFreeTier?: boolean
  hasAudio?: boolean
}

export interface TranscribeSessionRecord {
  id: string
  title: string
  entries: PersistedTranscriptEntry[]
  docId: string | null
  docUrl: string | null
  vocabItems: VocabItem[] | null
  createdAt: string
  updatedAt: string
}

export interface ExportGdocLine extends TranscriptLine {
  timestamp?: string
}

export interface ExportGdocRequest {
  sessionTitle: string
  createdAt: string
  lines: ExportGdocLine[]
  vocabItems?: VocabItem[]
  docId?: string | null
  folderName?: string
}

export interface ExportGdocResponse {
  ok: true
  docId: string
  docUrl: string
  docTitle?: string
  appended: boolean
}
