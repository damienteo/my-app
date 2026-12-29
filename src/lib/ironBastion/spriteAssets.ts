export type SpriteAssetKey =
  'trooper' | 'tankette' | 'skitterer' | 'brute' | 'boss' | 'comrade'

const ASSET_PATHS: Record<SpriteAssetKey, string> = {
  trooper: '/iron-bastion/trooper.webp',
  tankette: '/iron-bastion/tankette.webp',
  skitterer: '/iron-bastion/skitterer.webp',
  brute: '/iron-bastion/brute.webp',
  boss: '/iron-bastion/boss.webp',
  comrade: '/iron-bastion/comrade.webp',
}

const loadedImages: Partial<Record<SpriteAssetKey, HTMLImageElement>> = {}
let preloadStarted = false

/**
 * Lazily preloads the 6 transparent WebP arcade sprites on the client.
 * Safe to call multiple times; no-ops during SSR.
 */
export function preloadIronBastionSprites(): void {
  if (typeof window === 'undefined' || preloadStarted) return
  preloadStarted = true

  for (const key of Object.keys(ASSET_PATHS) as SpriteAssetKey[]) {
    const img = new window.Image()
    img.decoding = 'async'
    img.src = ASSET_PATHS[key]
    img.onload = () => {
      loadedImages[key] = img
    }
  }
}

export function getLoadedSprite(key: SpriteAssetKey): HTMLImageElement | null {
  const img = loadedImages[key]
  if (!img || !img.complete || img.naturalWidth === 0) return null
  return img
}
