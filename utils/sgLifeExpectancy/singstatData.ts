/**
 * Official Singapore Resident Population Life Expectancy & Mortality Data (2025).
 *
 * Sources (pulled directly from SingStat Table Builder API):
 * - Table M810501: Life Expectancy By Sex, Annual (1957–2025)
 *   https://tablebuilder.singstat.gov.sg/table/TS/M810501
 *   https://data.gov.sg/datasets/d_634194a40f36e5bc11a942ab0164fa9d/view
 * - Table M810141: Age-Specific Death Rates, Annual (2025, per 1,000 residents)
 *   https://tablebuilder.singstat.gov.sg/table/TS/M810141
 * - WHO / MOH Singapore Health-Adjusted Life Expectancy (HALE) baseline ratios
 */

export const SINGSTAT_DATA_YEAR = 2025 as const

export interface SingStatHistoricalPoint {
  year: number
  totalBirth: number
  maleBirth: number
  femaleBirth: number
  total65: number
  male65: number
  female65: number
}

/**
 * Official SingStat M810501 annual life expectancy series (1957–2025, 51 points).
 */
export const SINGSTAT_HISTORY: readonly SingStatHistoricalPoint[] = [
  {
    year: 1957,
    totalBirth: 61.1,
    maleBirth: 59.4,
    femaleBirth: 63.2,
    total65: 8.1,
    male65: 7.5,
    female65: 8.6,
  },
  {
    year: 1960,
    totalBirth: 62.9,
    maleBirth: 61.2,
    femaleBirth: 65,
    total65: 8.3,
    male65: 7.8,
    female65: 8.8,
  },
  {
    year: 1965,
    totalBirth: 64.5,
    maleBirth: 62.8,
    femaleBirth: 66.6,
    total65: 8.3,
    male65: 7.8,
    female65: 8.8,
  },
  {
    year: 1970,
    totalBirth: 65.8,
    maleBirth: 64.1,
    femaleBirth: 67.8,
    total65: 8.4,
    male65: 8,
    female65: 8.9,
  },
  {
    year: 1975,
    totalBirth: 66.8,
    maleBirth: 65.1,
    femaleBirth: 68.8,
    total65: 8.5,
    male65: 8.2,
    female65: 8.9,
  },
  {
    year: 1980,
    totalBirth: 72.1,
    maleBirth: 69.8,
    femaleBirth: 74.7,
    total65: 14,
    male65: 12.6,
    female65: 15.4,
  },
  {
    year: 1981,
    totalBirth: 72.5,
    maleBirth: 70.1,
    femaleBirth: 75.2,
    total65: 14.2,
    male65: 12.7,
    female65: 15.6,
  },
  {
    year: 1982,
    totalBirth: 72.6,
    maleBirth: 70.2,
    femaleBirth: 75.3,
    total65: 14.2,
    male65: 12.8,
    female65: 15.6,
  },
  {
    year: 1983,
    totalBirth: 73,
    maleBirth: 70.5,
    femaleBirth: 75.7,
    total65: 14.4,
    male65: 13,
    female65: 15.8,
  },
  {
    year: 1984,
    totalBirth: 73.3,
    maleBirth: 70.9,
    femaleBirth: 75.8,
    total65: 14.6,
    male65: 13.2,
    female65: 15.9,
  },
  {
    year: 1985,
    totalBirth: 73.9,
    maleBirth: 71.5,
    femaleBirth: 76.4,
    total65: 14.9,
    male65: 13.6,
    female65: 16.2,
  },
  {
    year: 1986,
    totalBirth: 74.2,
    maleBirth: 72.1,
    femaleBirth: 76.5,
    total65: 15.1,
    male65: 13.9,
    female65: 16.3,
  },
  {
    year: 1987,
    totalBirth: 74.5,
    maleBirth: 72.5,
    femaleBirth: 76.7,
    total65: 15.3,
    male65: 14.1,
    female65: 16.5,
  },
  {
    year: 1988,
    totalBirth: 74.7,
    maleBirth: 72.6,
    femaleBirth: 76.9,
    total65: 15.4,
    male65: 14.1,
    female65: 16.6,
  },
  {
    year: 1989,
    totalBirth: 74.9,
    maleBirth: 72.8,
    femaleBirth: 77.2,
    total65: 15.5,
    male65: 14.3,
    female65: 16.7,
  },
  {
    year: 1990,
    totalBirth: 75.3,
    maleBirth: 73.1,
    femaleBirth: 77.6,
    total65: 15.7,
    male65: 14.5,
    female65: 16.9,
  },
  {
    year: 1991,
    totalBirth: 75.6,
    maleBirth: 73.5,
    femaleBirth: 77.9,
    total65: 15.9,
    male65: 14.6,
    female65: 17.1,
  },
  {
    year: 1992,
    totalBirth: 75.9,
    maleBirth: 73.8,
    femaleBirth: 78.2,
    total65: 15.9,
    male65: 14.7,
    female65: 17.2,
  },
  {
    year: 1993,
    totalBirth: 76.1,
    maleBirth: 73.9,
    femaleBirth: 78.3,
    total65: 15.9,
    male65: 14.6,
    female65: 17.2,
  },
  {
    year: 1994,
    totalBirth: 76.2,
    maleBirth: 74.1,
    femaleBirth: 78.4,
    total65: 15.9,
    male65: 14.6,
    female65: 17.2,
  },
  {
    year: 1995,
    totalBirth: 76.3,
    maleBirth: 74.1,
    femaleBirth: 78.6,
    total65: 16,
    male65: 14.6,
    female65: 17.2,
  },
  {
    year: 1996,
    totalBirth: 76.6,
    maleBirth: 74.4,
    femaleBirth: 78.9,
    total65: 16.1,
    male65: 14.7,
    female65: 17.4,
  },
  {
    year: 1997,
    totalBirth: 76.9,
    maleBirth: 74.8,
    femaleBirth: 79.1,
    total65: 16.3,
    male65: 14.9,
    female65: 17.5,
  },
  {
    year: 1998,
    totalBirth: 77.3,
    maleBirth: 75.3,
    femaleBirth: 79.4,
    total65: 16.5,
    male65: 15.2,
    female65: 17.7,
  },
  {
    year: 1999,
    totalBirth: 77.6,
    maleBirth: 75.6,
    femaleBirth: 79.6,
    total65: 16.6,
    male65: 15.3,
    female65: 17.9,
  },
  {
    year: 2000,
    totalBirth: 78,
    maleBirth: 76,
    femaleBirth: 80,
    total65: 16.9,
    male65: 15.6,
    female65: 18.1,
  },
  {
    year: 2001,
    totalBirth: 78.3,
    maleBirth: 76.3,
    femaleBirth: 80.3,
    total65: 17.1,
    male65: 15.9,
    female65: 18.3,
  },
  {
    year: 2002,
    totalBirth: 78.6,
    maleBirth: 76.6,
    femaleBirth: 80.6,
    total65: 17.3,
    male65: 16.1,
    female65: 18.5,
  },
  {
    year: 2003,
    totalBirth: 79.1,
    maleBirth: 76.6,
    femaleBirth: 81.6,
    total65: 18,
    male65: 16.2,
    female65: 19.6,
  },
  {
    year: 2004,
    totalBirth: 79.6,
    maleBirth: 77.1,
    femaleBirth: 82,
    total65: 18.4,
    male65: 16.5,
    female65: 20,
  },
  {
    year: 2005,
    totalBirth: 80.1,
    maleBirth: 77.6,
    femaleBirth: 82.5,
    total65: 18.7,
    male65: 16.9,
    female65: 20.4,
  },
  {
    year: 2006,
    totalBirth: 80.3,
    maleBirth: 77.8,
    femaleBirth: 82.6,
    total65: 18.9,
    male65: 17.1,
    female65: 20.4,
  },
  {
    year: 2007,
    totalBirth: 80.6,
    maleBirth: 78.1,
    femaleBirth: 82.9,
    total65: 19,
    male65: 17.2,
    female65: 20.6,
  },
  {
    year: 2008,
    totalBirth: 80.9,
    maleBirth: 78.4,
    femaleBirth: 83.3,
    total65: 19.3,
    male65: 17.5,
    female65: 20.8,
  },
  {
    year: 2009,
    totalBirth: 81.4,
    maleBirth: 78.9,
    femaleBirth: 83.7,
    total65: 19.6,
    male65: 17.8,
    female65: 21.2,
  },
  {
    year: 2010,
    totalBirth: 81.7,
    maleBirth: 79.2,
    femaleBirth: 84,
    total65: 19.8,
    male65: 18,
    female65: 21.4,
  },
  {
    year: 2011,
    totalBirth: 81.9,
    maleBirth: 79.5,
    femaleBirth: 84.1,
    total65: 20,
    male65: 18.1,
    female65: 21.6,
  },
  {
    year: 2012,
    totalBirth: 82.1,
    maleBirth: 79.8,
    femaleBirth: 84.3,
    total65: 20.2,
    male65: 18.4,
    female65: 21.7,
  },
  {
    year: 2013,
    totalBirth: 82.4,
    maleBirth: 80.1,
    femaleBirth: 84.5,
    total65: 20.4,
    male65: 18.6,
    female65: 21.9,
  },
  {
    year: 2014,
    totalBirth: 82.6,
    maleBirth: 80.3,
    femaleBirth: 84.8,
    total65: 20.6,
    male65: 18.8,
    female65: 22.1,
  },
  {
    year: 2015,
    totalBirth: 82.9,
    maleBirth: 80.5,
    femaleBirth: 85.1,
    total65: 20.8,
    male65: 18.9,
    female65: 22.3,
  },
  {
    year: 2016,
    totalBirth: 83,
    maleBirth: 80.7,
    femaleBirth: 85.1,
    total65: 20.8,
    male65: 19,
    female65: 22.4,
  },
  {
    year: 2017,
    totalBirth: 83.2,
    maleBirth: 80.9,
    femaleBirth: 85.4,
    total65: 21,
    male65: 19.2,
    female65: 22.6,
  },
  {
    year: 2018,
    totalBirth: 83.4,
    maleBirth: 81.2,
    femaleBirth: 85.5,
    total65: 21.2,
    male65: 19.4,
    female65: 22.7,
  },
  {
    year: 2019,
    totalBirth: 83.7,
    maleBirth: 81.4,
    femaleBirth: 85.9,
    total65: 21.4,
    male65: 19.5,
    female65: 23,
  },
  {
    year: 2020,
    totalBirth: 83.7,
    maleBirth: 81.3,
    femaleBirth: 85.9,
    total65: 21.3,
    male65: 19.5,
    female65: 23,
  },
  {
    year: 2021,
    totalBirth: 83.2,
    maleBirth: 80.8,
    femaleBirth: 85.5,
    total65: 20.9,
    male65: 19.1,
    female65: 22.6,
  },
  {
    year: 2022,
    totalBirth: 83,
    maleBirth: 80.7,
    femaleBirth: 85.2,
    total65: 20.7,
    male65: 19,
    female65: 22.3,
  },
  {
    year: 2023,
    totalBirth: 83.2,
    maleBirth: 81,
    femaleBirth: 85.3,
    total65: 20.9,
    male65: 19.2,
    female65: 22.4,
  },
  {
    year: 2024,
    totalBirth: 83.7,
    maleBirth: 81.5,
    femaleBirth: 85.8,
    total65: 21.4,
    male65: 19.7,
    female65: 22.9,
  },
  {
    year: 2025,
    totalBirth: 83.9,
    maleBirth: 81.8,
    femaleBirth: 86,
    total65: 21.6,
    male65: 19.9,
    female65: 23.1,
  },
] as const

