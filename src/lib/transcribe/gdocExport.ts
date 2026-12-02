import { DEFAULT_GDOC_FOLDER } from './docTitle'
import type { ExportGdocRequest, ExportGdocResponse } from './types'

export const GDOC_TIMEOUT_MS = 20_000

export class GdocExportError extends Error {
  status: number

  constructor(message: string, status = 502) {
    super(message)
    this.name = 'GdocExportError'
    this.status = status
  }
}

export interface GdocExportConfig {
  webhookUrl: string
  secret?: string
}

export async function exportToGoogleDoc(
  payload: ExportGdocRequest,
  config: GdocExportConfig,
  fetchImpl: typeof fetch = fetch
): Promise<ExportGdocResponse> {
  const body: Record<string, unknown> = {
    sessionTitle: payload.sessionTitle,
    createdAt: payload.createdAt,
    folderName: payload.folderName || DEFAULT_GDOC_FOLDER,
    lines: payload.lines,
    ...(payload.docId ? { docId: payload.docId } : {}),
    ...(config.secret ? { secret: config.secret } : {}),
  }

  const response = await fetchImpl(config.webhookUrl, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
    },
    body: JSON.stringify(body),
    redirect: 'follow',
    signal: AbortSignal.timeout(GDOC_TIMEOUT_MS),
  })

  const contentType = response.headers.get('content-type') ?? ''
  const rawText = await response.text()

  if (!response.ok) {
    throw new GdocExportError(
      `Google Apps Script webhook failed with status ${response.status}`,
      502
    )
  }

  if (
    !contentType.includes('application/json') &&
    rawText.trim().startsWith('<')
  ) {
    throw new GdocExportError(
      'Google Apps Script returned HTML instead of JSON. Check that the web app is deployed as "Execute as: Me" and "Who has access: Anyone".',
      502
    )
  }

  let parsed: {
    ok?: boolean
    docId?: string
    docUrl?: string
    appended?: boolean
    error?: string
  }

  try {
    parsed = JSON.parse(rawText) as typeof parsed
  } catch {
    throw new GdocExportError(
      'Invalid JSON response from Google Apps Script webhook',
      502
    )
  }

  if (!parsed.ok || !parsed.docId || !parsed.docUrl) {
    throw new GdocExportError(
      parsed.error || 'Google Apps Script webhook reported an error',
      502
    )
  }

  return {
    ok: true,
    docId: parsed.docId,
    docUrl: parsed.docUrl,
    docTitle: payload.sessionTitle,
    appended: Boolean(parsed.appended),
  }
}
