import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string

export const supabase = createClient(supabaseUrl, supabaseAnonKey)

// DB の photos テーブルの行型
export interface PhotoRow {
  id: string
  user_id: string
  filename: string
  country_code: string
  country_name: string
  state?: string
  state_code?: string
  city?: string
  lat?: number
  lon?: number
  taken_at?: string
  uploaded_at: string
  comment?: string
  storage_path: string
}

export function makeStoragePath(userId: string, photoId: string, filename: string): string {
  const ext = filename.split('.').pop() ?? 'jpg'
  return `${userId}/${photoId}.${ext}`
}

// albums テーブル
export interface AlbumRow {
  id: string
  name: string
  owner_id: string
  invite_token: string
  created_at: string
}

// album_photos テーブル（PhotoRow とほぼ同じ + album_id）
export interface AlbumPhotoRow extends Omit<PhotoRow, 'user_id'> {
  album_id: string
  user_id: string
}

export function makeAlbumStoragePath(albumId: string, photoId: string, filename: string): string {
  const ext = filename.split('.').pop() ?? 'jpg'
  return `${albumId}/${photoId}.${ext}`
}

// album_diary テーブル
export interface DiaryRow {
  id: string
  album_id: string
  user_id: string
  title?: string
  body: string
  entry_date?: string
  photo_ids?: string[]
  created_at: string
  updated_at: string
}

// album_diary_attachments テーブル
export interface DiaryAttachmentRow {
  id: string
  diary_id: string
  album_id: string
  user_id: string
  storage_path: string
  created_at: string
}

// album_messages テーブル
export interface MessageRow {
  id: string
  album_id: string
  user_id: string
  user_email: string
  body: string
  created_at: string
}
