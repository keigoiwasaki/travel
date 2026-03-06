import { useState } from 'react'
import { TravelPhoto } from '../types'

interface Props {
  photos: TravelPhoto[]
  onUpdateComment: (id: string, comment: string) => void
}

export default function AlbumDiaryScreen({ photos, onUpdateComment }: Props) {
  const [editingId, setEditingId] = useState<string | null>(null)
  const [enlargedUrl, setEnlargedUrl] = useState<string | null>(null)

  const sorted = [...photos].sort((a, b) => {
    if (!a.takenAt && !b.takenAt) return 0
    if (!a.takenAt) return 1
    if (!b.takenAt) return -1
    return new Date(a.takenAt).getTime() - new Date(b.takenAt).getTime()
  })

  return (
    <div className="absolute inset-0 flex flex-col">
      {/* 拡大表示 */}
      {enlargedUrl && (
        <div
          className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center"
          onClick={() => setEnlargedUrl(null)}
        >
          <img src={enlargedUrl} className="max-w-[90%] max-h-[85vh] object-contain" onClick={e => e.stopPropagation()} />
          <button onClick={() => setEnlargedUrl(null)} className="absolute top-4 right-4 text-white text-3xl w-10 h-10 flex items-center justify-center">×</button>
        </div>
      )}

      {sorted.length === 0 ? (
        <div className="flex flex-col items-center justify-center flex-1 text-center">
          <p className="text-4xl mb-3">📷</p>
          <p className="text-slate-400 text-sm">写真がありません</p>
          <p className="text-slate-600 text-xs mt-1">「＋ 写真」タブから追加してください</p>
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto divide-y divide-slate-700/50">
          {sorted.map(photo => (
            <div key={photo.id} className="p-4">
              <div className="flex gap-3">
                <button onClick={() => setEnlargedUrl(photo.dataUrl)} className="flex-shrink-0">
                  <img src={photo.dataUrl} className="w-20 h-20 object-cover rounded-xl" />
                </button>
                <div className="flex-1 min-w-0">
                  <p className="text-white text-sm font-medium truncate">
                    {photo.state ?? photo.city ?? photo.countryName}
                  </p>
                  {photo.takenAt && (
                    <p className="text-slate-500 text-xs mt-0.5">
                      {new Date(photo.takenAt).toLocaleDateString('ja-JP', { year: 'numeric', month: 'long', day: 'numeric' })}
                    </p>
                  )}
                </div>
              </div>

              {/* コメント */}
              <div className="mt-3">
                {editingId === photo.id ? (
                  <textarea
                    autoFocus
                    defaultValue={photo.comment ?? ''}
                    onBlur={e => {
                      onUpdateComment(photo.id, e.target.value)
                      setEditingId(null)
                    }}
                    rows={3}
                    placeholder="コメントを入力..."
                    className="w-full bg-slate-800 text-white text-sm rounded-xl px-3 py-2.5 resize-none outline-none focus:ring-1 focus:ring-blue-500"
                  />
                ) : (
                  <button
                    onClick={() => setEditingId(photo.id)}
                    className={`w-full text-left text-sm px-1 py-0.5 rounded ${
                      photo.comment ? 'text-slate-300' : 'text-slate-600 hover:text-slate-400'
                    }`}
                  >
                    {photo.comment ?? '＋ コメントを追加'}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
