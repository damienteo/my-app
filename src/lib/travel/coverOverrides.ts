/**
 * Optional hand-picked focus/cover photo overrides per city stop.
 * Keys use the normalized city key format `${countryCode}:${city.toLowerCase()}`
 * (e.g. `'JP:osaka'`, `'JP:tokyo'`, `'SG:singapore'`), and values are the exact
 * `cloudinaryPublicId` of the photo or video to pin as the #1 focus thumbnail
 * on high-zoom mini-frame pins and Travel Postcards.
 */
export const TRAVEL_COVER_OVERRIDES: Record<string, string> = {}
