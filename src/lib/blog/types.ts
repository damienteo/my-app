export type BlogStatus = 'draft' | 'published'

export interface BlogPost {
  id: string
  author_id: string
  slug: string
  status: BlogStatus
  cover_image_url: string | null
  tags: string[]
  reading_time_minutes: number
  title_en: string
  excerpt_en: string | null
  content_en: string
  title_jp: string | null
  excerpt_jp: string | null
  content_jp: string | null
  published_at: string | null
  created_at: string
  updated_at: string
}

export type BlogListItem = Pick<
  BlogPost,
  | 'id'
  | 'slug'
  | 'cover_image_url'
  | 'tags'
  | 'reading_time_minutes'
  | 'title_en'
  | 'excerpt_en'
  | 'title_jp'
  | 'excerpt_jp'
  | 'published_at'
  | 'created_at'
>
