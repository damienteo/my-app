export type SpriteAssetKey =
  | 'backdrop'
  | 'backdropLevel2'
  | 'backdropLevel3'
  | 'backdropLevel4'
  | 'playerSheet'
  | 'playerWeaponsSheet'
  | 'playerExtraSheet'
  | 'swarmSheet'
  | 'hereticsSheet'
  | 'arcaneSheet'
  | 'bloodSheet'
  | 'bossesSheet'
  | 'boss3Sheet'
  | 'boss4Sheet'
  | 'vfxSheet'
  | 'comradeSheet'
  | 'propsSheet'
  | 'tilesSheet'
  | 'jungleTilesSheet'
  | 'chaosPropsSheet'
  | 'voidshipTilesSheet'
  | 'hellTilesSheet'
  | 'tankSheet'
  | 'walkerSheet'
  | 'plasmaCoverSheet'
  | 'hudSheet'

const ASSET_PATHS: Record<SpriteAssetKey, string> = {
  backdrop: '/iron-bastion/backdrop.webp',
  backdropLevel2: '/iron-bastion/backdrop_level2.webp',
  backdropLevel3: '/iron-bastion/backdrop_level3.webp',
  backdropLevel4: '/iron-bastion/backdrop_level4.webp',
  playerSheet: '/iron-bastion/player_sheet.png',
  playerWeaponsSheet: '/iron-bastion/player_weapons_sheet.png',
  playerExtraSheet: '/iron-bastion/player_extra_sheet.png',
  swarmSheet: '/iron-bastion/swarm_sheet.png',
  hereticsSheet: '/iron-bastion/heretics_sheet.png',
  arcaneSheet: '/iron-bastion/arcane_sheet.png',
  bloodSheet: '/iron-bastion/blood_sheet.png',
  bossesSheet: '/iron-bastion/bosses_sheet.png',
  boss3Sheet: '/iron-bastion/boss3_sheet.png',
  boss4Sheet: '/iron-bastion/boss4_sheet.png',
  vfxSheet: '/iron-bastion/vfx_sheet.png',
  comradeSheet: '/iron-bastion/comrade_sheet.png',
  propsSheet: '/iron-bastion/props_sheet.png',
  tilesSheet: '/iron-bastion/tiles_sheet.png',
  jungleTilesSheet: '/iron-bastion/jungle_tiles_sheet.png',
  chaosPropsSheet: '/iron-bastion/chaos_props_sheet.png',
  voidshipTilesSheet: '/iron-bastion/voidship_tiles_sheet.png',
  hellTilesSheet: '/iron-bastion/hell_tiles_sheet.png',
  tankSheet: '/iron-bastion/tank_sheet.png',
  walkerSheet: '/iron-bastion/walker_sheet.png',
  plasmaCoverSheet: '/iron-bastion/plasma_cover_sheet.png',
  hudSheet: '/iron-bastion/hud_sheet.png',
}

const loadedImages: Partial<Record<SpriteAssetKey, HTMLImageElement>> = {}
let preloadStarted = false

/**
 * Lazily preloads all cleaned sprite sheets and pixelated backdrops on the client.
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
