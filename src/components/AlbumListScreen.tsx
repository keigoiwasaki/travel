import { useState, useEffect } from 'react'
import { supabase, AlbumRow } from '../lib/supabase'

interface AlbumWithStats extends AlbumRow {
  memberCount: number
  photoCount: number
}

interface Props {
  userId: string
  onOpenAlbum: (albumId: string, albumName: string) => void
}

export default function AlbumListScreen({ userId, onOpenAlbum }: Props) {
  const [albums, setAlbums] = useState<AlbumWithStats[]>([])
  const [loading, setLoading] = useState(true)
  const [creating, setCreating] = useState(false)
  const [newName, setNewName] = useState('')
  const [showCreate, setShowCreate] = useState(false)

  const loadAlbums = async () => {
    setLoading(true)

    // 自分がメンバーのアルバムを取得
    const { data: memberRows } = await supabase
      .from('album_members')
      .select('album_id')
      .eq('user_id', userId)

    if (!memberRows || memberRows.length === 0) {
      setAlbums([])
      setLoading(false)
      return
    }

    const albumIds = memberRows.map(r => r.album_id)

    const [albumsRes, membersRes, photosRes] = await Promise.all([
      supabase.from('albums').select('*').in('id', albumIds).order('created_at', { ascending: false }),
      supabase.from('album_members').select('album_id').in('album_id', albumIds),
      supabase.from('album_photos').select('album_id').in('album_id', albumIds),
    ])

    const memberCounts = new Map<string, number>()
    const photoCounts = new Map<string, number>()
    ;(membersRes.data ?? []).forEach(r => memberCounts.set(r.album_id, (memberCounts.get(r.album_id) ?? 0) + 1))
    ;(photosRes.data ?? []).forEach(r => photoCounts.set(r.album_id, (photoCounts.get(r.album_id) ?? 0) + 1))

    const list: AlbumWithStats[] = ((albumsRes.data ?? []) as AlbumRow[]).map(a => ({
      ...a,
      memberCount: memberCounts.get(a.id) ?? 0,
      photoCount: photoCounts.get(a.id) ?? 0,
    }))

    setAlbums(list)
    setLoading(false)
  }

  useEffect(() => { loadAlbums() }, [userId]) // eslint-disable-line react-hooks/exhaustive-deps

  const handleCreate = async () => {
    const name = newName.trim()
    if (!name || creating) return
    setCreating(true)

    // クライアント側でIDとinvite_tokenを生成
    const albumId = crypto.randomUUID()
    const inviteToken = Array.from(crypto.getRandomValues(new Uint8Array(16)))
      .map(b => b.toString(16).padStart(2, '0')).join('')

    const { error } = await supabase
      .from('albums')
      .insert({ id: albumId, name, owner_id: userId, invite_token: inviteToken })

    if (error) {
      alert('アルバム作成エラー: ' + error.message)
      setCreating(false)
      return
    }

    // 自分をメンバーに追加
    await supabase.from('album_members').insert({ album_id: albumId, user_id: userId })

    setNewName('')
    setShowCreate(false)
    setCreating(false)
    await loadAlbums()
  }

  return (
    <div className="absolute inset-0 bg-slate-900 flex flex-col overflow-hidden">
      {/* ヘッダー */}
      <div className="flex items-center justify-between px-4 pt-4 pb-3 flex-shrink-0">
        <h2 className="text-white font-bold text-lg">アルバム</h2>
        <button
          onClick={() => setShowCreate(true)}
          className="bg-blue-600 hover:bg-blue-700 text-white text-sm px-3 py-1.5 rounded-xl transition-colors"
        >
          ＋ 新規作成
        </button>
      </div>

      {/* 新規作成フォーム */}
      {showCreate && (
        <div className="mx-4 mb-3 bg-slate-800 rounded-2xl p-4 flex-shrink-0">
          <p className="text-slate-300 text-sm font-medium mb-2">アルバム名</p>
          <input
            autoFocus
            type="text"
            value={newName}
            onChange={e => setNewName(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') handleCreate() }}
            placeholder="例：ヨーロッパ旅行2025"
            className="w-full bg-slate-700 text-white text-sm rounded-xl px-3 py-2.5 outline-none focus:ring-1 focus:ring-blue-500 mb-3"
          />
          <div className="flex gap-2">
            <button
              onClick={() => { setShowCreate(false); setNewName('') }}
              className="flex-1 bg-slate-700 text-slate-300 text-sm py-2 rounded-xl"
            >
              キャンセル
            </button>
            <button
              onClick={handleCreate}
              disabled={!newName.trim() || creating}
              className="flex-1 bg-blue-600 disabled:bg-blue-600/50 text-white text-sm py-2 rounded-xl transition-colors"
            >
              {creating ? '作成中...' : '作成'}
            </button>
          </div>
        </div>
      )}

      {/* アルバム一覧 */}
      <div className="flex-1 overflow-y-auto px-4 pb-4 space-y-3">
        {loading ? (
          <div className="flex items-center justify-center pt-20">
            <p className="text-slate-500 text-sm">読み込み中...</p>
          </div>
        ) : albums.length === 0 ? (
          <div className="flex flex-col items-center justify-center pt-20 text-center">
            <p className="text-4xl mb-3">📚</p>
            <p className="text-slate-400 text-sm">アルバムがありません</p>
            <p className="text-slate-600 text-xs mt-1">「新規作成」でアルバムを作りましょう</p>
          </div>
        ) : (
          albums.map(album => (
            <button
              key={album.id}
              onClick={() => onOpenAlbum(album.id, album.name)}
              className="w-full bg-slate-800 hover:bg-slate-700 rounded-2xl p-4 text-left transition-colors"
            >
              <div className="flex items-center justify-between">
                <div className="flex-1 min-w-0">
                  <p className="text-white font-semibold text-sm truncate">{album.name}</p>
                  <p className="text-slate-500 text-xs mt-0.5">
                    👥 {album.memberCount}人 · 📷 {album.photoCount}枚
                  </p>
                </div>
                <span className="text-slate-500 text-lg ml-2">›</span>
              </div>
            </button>
          ))
        )}
      </div>
    </div>
  )
}
