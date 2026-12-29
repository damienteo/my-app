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
  | 'playerPlasmaFullSheet'
  | 'playerAirDeathSheet'
  | 'swarmSheet'
  | 'hereticsSheet'
  | 'arcaneSheet'
  | 'bloodSheet'
  | 'plagueSheet'
  | 'bastionSheet'
  | 'alliesSheet'
  | 'daemonsSheet'
  | 'ipSafePolishSheet'
  | 'enemyDeathsM12Sheet'
  | 'enemyDeathM2ApostateSheet'
  | 'enemyDeathM4CultistSheet'
  | 'enemyDeathsM36Sheet'
  | 'shieldedTroopersSheet'
  | 'rusherLeapSheet'
  | 'rusherLeapM4Sheet'
  | 'rangedWindupSheet'
  | 'bossesSheet'
  | 'boss3Sheet'
  | 'boss4Sheet'
  | 'bossPlagueSheet'
  | 'boss5Sheet'
  | 'bossLeapSlamsSheet'
  | 'boss123TelegraphsSheet'
  | 'boss3TelegraphFixSheet'
  | 'boss456TelegraphsSheet'
  | 'vfxSheet'
  | 'vfxExtraSheet'
  | 'ambientBackdropFxSheet'
  | 'comradeSheet'
  | 'comradeFallSheet'
  | 'powSaluteVehDamageSheet'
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
  | 'transitionSetpiecesSheet'
  | 'tankSheet'
  | 'walkerSheet'
  | 'walkerJumpLandSheet'
  | 'vehiclesAimSheet'
  | 'vehiclesAimExtraSheet'
  | 'hoverChinTurretSheet'
  | 'vehicleWrecksSheet'
  | 'plasmaCoverSheet'
  | 'hudSheet'

