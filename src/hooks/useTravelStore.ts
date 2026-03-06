import { useState, useEffect, useCallback, useMemo } from 'react'
import { supabase, makeStoragePath, PhotoRow } from '../lib/supabase'
import { TravelPhoto } from '../types'

const BUCKET = 'travel-photos'

function rowToPhoto(row: PhotoRow, signedUrl: string): TravelPhoto {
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

export function useTravelStore(userId: string) {
  const [photos, setPhotos] = useState<TravelPhoto[]>([])
  const [loading, setLoading] = useState(true)

  // ユーザーがいない場合は即終了
  useEffect(() => {
    if (!userId) {
      setPhotos([])
      setLoading(false)
      return
    }

    const load = async () => {
      setLoading(true)

      const { data: rows, error } = await supabase
        .from('photos')
        .select('*')
        .eq('user_id', userId)
        .order('taken_at', { ascending: true })

      if (error || !rows || rows.length === 0) {
        setPhotos([])
        setLoading(false)
        return
      }

      // storage_path 一覧で署名付きURLを一括取得（1時間有効）
      const paths = (rows as PhotoRow[]).map(r => r.storage_path)
      const { data: urlData } = await supabase.storage
        .from(BUCKET)
        .createSignedUrls(paths, 3600)

      const urlMap = new Map<string, string>(
        (urlData ?? [])
          .filter((u): u is typeof u & { path: string } => u.path !== null)
          .map(u => [u.path, u.signedUrl])
      )

      const loaded: TravelPhoto[] = (rows as PhotoRow[])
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
  }, [userId])

  const addPhoto = useCallback(async (photo: TravelPhoto) => {
    if (!userId) return

    // base64 → Blob
    const res = await fetch(photo.dataUrl)
    const blob = await res.blob()

    const storagePath = makeStoragePath(userId, photo.id, photo.filename)

    // Storage にアップロード
    const { error: uploadErr } = await supabase.storage
      .from(BUCKET)
      .upload(storagePath, blob, { upsert: false })
    if (uploadErr) { console.error('upload error:', uploadErr); return }

    // 署名付きURL取得
    const { data: signedData } = await supabase.storage
      .from(BUCKET)
      .createSignedUrl(storagePath, 3600)
    if (!signedData) return

    // DB に挿入
    const row: Omit<PhotoRow, 'user_id'> & { user_id: string } = {
      id: photo.id,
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

    const { error: insertErr } = await supabase.from('photos').insert(row)
    if (insertErr) {
      console.error('insert error:', insertErr)
      // DB 失敗時はアップロード済みファイルを削除
      await supabase.storage.from(BUCKET).remove([storagePath])
      return
    }

    // 楽観的更新（署名付きURLで表示）
    const saved: TravelPhoto = { ...photo, dataUrl: signedData.signedUrl }
    setPhotos(prev => [...prev, saved])
  }, [userId])

  const removePhoto = useCallback(async (id: string) => {
    if (!userId) return

    // 楽観的削除
    setPhotos(prev => prev.filter(p => p.id !== id))

    // storage_path 取得
    const { data } = await supabase
      .from('photos')
      .select('storage_path')
      .eq('id', id)
      .eq('user_id', userId)
      .single()

    if (data?.storage_path) {
      await Promise.all([
        supabase.storage.from(BUCKET).remove([data.storage_path]),
        supabase.from('photos').delete().eq('id', id).eq('user_id', userId),
      ])
    }
  }, [userId])

  const updateComment = useCallback(async (id: string, comment: string) => {
    if (!userId) return
    // 楽観的更新
    setPhotos(prev => prev.map(p => p.id === id ? { ...p, comment } : p))
    await supabase
      .from('photos')
      .update({ comment })
      .eq('id', id)
      .eq('user_id', userId)
  }, [userId])

  const clearAllPhotos = useCallback(async () => {
    if (!userId) return

    const { data } = await supabase
      .from('photos')
      .select('storage_path')
      .eq('user_id', userId)

    const paths = (data ?? []).map((r: { storage_path: string }) => r.storage_path)
    await Promise.all([
      paths.length > 0 ? supabase.storage.from(BUCKET).remove(paths) : Promise.resolve(),
      supabase.from('photos').delete().eq('user_id', userId),
    ])

    setPhotos([])
  }, [userId])

  const visitedCountries = useMemo(
    () => Array.from(new Set(photos.map(p => p.countryCode))),
    [photos]
  )

  return { photos, loading, addPhoto, removePhoto, updateComment, clearAllPhotos, visitedCountries }
}