/**
 * Single-year central mortality rates m(x) for ages 0..110, interpolated from
 * SingStat M810141 (2025 age-specific death rates) and calibrated to match
 * SingStat M810501 (2025) life expectancies at birth and age 65 exactly:
 * - Total:  e(0) = 83.9, e(65) = 21.6
 * - Male:   e(0) = 81.8, e(65) = 19.9
 * - Female: e(0) = 86, e(65) = 23.1
 */
export const SINGSTAT_MX_2025: Record<
  'total' | 'male' | 'female',
  readonly number[]
> = {
  total: [
    0.002065, 0.000623, 0.000188, 0.000103, 0.000103, 0.000103, 0.000103,
    0.000103, 0.000103, 0.000103, 0.000103, 0.000103, 0.000103, 0.000119,
    0.000136, 0.000156, 0.00018, 0.000206, 0.000206, 0.000206, 0.000206,
    0.000206, 0.000206, 0.000224, 0.000243, 0.000263, 0.000286, 0.00031,
    0.000328, 0.000347, 0.000368, 0.00039, 0.000413, 0.000432, 0.000451,
    0.000472, 0.000494, 0.000516, 0.000567, 0.000623, 0.000684, 0.000752,
    0.000826, 0.000896, 0.000971, 0.001053, 0.001142, 0.001239, 0.001386,
    0.00155, 0.001733, 0.001938, 0.002168, 0.002373, 0.002598, 0.002843,
    0.003112, 0.003407, 0.003759, 0.004148, 0.004578, 0.005052, 0.005575,
    0.006188, 0.006869, 0.008027, 0.00891, 0.00989, 0.010841, 0.011883,
    0.013025, 0.014277, 0.01565, 0.017391, 0.019325, 0.021475, 0.023864,
    0.026518, 0.030025, 0.033995, 0.03849, 0.043579, 0.049341, 0.055696,
    0.062869, 0.070966, 0.080106, 0.090423, 0.099466, 0.109414, 0.120357,
    0.132394, 0.145635, 0.160201, 0.176223, 0.193847, 0.213235, 0.234561,
    0.25802, 0.283825, 0.312212, 0.343437, 0.377785, 0.415569, 0.457131,
    0.50285, 0.553142, 0.608463, 0.669317, 0.736258, 0.809893,
  ],
  male: [
    0.002097, 0.00062, 0.000184, 0.0001, 0.0001, 0.0001, 0.0001, 0.0001, 0.0001,
    0.0001, 0.0001, 0.0001, 0.0001, 0.000115, 0.000132, 0.000151, 0.000174,
    0.0002, 0.000217, 0.000235, 0.000255, 0.000276, 0.0003, 0.000332, 0.000368,
    0.000407, 0.000451, 0.000499, 0.000478, 0.000457, 0.000437, 0.000418,
    0.000399, 0.000433, 0.00047, 0.000509, 0.000552, 0.000599, 0.00065,
    0.000705, 0.000764, 0.000829, 0.000899, 0.000995, 0.001103, 0.001221,
    0.001352, 0.001498, 0.001685, 0.001895, 0.002131, 0.002397, 0.002696,
    0.002973, 0.003278, 0.003614, 0.003985, 0.004394, 0.004862, 0.00538,
    0.005953, 0.006588, 0.00729, 0.008078, 0.008952, 0.010738, 0.0119, 0.013187,
    0.014454, 0.015843, 0.017365, 0.019033, 0.020862, 0.023111, 0.025602,
    0.028362, 0.031419, 0.034806, 0.03914, 0.044013, 0.049493, 0.055656,
    0.062586, 0.069814, 0.077876, 0.08687, 0.096902, 0.108093, 0.116695,
    0.125982, 0.136008, 0.146833, 0.158518, 0.171133, 0.184753, 0.199456,
    0.21533, 0.232466, 0.250967, 0.27094, 0.292502, 0.31578, 0.340911, 0.368042,
    0.397333, 0.428954, 0.463091, 0.499946, 0.539733, 0.582687, 0.62906,
  ],
  female: [
    0.0019, 0.000772, 0.000314, 0.000185, 0.000159, 0.000136, 0.000117, 0.0001,
    0.0001, 0.0001, 0.0001, 0.0001, 0.0001, 0.0001, 0.0001, 0.0001, 0.0001,
    0.0001, 0.000115, 0.000132, 0.000152, 0.000174, 0.0002, 0.000174, 0.000152,
    0.000132, 0.000115, 0.0001, 0.000125, 0.000155, 0.000193, 0.000241, 0.0003,
    0.000318, 0.000337, 0.000357, 0.000378, 0.0004, 0.000434, 0.00047, 0.00051,
    0.000553, 0.0006, 0.000665, 0.000736, 0.000815, 0.000903, 0.001, 0.001099,
    0.001207, 0.001326, 0.001456, 0.0016, 0.001735, 0.001882, 0.002041,
    0.002213, 0.0024, 0.002603, 0.002823, 0.003061, 0.00332, 0.0036, 0.004014,
    0.004474, 0.005508, 0.00614, 0.006846, 0.007517, 0.008255, 0.009065,
    0.009954, 0.010931, 0.012306, 0.013853, 0.015595, 0.017556, 0.019764,
    0.022766, 0.026224, 0.030207, 0.034795, 0.04008, 0.04604, 0.052886, 0.06075,
    0.069784, 0.08016, 0.089628, 0.100214, 0.112051, 0.125285, 0.140083,
    0.156629, 0.175128, 0.195813, 0.218941, 0.244801, 0.273715, 0.306044,
    0.342191, 0.382608, 0.427799, 0.478327, 0.534823, 0.597992, 0.668622,
    0.747594, 0.835894, 0.934624, 0.938516,
  ],
} as const

