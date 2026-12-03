export type TranscriptLanguage = 'ja' | 'zh' | 'en' | 'mixed'

export interface TranscriptLine {
  language?: TranscriptLanguage
  japanese: string
  romaji: string
  english: string
}

export interface TranscribeResponse {
  lines: TranscriptLine[]
  usedFreeTier: boolean
  model: string
}

export interface ExportGdocLine extends TranscriptLine {
  timestamp?: string
}

export interface ExportGdocRequest {
  sessionTitle: string
  createdAt: string
  lines: ExportGdocLine[]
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
