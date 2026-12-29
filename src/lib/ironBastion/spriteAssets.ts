import type { LevelId } from './types'

export type SpriteAssetKey =
  | 'backdrop'
  | 'backdropLevel2'
  | 'backdropLevel3'
  | 'backdropLevel4'
  | 'backdropPlague'
  | 'backdropLevel5'
  | 'playerSheet'
  | 'playerCrouchWalkSheet'
  | 'playerJumpLegsSheet'
  | 'playerMeleeGrenadeSheet'
  | 'playerHitDeathSheet'
  | 'playerWeaponsSheet'
  | 'playerWeaponsExtraSheet'
  | 'playerExtraSheet'
  | 'swarmSheet'
  | 'hereticsSheet'
  | 'arcaneSheet'
  | 'bloodSheet'
  | 'plagueSheet'
  | 'bastionSheet'
  | 'alliesSheet'
  | 'daemonsSheet'
  | 'ipSafePolishSheet'
  | 'bossesSheet'
  | 'boss3Sheet'
  | 'boss4Sheet'
  | 'bossPlagueSheet'
  | 'boss5Sheet'
  | 'bossLeapSlamsSheet'
  | 'boss456TelegraphsSheet'
  | 'vfxSheet'
  | 'vfxExtraSheet'
  | 'ambientBackdropFxSheet'
  | 'comradeSheet'
  | 'comradeFallSheet'
  | 'propsSheet'
  | 'tilesSheet'
  | 'jungleTilesSheet'
  | 'chaosPropsSheet'
  | 'voidshipTilesSheet'
  | 'hellTilesSheet'
  | 'plagueTilesSheet'
  | 'homeworldTilesSheet'
  | 'hazardsBarricadesSheet'
  | 'cleanSafeFloorsSheet'
  | 'landmarkPropsSheet'
  | 'tankSheet'
  | 'walkerSheet'
  | 'vehiclesAimSheet'
  | 'plasmaCoverSheet'
  | 'hudSheet'

const ASSET_PATHS: Record<SpriteAssetKey, string> = {
  backdrop: '/iron-bastion/backdrop.webp',
  backdropLevel2: '/iron-bastion/backdrop_level2.webp',
  backdropLevel3: '/iron-bastion/backdrop_level3.webp',
  backdropLevel4: '/iron-bastion/backdrop_level4.webp',
  backdropPlague: '/iron-bastion/backdrop_plague.webp',
  backdropLevel5: '/iron-bastion/backdrop_level5.webp',
  playerSheet: '/iron-bastion/player_sheet.png',
  playerCrouchWalkSheet: '/iron-bastion/player_crouch_walk_sheet.png',
  playerJumpLegsSheet: '/iron-bastion/player_jump_legs_sheet.png',
  playerMeleeGrenadeSheet: '/iron-bastion/player_melee_grenade_sheet.png',
  playerHitDeathSheet: '/iron-bastion/player_hit_death_sheet.png',
  playerWeaponsSheet: '/iron-bastion/player_weapons_sheet.png',
  playerWeaponsExtraSheet: '/iron-bastion/player_weapons_extra_sheet.png',
  playerExtraSheet: '/iron-bastion/player_extra_sheet.png',
  swarmSheet: '/iron-bastion/swarm_sheet.png',
  hereticsSheet: '/iron-bastion/heretics_sheet.png',
  arcaneSheet: '/iron-bastion/arcane_sheet.png',
  bloodSheet: '/iron-bastion/blood_sheet.png',
  plagueSheet: '/iron-bastion/plague_sheet.png',
  bastionSheet: '/iron-bastion/bastion_sheet.png',
  alliesSheet: '/iron-bastion/allies_sheet.png',
  daemonsSheet: '/iron-bastion/daemons_sheet.png',
  ipSafePolishSheet: '/iron-bastion/ip_safe_polish_sheet.png',
  bossesSheet: '/iron-bastion/bosses_sheet.png',
  boss3Sheet: '/iron-bastion/boss3_sheet.png',
  boss4Sheet: '/iron-bastion/boss4_sheet.png',
  bossPlagueSheet: '/iron-bastion/boss_plague_sheet.png',
  boss5Sheet: '/iron-bastion/boss5_sheet.png',
  bossLeapSlamsSheet: '/iron-bastion/boss_leap_slams_sheet.png',
  boss456TelegraphsSheet: '/iron-bastion/boss456_telegraphs_sheet.png',
  vfxSheet: '/iron-bastion/vfx_sheet.png',
  vfxExtraSheet: '/iron-bastion/vfx_extra_sheet.png',
  ambientBackdropFxSheet: '/iron-bastion/ambient_backdrop_fx_sheet.png',
  comradeSheet: '/iron-bastion/comrade_sheet.png',
  comradeFallSheet: '/iron-bastion/comrade_fall_sheet.png',
  propsSheet: '/iron-bastion/props_sheet.png',
  tilesSheet: '/iron-bastion/tiles_sheet.png',
  jungleTilesSheet: '/iron-bastion/jungle_tiles_sheet.png',
  chaosPropsSheet: '/iron-bastion/chaos_props_sheet.png',
  voidshipTilesSheet: '/iron-bastion/voidship_tiles_sheet.png',
  hellTilesSheet: '/iron-bastion/hell_tiles_sheet.png',
  plagueTilesSheet: '/iron-bastion/plague_tiles_sheet.png',
  homeworldTilesSheet: '/iron-bastion/homeworld_tiles_sheet.png',
  hazardsBarricadesSheet: '/iron-bastion/hazards_barricades_sheet.png',
  cleanSafeFloorsSheet: '/iron-bastion/clean_safe_floors_sheet.png',
  landmarkPropsSheet: '/iron-bastion/landmark_props_sheet.png',
  tankSheet: '/iron-bastion/tank_sheet.png',
  walkerSheet: '/iron-bastion/walker_sheet.png',
  vehiclesAimSheet: '/iron-bastion/vehicles_aim_sheet.png',
  plasmaCoverSheet: '/iron-bastion/plasma_cover_sheet.png',
  hudSheet: '/iron-bastion/hud_sheet.png',
}