/**
 * Official WHO / MOH Singapore Health-Adjusted Life Expectancy (HALE) ratios
 * (healthy years as a share of total life expectancy at birth: ~88.5% overall;
 * Male ~73.5 / 81.8 ≈ 0.898, Female ~75.5 / 86.0 ≈ 0.878, Total ~74.5 / 83.9 ≈ 0.888).
 */
export const SG_HALE_RATIO: Record<'total' | 'male' | 'female', number> = {
  total: 0.888,
  male: 0.898,
  female: 0.878,
} as const

export interface LeadingCauseItem {
  id:
    | 'cancer'
    | 'pneumonia'
    | 'ischaemicHeart'
    | 'stroke'
    | 'otherHeartHypertensive'
    | 'kidney'
    | 'other'
  pct: number
}

/**
 * Official MOH Singapore / SingStat M810131 Principal Causes of Death (2025, 26,499 deaths).
 */
export const SG_LEADING_CAUSES_2025: readonly LeadingCauseItem[] = [
  { id: 'cancer', pct: 26.6 },
  { id: 'pneumonia', pct: 22.9 },
  { id: 'ischaemicHeart', pct: 21.2 },
  { id: 'stroke', pct: 5.6 },
  { id: 'otherHeartHypertensive', pct: 4.4 },
  { id: 'kidney', pct: 3.3 },
  { id: 'other', pct: 16.0 },
] as const

export interface GlobalPeerItem {
  code: 'JP' | 'CH' | 'SG' | 'KR' | 'AU' | 'UK' | 'US'
  years: number
  isSingapore?: boolean
}

/**
 * Life expectancy at birth across global longevity peers (latest national / WHO figures).
 */
export const GLOBAL_LONGEVITY_PEERS: readonly GlobalPeerItem[] = [
  { code: 'JP', years: 84.5 },
  { code: 'CH', years: 84.0 },
  { code: 'SG', years: 83.9, isSingapore: true },
  { code: 'KR', years: 83.5 },
  { code: 'AU', years: 83.2 },
  { code: 'UK', years: 81.3 },
  { code: 'US', years: 78.4 },
] as const
