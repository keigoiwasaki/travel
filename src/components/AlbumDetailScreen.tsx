import { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'
import PhotoUpload from './PhotoUpload'
import PhotoPinMap from './PhotoPinMap'
import AlbumDiaryScreen from './AlbumDiaryScreen'
import AlbumChatScreen from './AlbumChatScreen'
import { useAlbumStore } from '../hooks/useAlbumStore'

interface Props {
  albumId: string
  albumName: string
  userId: string
  userEmail: string
  onBack: () => void
}

type SubView = 'pins' | 'diary' | 'chat' | 'add'

export default function AlbumDetailScreen({ albumId, albumName, userId, userEmail, onBack }: Props) {
  const { photos, loading, addPhoto, updateComment } = useAlbumStore(albumId, userId)
  const [subView, setSubView] = useState<SubView>('pins')
  const [inviteToken, setInviteToken] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    supabase
      .from('albums')
      .select('invite_token')
      .eq('id', albumId)
      .single()
      .then(({ data }) => { if (data) setInviteToken(data.invite_token) })
  }, [albumId])

  const handleShare = async () => {
    if (!inviteToken) return
    const url = `${location.origin}${location.pathname}?join=${inviteToken}`
    await navigator.clipboard.writeText(url)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const tabs: { id: SubView; label: string }[] = [
    { id: 'pins',  label: '📍 マップ' },
    { id: 'diary', label: '📖 日記' },
    { id: 'chat',  label: '💬 チャット' },
    { id: 'add',   label: '＋ 写真' },
  ]

  return (
    <div className="absolute inset-0 bg-slate-900 flex flex-col overflow-hidden">
      {/* ヘッダー */}
      <div className="flex items-center gap-3 px-3 pt-4 pb-3 flex-shrink-0 border-b border-slate-700">
        <button
          onClick={onBack}
          className="text-slate-400 hover:text-white w-8 h-8 flex items-center justify-center text-xl flex-shrink-0"
        >
          ‹
        </button>
        <h2 className="text-white font-bold text-base flex-1 truncate">{albumName}</h2>
        <button
          onClick={handleShare}
          className={`text-xs px-3 py-1.5 rounded-xl transition-colors flex-shrink-0 ${
            copied ? 'bg-green-600 text-white' : 'bg-slate-700 hover:bg-slate-600 text-slate-300'
          }`}
        >
          {copied ? '✓ コピー済み' : '🔗 招待'}
        </button>
      </div>

      {/* サブタブ */}
      <div className="flex bg-slate-800/50 px-3 py-2 gap-1.5 flex-shrink-0">
        {tabs.map(tab => (
          <button
            key={tab.id}
            onClick={() => setSubView(tab.id)}
            className={`flex-1 py-2 text-xs font-medium rounded-xl transition-colors ${
              subView === tab.id ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* コンテンツ */}
      <div className="flex-1 relative overflow-hidden">
        {subView === 'pins' && (
          loading ? (
            <div className="flex items-center justify-center h-full">
              <p className="text-slate-500 text-sm">読み込み中...</p>
            </div>
          ) : (
            <div className="absolute inset-0">
              <PhotoPinMap photos={photos} onUpdateComment={updateComment} />
            </div>
          )
        )}

        {subView === 'diary' && (
          <AlbumDiaryScreen photos={photos} onUpdateComment={updateComment} />
        )}

        {subView === 'chat' && (
          <AlbumChatScreen albumId={albumId} userId={userId} userEmail={userEmail} />
        )}

        {subView === 'add' && (
          <div className="absolute inset-0 overflow-y-auto p-4">
            <PhotoUpload onAdd={async (photo) => { await addPhoto(photo); setSubView('pins') }} />
          </div>
        )}
      </div>
    </div>
  )
}
