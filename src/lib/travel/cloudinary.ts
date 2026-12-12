import type { TravelMediaItem } from './types'

export function getCloudinaryCloudName(): string | null {
  return (
    process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME ??
    process.env.CLOUDINARY_CLOUD_NAME ??
    null
  )
}

function encodePublicId(publicId: string): string {
  return publicId
    .split('/')
    .filter(Boolean)
    .map((segment) => encodeURIComponent(segment))
    .join('/')
}

export function buildTravelImageUrl(
  publicId: string,
  cloudName: string,
  width = 1080
): string {
  return `https://res.cloudinary.com/${encodeURIComponent(cloudName)}/image/upload/f_auto,q_auto,w_${width}/${encodePublicId(publicId)}`
}

export function buildTravelVideoUrl(
  publicId: string,
  cloudName: string
): string {
  // Serve Instagram's already-compressed H.264/AAC .mp4 directly without
  // server-side video transformations to avoid Cloudinary video transcoding credits.
  return `https://res.cloudinary.com/${encodeURIComponent(cloudName)}/video/upload/${encodePublicId(publicId)}.mp4`
}

export function buildTravelVideoPosterUrl(
  publicId: string,
  cloudName: string,
  width = 720,
  format: 'jpg' | 'auto' = 'jpg'
): string {
  const fmt = format === 'auto' ? 'f_auto' : 'f_jpg'
  return `https://res.cloudinary.com/${encodeURIComponent(cloudName)}/video/upload/so_0,${fmt},q_auto,w_${width}/${encodePublicId(publicId)}.jpg`
}

export interface TravelMediaUrlOptions {
  imageWidth?: number
  posterWidth?: number
  posterAutoFormat?: boolean
}

export function resolveTravelMediaUrls(
  item: TravelMediaItem,
  cloudName: string | null = getCloudinaryCloudName(),
  options: TravelMediaUrlOptions = {}
): { mediaUrl: string | null; posterUrl: string | null } {
  if (!cloudName) {
    return { mediaUrl: null, posterUrl: null }
  }

  const imageWidth = options.imageWidth ?? 1080
  const posterWidth = options.posterWidth ?? 720
  const posterFormat = options.posterAutoFormat ? 'auto' : 'jpg'

  if (item.mediaType === 'video') {
    return {
      mediaUrl: buildTravelVideoUrl(item.cloudinaryPublicId, cloudName),
      posterUrl: buildTravelVideoPosterUrl(
        item.cloudinaryPublicId,
        cloudName,
        posterWidth,
        posterFormat
      ),
    }
  }

  return {
    mediaUrl: buildTravelImageUrl(
      item.cloudinaryPublicId,
      cloudName,
      imageWidth
    ),
    posterUrl: null,
  }
}
