export const MAX_UPLOAD_FILES = 30
export const MAX_IMAGE_WIDTH_PX = 1600
export const IMAGE_JPEG_QUALITY = 0.8
export const PAGE_UPLOAD_CONCURRENCY = 3

/**
 * Natural filename sort so `page2.jpg` orders before `page10.jpg`.
 */
export function sortFilesByName(files: File[]): File[] {
  return [...files].sort((a, b) =>
    a.name.localeCompare(b.name, undefined, {
      numeric: true,
      sensitivity: 'base',
    })
  )
}

/**
 * Resizes an image file on a client-side `<canvas>` to at most `maxWidth` px
 * wide (preserving aspect ratio) and exports as JPEG at `quality` (0.8).
 */
export async function compressPageImage(
  file: File,
  maxWidth = MAX_IMAGE_WIDTH_PX,
  quality = IMAGE_JPEG_QUALITY
): Promise<Blob> {
  if (typeof document === 'undefined') {
    return file
  }

  const bitmapUrl = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = () =>
        reject(new Error(`Failed to decode image ${file.name}`))
      el.src = bitmapUrl
    })

    const srcW = img.naturalWidth || img.width
    const srcH = img.naturalHeight || img.height
    if (!srcW || !srcH) return file

    const scale = srcW > maxWidth ? maxWidth / srcW : 1
    const targetW = Math.max(1, Math.round(srcW * scale))
    const targetH = Math.max(1, Math.round(srcH * scale))

    const canvas = document.createElement('canvas')
    canvas.width = targetW
    canvas.height = targetH
    const ctx = canvas.getContext('2d')
    if (!ctx) return file

    // White background so transparent PNGs compress cleanly to JPEG.
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, targetW, targetH)
    ctx.drawImage(img, 0, 0, targetW, targetH)

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', quality)
    )
    return blob && blob.size > 0 ? blob : file
  } finally {
    URL.revokeObjectURL(bitmapUrl)
  }
}

/**
 * Runs an async worker over `items` with at most `concurrency` in-flight tasks.
 */
export async function runConcurrentQueue<T>(
  items: T[],
  concurrency: number,
  worker: (item: T, index: number) => Promise<void>
): Promise<void> {
  if (items.length === 0) return
  const workerCount = Math.max(1, Math.min(concurrency, items.length))
  let nextIndex = 0

  const runners = Array.from({ length: workerCount }, async () => {
    while (nextIndex < items.length) {
      const current = nextIndex
      nextIndex += 1
      await worker(items[current], current)
    }
  })

  await Promise.all(runners)
}