const ASSET_PATHS: Record<SpriteAssetKey, string> = {
  backdrop: '/iron-bastion/backdrop.webp',
  backdropLevel2: '/iron-bastion/backdrop_level2.webp',
  backdropLevel3: '/iron-bastion/backdrop_level3.webp',
  backdropLevel4: '/iron-bastion/backdrop_level4.webp',
  backdropPlague: '/iron-bastion/backdrop_plague.webp',
  backdropLevel5: '/iron-bastion/backdrop_level5.webp',
  playerSheet: '/iron-bastion/player_sheet.webp',
  playerCrouchWalkSheet: '/iron-bastion/player_crouch_walk_sheet.webp',
  playerJumpLegsSheet: '/iron-bastion/player_jump_legs_sheet.webp',
  playerMeleeGrenadeSheet: '/iron-bastion/player_melee_grenade_sheet.webp',
  playerHitDeathSheet: '/iron-bastion/player_hit_death_sheet.webp',
  playerWeaponsSheet: '/iron-bastion/player_weapons_sheet.webp',
  playerWeaponsExtraSheet: '/iron-bastion/player_weapons_extra_sheet.webp',
  playerExtraSheet: '/iron-bastion/player_extra_sheet.webp',
  playerPlasmaFullSheet: '/iron-bastion/player_plasma_full_sheet.webp',
  playerAirDeathSheet: '/iron-bastion/player_air_death_sheet.webp',
  swarmSheet: '/iron-bastion/swarm_sheet.webp',
  hereticsSheet: '/iron-bastion/heretics_sheet.webp',
  arcaneSheet: '/iron-bastion/arcane_sheet.webp',
  bloodSheet: '/iron-bastion/blood_sheet.webp',
  plagueSheet: '/iron-bastion/plague_sheet.webp',
  bastionSheet: '/iron-bastion/bastion_sheet.webp',
  alliesSheet: '/iron-bastion/allies_sheet.webp',
  daemonsSheet: '/iron-bastion/daemons_sheet.webp',
  ipSafePolishSheet: '/iron-bastion/ip_safe_polish_sheet.webp',
  enemyDeathsM12Sheet: '/iron-bastion/enemy_deaths_m12_sheet.webp',
  enemyDeathM2ApostateSheet: '/iron-bastion/enemy_death_m2_apostate_fix.webp',
  enemyDeathM4CultistSheet: '/iron-bastion/enemy_death_m4_cultist.webp',
  enemyDeathsM36Sheet: '/iron-bastion/enemy_deaths_m36_sheet.webp',
  shieldedTroopersSheet: '/iron-bastion/shielded_troopers_sheet.webp',
  rusherLeapSheet: '/iron-bastion/rusher_leap_sheet.webp',
  rusherLeapM4Sheet: '/iron-bastion/rusher_leap_m4_sheet.webp',
  rangedWindupSheet: '/iron-bastion/ranged_windup_sheet.webp',
  bossesSheet: '/iron-bastion/bosses_sheet.webp',
  boss3Sheet: '/iron-bastion/boss3_sheet.webp',
  boss4Sheet: '/iron-bastion/boss4_sheet.webp',
  bossPlagueSheet: '/iron-bastion/boss_plague_sheet.webp',
  boss5Sheet: '/iron-bastion/boss5_sheet.webp',
  bossLeapSlamsSheet: '/iron-bastion/boss_leap_slams_sheet.webp',
  boss123TelegraphsSheet: '/iron-bastion/boss123_telegraphs_sheet.webp',
  boss3TelegraphFixSheet: '/iron-bastion/boss3_telegraph_fix_sheet.webp',
  boss456TelegraphsSheet: '/iron-bastion/boss456_telegraphs_sheet.webp',
  vfxSheet: '/iron-bastion/vfx_sheet.webp',
  vfxExtraSheet: '/iron-bastion/vfx_extra_sheet.webp',
  ambientBackdropFxSheet: '/iron-bastion/ambient_backdrop_fx_sheet.webp',
  comradeSheet: '/iron-bastion/comrade_sheet.webp',
  comradeFallSheet: '/iron-bastion/comrade_fall_sheet.webp',
  powSaluteVehDamageSheet: '/iron-bastion/pow_salute_veh_damage_sheet.webp',
  propsSheet: '/iron-bastion/props_sheet.webp',
  tilesSheet: '/iron-bastion/tiles_sheet.webp',
  jungleTilesSheet: '/iron-bastion/jungle_tiles_sheet.webp',
  chaosPropsSheet: '/iron-bastion/chaos_props_sheet.webp',
  voidshipTilesSheet: '/iron-bastion/voidship_tiles_sheet.webp',
  hellTilesSheet: '/iron-bastion/hell_tiles_sheet.webp',
  plagueTilesSheet: '/iron-bastion/plague_tiles_sheet.webp',
  homeworldTilesSheet: '/iron-bastion/homeworld_tiles_sheet.webp',
  hazardsBarricadesSheet: '/iron-bastion/hazards_barricades_sheet.webp',
  cleanSafeFloorsSheet: '/iron-bastion/clean_safe_floors_sheet.webp',
  landmarkPropsSheet: '/iron-bastion/landmark_props_sheet.webp',
  transitionSetpiecesSheet: '/iron-bastion/transition_setpieces_sheet.webp',
  tankSheet: '/iron-bastion/tank_sheet.webp',
  walkerSheet: '/iron-bastion/walker_sheet.webp',
  walkerJumpLandSheet: '/iron-bastion/walker_jump_land_sheet.webp',
  vehiclesAimSheet: '/iron-bastion/vehicles_aim_sheet.webp',
  vehiclesAimExtraSheet: '/iron-bastion/vehicles_aim_extra_sheet.webp',
  hoverChinTurretSheet: '/iron-bastion/hover_chin_turret_sheet.webp',
  vehicleWrecksSheet: '/iron-bastion/vehicle_wrecks_sheet.webp',
  plasmaCoverSheet: '/iron-bastion/plasma_cover_sheet.webp',
  hudSheet: '/iron-bastion/hud_sheet.webp',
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
  'playerPlasmaFullSheet',
  'playerAirDeathSheet',
  'plasmaCoverSheet',
  'vfxSheet',
  'vfxExtraSheet',
  'ambientBackdropFxSheet',
  'comradeSheet',
  'comradeFallSheet',
  'powSaluteVehDamageSheet',
  'vehicleWrecksSheet',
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
    'enemyDeathsM12Sheet',
    'rusherLeapSheet',
    'tankSheet',
    'bossesSheet',
    'bossLeapSlamsSheet',
    'boss123TelegraphsSheet',
    'transitionSetpiecesSheet',
  ],
  2: [
    'backdropLevel2',
    'tilesSheet',
    'chaosPropsSheet',
    'hereticsSheet',
    'enemyDeathsM12Sheet',
    'enemyDeathM2ApostateSheet',
    'shieldedTroopersSheet',
    'rusherLeapSheet',
    'walkerSheet',
    'walkerJumpLandSheet',
    'bossesSheet',
    'bossLeapSlamsSheet',
    'boss123TelegraphsSheet',
  ],
  3: [
    'backdropLevel3',
    'voidshipTilesSheet',
    'arcaneSheet',
    'ipSafePolishSheet',
    'enemyDeathM4CultistSheet',
    'enemyDeathsM36Sheet',
    'rangedWindupSheet',
    'vehiclesAimSheet',
    'hoverChinTurretSheet',
    'boss3Sheet',
    'bossLeapSlamsSheet',
    'boss3TelegraphFixSheet',
  ],
  4: [
    'backdropLevel4',
    'hellTilesSheet',
    'bloodSheet',
    'ipSafePolishSheet',
    'enemyDeathM4CultistSheet',
    'enemyDeathsM36Sheet',
    'rusherLeapM4Sheet',
    'vehiclesAimSheet',
    'boss4Sheet',
    'boss456TelegraphsSheet',
  ],
  5: [
    'backdropPlague',
    'plagueTilesSheet',
    'plagueSheet',
    'enemyDeathsM36Sheet',
    'rusherLeapSheet',
    'rangedWindupSheet',
    'vehiclesAimExtraSheet',
    'bossPlagueSheet',
    'boss456TelegraphsSheet',
    'transitionSetpiecesSheet',
  ],
  6: [
    'backdropLevel5',
    'homeworldTilesSheet',
    'bastionSheet',
    'daemonsSheet',
    'alliesSheet',
    'ipSafePolishSheet',
    'enemyDeathM4CultistSheet',
    'enemyDeathsM36Sheet',
    'shieldedTroopersSheet',
    'tankSheet',
    'walkerSheet',
    'walkerJumpLandSheet',
    'boss5Sheet',
    'boss456TelegraphsSheet',
    'transitionSetpiecesSheet',
  ],
}

