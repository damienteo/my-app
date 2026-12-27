function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

/**
 * Converts plain text inside a table cell to safe HTML, preserving inline
 * markdown links `[label](https://...)` and bare `http(s)://` URLs.
 */
function formatCellHtml(raw: string): string {
  const trimmed = raw.trim()
  if (!trimmed) return ''

  // First handle markdown links [label](https://...)
  const mdLinkRegex = /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g
  let out = ''
  let lastIndex = 0
  let match: RegExpExecArray | null

  while ((match = mdLinkRegex.exec(trimmed)) !== null) {
    out += autoLinkPlainText(trimmed.slice(lastIndex, match.index))
    const label = escapeHtml(match[1])
    const href = escapeHtml(match[2])
    out += `<a href="${href}" target="_blank" rel="noopener noreferrer">${label}</a>`
    lastIndex = match.index + match[0].length
  }
  out += autoLinkPlainText(trimmed.slice(lastIndex))
  return out
}

function autoLinkPlainText(segment: string): string {
  const urlRegex = /(https?:\/\/[^\s<]+)/g
  let out = ''
  let lastIndex = 0
  let match: RegExpExecArray | null

  while ((match = urlRegex.exec(segment)) !== null) {
    out += escapeHtml(segment.slice(lastIndex, match.index))
    const url = escapeHtml(match[1])
    out += `<a href="${url}" target="_blank" rel="noopener noreferrer">${url}</a>`
    lastIndex = match.index + match[0].length
  }
  out += escapeHtml(segment.slice(lastIndex))
  return out
}

type Alignment = 'left' | 'center' | 'right' | null

function isSeparatorLine(line: string): boolean {
  const trimmed = line.trim()
  if (!trimmed) return false
  // Must contain at least one dash and one column separator (`|` or `+`)
  if (!trimmed.includes('-')) return false
  if (!trimmed.includes('|') && !trimmed.includes('+')) return false
  // Only separator characters allowed: -, :, |, +, =, spaces
  return /^[\s|:+\-=]+$/.test(trimmed) && /-{2,}/.test(trimmed)
}

function parseAlignments(sepLine: string): Alignment[] {
  const delimiter = sepLine.includes('|') ? '|' : '+'
  const trimmed = sepLine.trim()
  const hasOuter = trimmed.startsWith(delimiter) && trimmed.endsWith(delimiter)
  const parts = splitRowCells(sepLine, delimiter, hasOuter)
  return parts.map((cell) => {
    const t = cell.trim()
    const left = t.startsWith(':')
    const right = t.endsWith(':')
    if (left && right) return 'center'
    if (right) return 'right'
    if (left) return 'left'
    return null
  })
}

function splitRowCells(
  line: string,
  delimiter = '|',
  stripOuter = true
): string[] {
  let trimmed = line.trim()
  if (stripOuter) {
    if (trimmed.startsWith(delimiter)) trimmed = trimmed.slice(1)
    if (trimmed.endsWith(delimiter)) trimmed = trimmed.slice(0, -1)
  }
  return trimmed.split(delimiter).map((c) => c.trim())
}

function isPipeRow(line: string): boolean {
  const trimmed = line.trim()
  return trimmed.length > 0 && trimmed.includes('|') && !isSeparatorLine(line)
}

function buildTableHtml(
  header: string[],
  rows: string[][],
  alignments: Alignment[]
): string {
  const colCount = Math.max(
    header.length,
    ...rows.map((r) => r.length),
    alignments.length
  )

  const renderCells = (cells: string[], tag: 'th' | 'td'): string => {
    const rendered: string[] = []
    for (let i = 0; i < colCount; i++) {
      const align = alignments[i]
      const styleAttr = align ? ` style="text-align: ${align}"` : ''
      const content = formatCellHtml(cells[i] ?? '')
      rendered.push(`<${tag}${styleAttr}><p>${content}</p></${tag}>`)
    }
    return `<tr>${rendered.join('')}</tr>`
  }

  const headHtml = `<thead>${renderCells(header, 'th')}</thead>`
  const bodyHtml = `<tbody>${rows.map((r) => renderCells(r, 'td')).join('')}</tbody>`
  return `<table>${headHtml}${bodyHtml}</table>`
}

/**
 * Parses a block of lines representing a Markdown or ASCII pipe table.
 * Supports:
 * - Standard Markdown tables (`| A | B |` + `| --- | ---: |`)
 * - ASCII grid tables (`A | B` + `---+---`) with multi-line wrapped rows
 *   separated by horizontal divider lines (`---+---`).
 */
