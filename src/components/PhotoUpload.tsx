import { useRef, useState, DragEvent, ChangeEvent } from 'react'
import { extractGps } from '../utils/exifReader'
import { reverseGeocode, forwardGeocode, LocationInfo } from '../utils/geocoder'
import { TravelPhoto } from '../types'

interface Props {
  onAdd: (photo: TravelPhoto) => void
}

interface PendingPhoto {
  dataUrl: string
  filename: string
}

function makePhoto(dataUrl: string, filename: string, loc: LocationInfo | null, gps: { lat: number; lon: number; takenAt?: string } | null): TravelPhoto {
  return {
    id: crypto.randomUUID(),
    dataUrl,
    filename,
    countryCode: loc?.code ?? 'XX',
    countryName: loc?.name ?? '不明',
    state: loc?.state,
    stateCode: loc?.stateCode,
    city: loc?.city,
    lat: gps?.lat ?? loc?.lat,
    lon: gps?.lon ?? loc?.lon,
    takenAt: gps?.takenAt,
    uploadedAt: new Date().toISOString(),
  }
}

export default function PhotoUpload({ onAdd }: Props) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const [processing, setProcessing] = useState(false)

  // 場所検索用
  const [pendingPhoto, setPendingPhoto] = useState<PendingPhoto | null>(null)
  const [query, setQuery] = useState('')
  const [searching, setSearching] = useState(false)
  const [searchResults, setSearchResults] = useState<LocationInfo[]>([])
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null)

  const showMsg = (text: string, ok: boolean) => {
    setMessage({ text, ok })
    if (ok) setTimeout(() => setMessage(null), 4000)
  }

  const processFile = async (file: File) => {
    if (!file.type.startsWith('image/')) return
    setProcessing(true)
    showMsg(`処理中: ${file.name}`, true)

    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(reader.result as string)
        reader.onerror = reject
        reader.readAsDataURL(file)
      })

      const gps = await extractGps(file)

      if (gps) {
        showMsg('位置情報を解析中...', true)
        const loc = await reverseGeocode(gps.lat, gps.lon)
        const photo = makePhoto(dataUrl, file.name, loc, gps)
        onAdd(photo)
        const place = [loc?.city, loc?.state, loc?.name].filter(Boolean).join(', ') || '不明'
        showMsg(`✅ 追加: ${place}`, true)
      } else {
        // GPS なし → 手動検索モードへ
        setPendingPhoto({ dataUrl, filename: file.name })
        setQuery('')
        setSearchResults([])
        showMsg('📍 GPS情報がありません。場所を入力してください。', false)
      }
    } catch {
      showMsg('❌ エラーが発生しました', false)
    } finally {
      setProcessing(false)
    }
  }

  const handleSearch = async () => {
    if (!query.trim()) return
    setSearching(true)
    setSearchResults([])
    const results = await forwardGeocode(query)
    setSearchResults(results)
    if (results.length === 0) showMsg('見つかりませんでした。別のキーワードをお試しください。', false)
    setSearching(false)
  }

  const handleSelectLocation = (loc: LocationInfo) => {
    if (!pendingPhoto) return
    const photo = makePhoto(pendingPhoto.dataUrl, pendingPhoto.filename, loc, null)
    onAdd(photo)
    const place = [loc.city, loc.state, loc.name].filter(Boolean).join(', ')
    showMsg(`✅ 追加: ${place}`, true)
    setPendingPhoto(null)
    setQuery('')
    setSearchResults([])
  }

  const handleSkip = () => {
    if (!pendingPhoto) return
    const photo = makePhoto(pendingPhoto.dataUrl, pendingPhoto.filename, null, null)
    onAdd(photo)
    showMsg('📷 場所なしで追加しました', true)
    setPendingPhoto(null)
    setQuery('')
    setSearchResults([])
  }

  const handleFiles = async (files: FileList | null) => {
    if (!files) return
    for (const file of Array.from(files)) {
      await processFile(file)
    }
  }

  const handleDrop = (e: DragEvent) => {
    e.preventDefault()
    setDragging(false)
    handleFiles(e.dataTransfer.files)
  }

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    handleFiles(e.target.files)
    e.target.value = ''
  }

  // 場所検索パネル（GPS なし時）
  if (pendingPhoto) {
    return (
      <div className="w-full space-y-3">
        <div className="bg-slate-800 rounded-xl p-4">
          <div className="flex gap-3 mb-3 items-start">
            <img src={pendingPhoto.dataUrl} alt={pendingPhoto.filename} className="w-20 h-20 object-cover rounded-lg flex-shrink-0" />
            <div>
              <p className="text-slate-300 text-sm font-medium leading-tight">{pendingPhoto.filename}</p>
              <p className="text-amber-400 text-xs mt-1">GPS情報がありません。<br />この写真はどこで撮りましたか？</p>
            </div>
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
              placeholder="都市名・国名を入力（例: 北海道、Paris、New York）"
              className="flex-1 bg-slate-700 text-white text-sm rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-blue-500 placeholder-slate-500"
              autoFocus
            />
            <button
              onClick={handleSearch}
              disabled={searching || !query.trim()}
              className="bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm px-4 py-2 rounded-lg transition-colors"
            >
              {searching ? '...' : '検索'}
            </button>
          </div>

          {searchResults.length > 0 && (
            <div className="mt-2 space-y-1">
              {searchResults.map((loc, i) => {
                const place = [loc.city, loc.state, loc.name].filter(Boolean).join(', ')
                return (
                  <button
                    key={i}
                    onClick={() => handleSelectLocation(loc)}
                    className="w-full text-left bg-slate-700 hover:bg-slate-600 text-slate-200 text-sm px-3 py-2 rounded-lg transition-colors"
                  >
                    📍 {place}
                  </button>
                )
              })}
            </div>
          )}

          <button
            onClick={handleSkip}
            className="mt-3 text-slate-500 text-xs hover:text-slate-400 transition-colors"
          >
            場所なしで追加する
          </button>
        </div>

        {message && (
          <p className={`text-center text-sm ${message.ok ? 'text-slate-400' : 'text-amber-400'}`}>
            {message.text}
          </p>
        )}
      </div>
    )
  }

  return (
    <div className="w-full">
      <div
        onClick={() => !processing && inputRef.current?.click()}
        onDrop={handleDrop}
        onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
        onDragLeave={() => setDragging(false)}
        className={`
          border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-colors
          ${dragging ? 'border-blue-400 bg-blue-900/20' : 'border-slate-600 hover:border-slate-400'}
          ${processing ? 'opacity-50 pointer-events-none' : ''}
        `}
      >
        <div className="text-3xl mb-2">📷</div>
        <p className="text-slate-300 text-sm">
          写真をドラッグ&ドロップ<br />
          <span className="text-blue-400">またはタップして選択</span>
        </p>
        <p className="text-slate-500 text-xs mt-1">GPS情報がない写真は場所を手動で設定できます</p>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={handleChange}
      />
      {message && (
        <p className={`text-center text-sm mt-2 ${message.ok ? 'text-slate-400' : 'text-amber-400'}`}>
          {message.text}
        </p>
      )}
    </div>
  )
}