/**
 * Bump this version string whenever existing `.webp` files are overwritten in R2
 * so browsers and Cloudflare CDN bypass `Cache-Control: immutable` cleanly.
 */
export const IRON_BASTION_ASSET_VERSION = '7'

const DEFAULT_ASSET_BASE =
  process.env.NODE_ENV === 'production'
    ? process.env.NEXT_PUBLIC_R2_PUBLIC_URL?.trim() ||
      'https://media.damienteo.com'
    : ''

const ASSET_BASE = (
  process.env.NEXT_PUBLIC_IRON_BASTION_ASSET_BASE ?? DEFAULT_ASSET_BASE
)
  .trim()
  .replace(/\/+$/, '')

export function resolveSpriteAssetUrl(key: SpriteAssetKey): string {
  const path = ASSET_PATHS[key]
  return ASSET_BASE
    ? `${ASSET_BASE}${path}?v=${IRON_BASTION_ASSET_VERSION}`
    : path
}

function loadKeys(keys: SpriteAssetKey[]): void {
  if (typeof window === 'undefined') return
  for (const key of keys) {
    if (requestedKeys.has(key)) continue
    requestedKeys.add(key)
    const img = new window.Image()
    img.decoding = 'async'
    const remoteUrl = resolveSpriteAssetUrl(key)
    if (ASSET_BASE) {
      img.crossOrigin = 'anonymous'
      img.onerror = () => {
        img.onerror = null
        img.removeAttribute('crossorigin')
        img.src = ASSET_PATHS[key]
      }
    }
    img.src = remoteUrl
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
