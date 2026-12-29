export type SpriteAssetKey =
  | 'trooper'
  | 'tankette'
  | 'skitterer'
  | 'spitter'
  | 'brute'
  | 'pod'
  | 'boss'
  | 'comrade'
  | 'backdrop'

const ASSET_PATHS: Record<SpriteAssetKey, string> = {
  trooper: '/iron-bastion/trooper.webp',
  tankette: '/iron-bastion/tankette.webp',
  skitterer: '/iron-bastion/skitterer.webp',
  spitter: '/iron-bastion/spitter.webp',
  brute: '/iron-bastion/brute.webp',
  pod: '/iron-bastion/pod.webp',
  boss: '/iron-bastion/boss.webp',
  comrade: '/iron-bastion/comrade.webp',
  backdrop: '/iron-bastion/backdrop.webp',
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