function parseTableBlock(lines: string[]): string | null {
  if (lines.length < 3) return null

  const firstSepIdx = lines.findIndex((l) => isSeparatorLine(l))
  if (firstSepIdx < 1 || firstSepIdx >= lines.length - 1) return null

  // Header lines come before the first separator (may be 1 or more wrapped lines)
  const headerLines = lines.slice(0, firstSepIdx).filter((l) => isPipeRow(l))
  if (headerLines.length === 0) return null

  const hasOuterPipes =
    headerLines[0].trim().startsWith('|') && headerLines[0].trim().endsWith('|')
  const header = mergeWrappedLines(headerLines, hasOuterPipes)
  if (header.length < 2) return null

  const alignments = parseAlignments(lines[firstSepIdx])
  const afterHeader = lines.slice(firstSepIdx + 1)

  // Detect whether body uses horizontal dividers (`---+---`) between multi-line rows
  const hasBodyDividers = afterHeader.some((l) => isSeparatorLine(l))
  const bodyRows: string[][] = []

  if (hasBodyDividers) {
    let chunk: string[] = []
    for (const line of afterHeader) {
      if (isSeparatorLine(line)) {
        if (chunk.length > 0) {
          bodyRows.push(mergeWrappedLines(chunk, hasOuterPipes))
          chunk = []
        }
      } else if (isPipeRow(line)) {
        chunk.push(line)
      }
    }
    if (chunk.length > 0) {
      bodyRows.push(mergeWrappedLines(chunk, hasOuterPipes))
    }
  } else {
    // Standard Markdown table: 1 line = 1 row (unless a line has an empty first
    // cell and looks like a wrapped continuation from an ASCII table)
    for (const line of afterHeader) {
      if (!isPipeRow(line)) continue
      const cells = splitRowCells(line, '|', hasOuterPipes)
      if (bodyRows.length > 0 && cells[0] === '' && !hasOuterPipes) {
        const prev = bodyRows[bodyRows.length - 1]
        for (let i = 0; i < cells.length; i++) {
          if (cells[i]) {
            prev[i] = prev[i] ? `${prev[i]} ${cells[i]}` : cells[i]
          }
        }
      } else {
        bodyRows.push(cells)
      }
    }
  }

  if (bodyRows.length === 0) return null
  return buildTableHtml(header, bodyRows, alignments)
}

function mergeWrappedLines(lines: string[], hasOuterPipes: boolean): string[] {
  const merged: string[] = []
  for (const line of lines) {
    const cells = splitRowCells(line, '|', hasOuterPipes)
    for (let i = 0; i < cells.length; i++) {
      if (!cells[i]) continue
      merged[i] = merged[i] ? `${merged[i]} ${cells[i]}` : cells[i]
    }
  }
  return merged
}

/**
 * Detects a Markdown or ASCII pipe table inside pasted plain text (even when
 * surrounded by intro/outro paragraphs) and converts it to clean HTML for
 * Tiptap insertion. Returns `null` if no valid table is found.
 */
export function parsePastedTableToHtml(rawText: string): string | null {
  const normalized = rawText.replace(/\r\n?/g, '\n')
  const lines = normalized.split('\n')

  // Find the first separator line (`---+---` or `|---|---|`)
  const firstSep = lines.findIndex((l) => isSeparatorLine(l))
  if (firstSep < 1) return null

  // Walk backwards from firstSep to include contiguous header pipe rows
  let tableStart = firstSep - 1
  while (tableStart > 0 && isPipeRow(lines[tableStart - 1])) {
    tableStart--
  }
  if (!isPipeRow(lines[tableStart])) return null

  // Walk forwards from firstSep to include all table body & divider lines
  let tableEnd = firstSep + 1
  while (
    tableEnd < lines.length &&
    (isPipeRow(lines[tableEnd]) ||
      isSeparatorLine(lines[tableEnd]) ||
      lines[tableEnd].trim() === '')
  ) {
    // Stop on a blank line if the next non-blank line isn't part of the table
    if (lines[tableEnd].trim() === '') {
      let peek = tableEnd + 1
      while (peek < lines.length && lines[peek].trim() === '') peek++
      if (
        peek >= lines.length ||
        (!isPipeRow(lines[peek]) && !isSeparatorLine(lines[peek]))
      ) {
        break
      }
    }
    tableEnd++
  }

  const tableLines = lines
    .slice(tableStart, tableEnd)
    .filter((l) => l.trim() !== '')
  const tableHtml = parseTableBlock(tableLines)
  if (!tableHtml) return null

  const beforeLines = lines
    .slice(0, tableStart)
    .map((l) => l.trim())
    .filter(Boolean)
  const afterLines = lines
    .slice(tableEnd)
    .map((l) => l.trim())
    .filter(Boolean)

  const beforeHtml = beforeLines
    .map((l) => `<p>${formatCellHtml(l)}</p>`)
    .join('')
  const afterHtml = afterLines
    .map((l) => `<p>${formatCellHtml(l)}</p>`)
    .join('')

  return `${beforeHtml}${tableHtml}${afterHtml}`
}
