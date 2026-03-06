import { useState } from 'react'
import { TravelPhoto } from '../types'

function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString('ja-JP', {
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit',
  })
}

interface Props {
  countryCode: string | null
  countryName: string
  photos: TravelPhoto[]
  onRemovePhoto: (id: string) => void
  onUpdateComment?: (id: string, comment: string) => void
  onClose: () => void
  onCityHighlight?: (regionKey: string | null) => void
}

export default function CountryPanel({ countryCode, countryName, photos, onRemovePhoto, onUpdateComment, onClose, onCityHighlight }: Props) {
  const [selectedCity, setSelectedCity] = useState<string | null>(null)
  const [enlargedIndex, setEnlargedIndex] = useState<number | null>(null)
  const [deletingPhotoId, setDeletingPhotoId] = useState<string | null>(null)
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null)
  const countryPhotos = photos.filter((p) => p.countryCode === countryCode)

  if (!countryCode) return null

  // 都道府県ごとにグループ化（地図のポリゴン粒度に合わせて都道府県優先）
  const cityGroups = countryPhotos.reduce<Record<string, { label: string; photos: TravelPhoto[] }>>((acc, p) => {
    const key = p.state ?? p.city ?? '__other__'
    const label = p.state ?? p.city ?? 'その他'
    if (!acc[key]) acc[key] = { label, photos: [] }
    acc[key].photos.push(p)
    return acc
  }, {})

  const cityKeys = Object.keys(cityGroups)
  const hasCities = cityKeys.length > 1 || (cityKeys.length === 1 && cityKeys[0] !== '__other__')

  const rawPhotos = selectedCity ? (cityGroups[selectedCity]?.photos ?? []) : countryPhotos
  const displayedPhotos = [...rawPhotos].sort((a, b) => {
    if (!a.takenAt && !b.takenAt) return 0
    if (!a.takenAt) return 1
    if (!b.takenAt) return -1
    return new Date(a.takenAt).getTime() - new Date(b.takenAt).getTime()
  })

  const handleCityClick = (key: string) => {
    const newCity = key === selectedCity ? null : key
    setSelectedCity(newCity)
    if (onCityHighlight) {
      if (newCity) {
        const photo = cityGroups[newCity]?.photos[0]
        const regionKey = photo?.stateCode ??
          (photo?.lat != null && photo?.lon != null
            ? `${photo.lat.toFixed(1)},${photo.lon.toFixed(1)}`
            : null)
        onCityHighlight(regionKey ?? null)
      } else {
        onCityHighlight(null)
      }
    }
  }

  const handleAllClick = () => {
    setSelectedCity(null)
    onCityHighlight?.(null)
  }

  return (
    <>
    {enlargedIndex !== null && (
      <div
        className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center"
        onClick={() => setEnlargedIndex(null)}
      >
        <img src={displayedPhotos[enlargedIndex].dataUrl} className="max-w-[90%] max-h-[85vh] object-contain" onClick={e => e.stopPropagation()} />
        {enlargedIndex > 0 && (
          <button
            onClick={e => { e.stopPropagation(); setEnlargedIndex(enlargedIndex - 1) }}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-white text-3xl w-10 h-10 flex items-center justify-center bg-black/40 rounded-full"
          >‹</button>
        )}
        {enlargedIndex < displayedPhotos.length - 1 && (
          <button
            onClick={e => { e.stopPropagation(); setEnlargedIndex(enlargedIndex + 1) }}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-white text-3xl w-10 h-10 flex items-center justify-center bg-black/40 rounded-full"
          >›</button>
        )}
        <button onClick={() => setEnlargedIndex(null)} className="absolute top-4 right-4 text-white text-3xl w-10 h-10 flex items-center justify-center">×</button>
        <p className="absolute bottom-4 text-white/60 text-xs">{enlargedIndex + 1} / {displayedPhotos.length}</p>
      </div>
    )}
    <div className="flex flex-col h-full">
      {/* ヘッダー */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-700 flex-shrink-0">
        <div>
          <h2 className="text-white font-bold text-base">{countryName}</h2>
          <p className="text-slate-400 text-xs mt-0.5">
            {hasCities ? `${cityKeys.length}地域 · ` : ''}{countryPhotos.length}枚
          </p>
        </div>
        <button onClick={onClose} className="text-slate-400 hover:text-white w-8 h-8 flex items-center justify-center text-xl">
          ×
        </button>
      </div>

      {/* 都市フィルター（クリックで地図をハイライト） */}
      {hasCities && (
        <div className="flex gap-2 px-3 py-2 overflow-x-auto border-b border-slate-700/50 flex-shrink-0" style={{ scrollbarWidth: 'none' }}>
          <button
            onClick={handleAllClick}
            className={`flex-shrink-0 px-3 py-1 rounded-full text-xs font-medium transition-colors ${
              selectedCity === null ? 'bg-blue-600 text-white' : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
            }`}
          >
            すべて
          </button>
          {cityKeys.map((key) => (
            <button
              key={key}
              onClick={() => handleCityClick(key)}
              className={`flex-shrink-0 px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                selectedCity === key ? 'bg-amber-500 text-white' : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
              }`}
            >
              {cityGroups[key].label}
              <span className="ml-1 opacity-70">({cityGroups[key].photos.length})</span>
            </button>
          ))}
        </div>
      )}

      {/* フォトリスト（縦並び・写真右に日時と場所） */}
      {displayedPhotos.length === 0 ? (
        <div className="flex-1 flex items-center justify-center text-slate-500 text-sm">
          写真がありません
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto divide-y divide-slate-700/50">
          {displayedPhotos.map((photo) => (
            <div key={photo.id} className="p-2 relative group">
              <div className="flex gap-2 items-center">
                <img
                  src={photo.dataUrl}
                  alt={photo.filename}
                  className="w-14 h-14 object-cover rounded flex-shrink-0 cursor-pointer"
                  onClick={() => setEnlargedIndex(displayedPhotos.indexOf(photo))}
                />
                <div className="flex-1 min-w-0">
                  <p className="text-white text-xs font-medium truncate">
                    {selectedCity ? (photo.city ?? photo.state ?? '—') : (photo.state ?? photo.city ?? '—')}
                  </p>
                  <p className="text-slate-400 text-xs mt-0.5">
                    {photo.takenAt ? formatDateTime(photo.takenAt) : '—'}
                  </p>
                </div>
                {deletingPhotoId === photo.id ? (
                  <div className="flex-shrink-0 flex flex-col items-end gap-1">
                    <button
                      onClick={() => { onRemovePhoto(photo.id); setDeletingPhotoId(null) }}
                      className="text-[10px] bg-red-600 text-white px-2 py-0.5 rounded"
                    >削除</button>
                    <button
                      onClick={() => setDeletingPhotoId(null)}
                      className="text-[10px] text-slate-400"
                    >戻す</button>
                  </div>
                ) : (
                  <button
                    onClick={() => setDeletingPhotoId(photo.id)}
                    className="w-5 h-5 rounded-full bg-black/60 hover:bg-red-600 text-white text-xs flex items-center justify-center opacity-30 group-hover:opacity-100 transition-opacity flex-shrink-0"
                  >✕</button>
                )}
              </div>
              {/* コメント（日記） */}
              {onUpdateComment && (
                editingCommentId === photo.id ? (
                  <textarea
                    autoFocus
                    defaultValue={photo.comment ?? ''}
                    onBlur={e => { onUpdateComment(photo.id, e.target.value); setEditingCommentId(null) }}
                    className="mt-1.5 w-full bg-slate-700 text-white text-xs rounded px-2 py-1.5 resize-none outline-none focus:ring-1 focus:ring-blue-500"
                    rows={3}
                    placeholder="コメントを入力..."
                  />
                ) : (
                  <p
                    onClick={() => setEditingCommentId(photo.id)}
                    className={`mt-1.5 text-xs px-1 cursor-pointer rounded ${photo.comment ? 'text-slate-300' : 'text-slate-600 hover:text-slate-400'}`}
                  >
                    {photo.comment ?? '+ コメントを追加'}
                  </p>
                )
              )}
            </div>
          ))}
        </div>
      )}
    </div>
    </>
  )
}