const loadedImages: Partial<Record<SpriteAssetKey, HTMLImageElement>> = {}
const requestedKeys = new Set<SpriteAssetKey>()

const LEVEL_BACKDROP: Record<LevelId, SpriteAssetKey> = {
  1: 'backdrop',
  2: 'backdropLevel2',
  3: 'backdropLevel3',
  4: 'backdropLevel4',
  5: 'backdropPlague',
  6: 'backdropLevel5',
}

const CORE_KEYS: SpriteAssetKey[] = [
  'playerSheet',
  'playerCrouchWalkSheet',
  'playerJumpLegsSheet',
  'playerMeleeGrenadeSheet',
  'playerHitDeathSheet',
  'playerWeaponsSheet',
  'playerWeaponsExtraSheet',
  'playerExtraSheet',
  'plasmaCoverSheet',
  'vfxSheet',
  'vfxExtraSheet',
  'ambientBackdropFxSheet',
  'comradeSheet',
  'comradeFallSheet',
  'propsSheet',
  'hazardsBarricadesSheet',
  'cleanSafeFloorsSheet',
  'landmarkPropsSheet',
  'hudSheet',
]

const MISSION_KEYS: Record<LevelId, SpriteAssetKey[]> = {
  1: [
    'backdrop',
    'jungleTilesSheet',
    'swarmSheet',
    'tankSheet',
    'bossesSheet',
    'bossLeapSlamsSheet',
  ],
  2: [
    'backdropLevel2',
    'tilesSheet',
    'chaosPropsSheet',
    'hereticsSheet',
    'walkerSheet',
    'bossesSheet',
    'bossLeapSlamsSheet',
  ],
  3: [
    'backdropLevel3',
    'voidshipTilesSheet',
    'arcaneSheet',
    'ipSafePolishSheet',
    'vehiclesAimSheet',
    'boss3Sheet',
    'bossLeapSlamsSheet',
  ],
  4: [
    'backdropLevel4',
    'hellTilesSheet',
    'bloodSheet',
    'ipSafePolishSheet',
    'vehiclesAimSheet',
    'boss4Sheet',
    'boss456TelegraphsSheet',
  ],
  5: [
    'backdropPlague',
    'plagueTilesSheet',
    'plagueSheet',
    'bossPlagueSheet',
    'boss456TelegraphsSheet',
  ],
  6: [
    'backdropLevel5',
    'homeworldTilesSheet',
    'bastionSheet',
    'daemonsSheet',
    'alliesSheet',
    'ipSafePolishSheet',
    'tankSheet',
    'walkerSheet',
    'boss5Sheet',
    'boss456TelegraphsSheet',
  ],
}

function loadKeys(keys: SpriteAssetKey[]): void {
  if (typeof window === 'undefined') return
  for (const key of keys) {
    if (requestedKeys.has(key)) continue
    requestedKeys.add(key)
    const img = new window.Image()
    img.decoding = 'async'
    img.src = ASSET_PATHS[key]
    img.onload = () => {
      loadedImages[key] = img
    }
  }
}

/**
 * Loads ONLY the single selected mission's backdrop (~45 KB) for the Title Screen,
 * preventing bots and casual page visitors from downloading the full 5.4 MB sprite pack.
 */
export function preloadBackdropForLevel(level: LevelId): void {
  loadKeys([LEVEL_BACKDROP[level]])
}

/**
 * Loads shared core sprites + only the active mission's enemies, boss, tiles, and vehicles.
 * Safe to call repeatedly; already-requested assets are skipped.
 */
export function preloadMissionAssets(level: LevelId): void {
  loadKeys([...CORE_KEYS, ...MISSION_KEYS[level]])
}

/**
 * Backwards-compatible helper: preloads only Mission 1's backdrop on initial mount.
 */
export function preloadIronBastionSprites(): void {
  preloadBackdropForLevel(1)
}

export function getLoadedSprite(key: SpriteAssetKey): HTMLImageElement | null {
  const img = loadedImages[key]
  if (!img || !img.complete || img.naturalWidth === 0) return null
  return img
}
