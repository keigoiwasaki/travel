import { useState, useEffect, useCallback, useMemo } from 'react'
import { supabase, AlbumPhotoRow, makeAlbumStoragePath } from '../lib/supabase'
import { TravelPhoto } from '../types'

const BUCKET = 'album-photos'

function rowToPhoto(row: AlbumPhotoRow, signedUrl: string): TravelPhoto {
  return {
    id: row.id,
    dataUrl: signedUrl,
    filename: row.filename,
    countryCode: row.country_code,
    countryName: row.country_name,
    state: row.state,
    stateCode: row.state_code,
    city: row.city,
    lat: row.lat,
    lon: row.lon,
    takenAt: row.taken_at,
    uploadedAt: row.uploaded_at,
    comment: row.comment,
  }
}

export function useAlbumStore(albumId: string, userId: string) {
  const [photos, setPhotos] = useState<TravelPhoto[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!albumId || !userId) {
      setPhotos([])
      setLoading(false)
      return
    }

    const load = async () => {
      setLoading(true)

      const { data: rows, error } = await supabase
        .from('album_photos')
        .select('*')
        .eq('album_id', albumId)
        .order('taken_at', { ascending: true })

      if (error || !rows || rows.length === 0) {
        setPhotos([])
        setLoading(false)
        return
      }

      const paths = (rows as AlbumPhotoRow[]).map(r => r.storage_path)
      const { data: urlData } = await supabase.storage
        .from(BUCKET)
        .createSignedUrls(paths, 3600)

      const urlMap = new Map<string, string>(
        (urlData ?? [])
          .filter((u): u is typeof u & { path: string } => u.path !== null)
          .map(u => [u.path, u.signedUrl])
      )

      const loaded: TravelPhoto[] = (rows as AlbumPhotoRow[])
        .map(row => {
          const url = urlMap.get(row.storage_path)
          if (!url) return null
          return rowToPhoto(row, url)
        })
        .filter((p): p is TravelPhoto => p !== null)

      setPhotos(loaded)
      setLoading(false)
    }

    load()
  }, [albumId, userId])

  const addPhoto = useCallback(async (photo: TravelPhoto) => {
    if (!albumId || !userId) return

    const res = await fetch(photo.dataUrl)
    const blob = await res.blob()
    const storagePath = makeAlbumStoragePath(albumId, photo.id, photo.filename)

    const { error: uploadErr } = await supabase.storage
      .from(BUCKET)
      .upload(storagePath, blob, { upsert: false })
    if (uploadErr) { console.error('upload error:', uploadErr); return }

    const { data: signedData } = await supabase.storage
      .from(BUCKET)
      .createSignedUrl(storagePath, 3600)
    if (!signedData) return

    const row: AlbumPhotoRow = {
      id: photo.id,
      album_id: albumId,
      user_id: userId,
      filename: photo.filename,
      country_code: photo.countryCode,
      country_name: photo.countryName,
      state: photo.state,
      state_code: photo.stateCode,
      city: photo.city,
      lat: photo.lat,
      lon: photo.lon,
      taken_at: photo.takenAt,
      uploaded_at: photo.uploadedAt,
      comment: photo.comment,
      storage_path: storagePath,
    }

    const { error: insertErr } = await supabase.from('album_photos').insert(row)
    if (insertErr) {
      console.error('insert error:', insertErr)
      await supabase.storage.from(BUCKET).remove([storagePath])
      return
    }

    setPhotos(prev => [...prev, { ...photo, dataUrl: signedData.signedUrl }])
  }, [albumId, userId])

  const removePhoto = useCallback(async (id: string) => {
    if (!albumId || !userId) return
    setPhotos(prev => prev.filter(p => p.id !== id))

    const { data } = await supabase
      .from('album_photos')
      .select('storage_path')
      .eq('id', id)
      .eq('album_id', albumId)
      .single()

    if (data?.storage_path) {
      await Promise.all([
        supabase.storage.from(BUCKET).remove([data.storage_path]),
        supabase.from('album_photos').delete().eq('id', id).eq('album_id', albumId),
      ])
    }
  }, [albumId, userId])

  const updateComment = useCallback(async (id: string, comment: string) => {
    if (!albumId) return
    setPhotos(prev => prev.map(p => p.id === id ? { ...p, comment } : p))
    await supabase
      .from('album_photos')
      .update({ comment })
      .eq('id', id)
      .eq('album_id', albumId)
  }, [albumId])

  const visitedCountries = useMemo(
    () => Array.from(new Set(photos.map(p => p.countryCode))),
    [photos]
  )

  return { photos, loading, addPhoto, removePhoto, updateComment, visitedCountries }
}
