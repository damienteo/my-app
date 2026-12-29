export const DEFAULT_TTS_VOICE = 'Kore'

export type JpPageStatus = 'pending' | 'processing' | 'completed' | 'error'

export interface JpTranslatedLine {
  jp: string
  romaji: string
  en: string
  notes: string
}

export interface JpProject {
  id: string
  title: string
  description: string | null
  createdAt: string
  updatedAt: string
  chapterCount?: number
}

export interface JpChapter {
  id: string
  projectId: string
  title: string
  orderIndex: number
  createdAt: string
  pageCount?: number
}

export interface JpPage {
  id: string
  chapterId: string
  pageNumber: number
  status: JpPageStatus
  errorMessage: string | null
  lines: JpTranslatedLine[]
  createdAt: string
}

export interface TranslatePageResponse {
  lines: JpTranslatedLine[]
  page?: JpPage
  usedFreeTier: boolean
  model: string
}
