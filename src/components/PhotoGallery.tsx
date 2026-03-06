import { useState } from 'react'
import { TravelPhoto } from '../types'

interface Props {
  photos: TravelPhoto[]
  onCountryClick: (code: string, name: string) => void
  onPhotoClick?: (photo: TravelPhoto) => void
}

type CityGroup = { label: string; photos: TravelPhoto[] }
type CountryGroup = { name: string; cities: Record<string, CityGroup> }

export default function PhotoGallery({ photos, onCountryClick, onPhotoClick }: Props) {
  const [expandedCountries, setExpandedCountries] = useState<Set<string>>(new Set())

  // 国 > 都市でグループ化
  const groups = photos.reduce<Record<string, CountryGroup>>((acc, p) => {
    if (!acc[p.countryCode]) acc[p.countryCode] = { name: p.countryName, cities: {} }
    // 都市ラベル: city > state > "その他"
    const cityKey = p.city ?? p.state ?? '__other__'
    const cityLabel = p.city ?? p.state ?? 'その他'
    if (!acc[p.countryCode].cities[cityKey]) {
      acc[p.countryCode].cities[cityKey] = { label: cityLabel, photos: [] }
    }
    acc[p.countryCode].cities[cityKey].photos.push(p)
    return acc
  }, {})

  if (Object.keys(groups).length === 0) {
    return (
      <div className="text-center text-slate-500 py-12 text-sm">
        <div className="text-4xl mb-3">📍</div>
        写真をアップロードすると<br />国・都市別に表示されます
      </div>
    )
  }

  const toggleCountry = (code: string) => {
    setExpandedCountries((prev) => {
      const next = new Set(prev)
      if (next.has(code)) next.delete(code)
      else next.add(code)
      return next
    })
  }

  return (
    <div className="space-y-2">
      {Object.entries(groups).map(([code, { name, cities }]) => {
        const totalPhotos = Object.values(cities).reduce((s, c) => s + c.photos.length, 0)
        const cityCount = Object.keys(cities).length
        const isExpanded = expandedCountries.has(code)

        return (
          <div key={code} className="bg-slate-700/50 rounded-xl overflow-hidden">
            {/* 国ヘッダー */}
            <div className="flex items-center justify-between px-4 py-3">
              <button
                onClick={() => onCountryClick(code, name)}
                className="flex items-center gap-2 flex-1 text-left"
              >
                <span className="w-2 h-2 rounded-full bg-green-400 flex-shrink-0" />
                <span className="text-white font-semibold text-sm">{name}</span>
                <span className="text-slate-400 text-xs">
                  {cityCount > 1 ? `${cityCount}都市 · ` : ''}{totalPhotos}枚
                </span>
              </button>
              <button
                onClick={() => toggleCountry(code)}
                className="text-slate-400 hover:text-white transition-colors p-1 text-sm"
              >
                {isExpanded ? '▲' : '▼'}
              </button>
            </div>

            {/* 都市別リスト（展開時） */}
            {isExpanded && (
              <div className="border-t border-slate-600 divide-y divide-slate-600/50">
                {Object.entries(cities).map(([cityKey, { label, photos: cityPhotos }]) => (
                  <div key={cityKey} className="px-4 py-3">
                    <div className="flex items-center gap-2 mb-2">
                      <span className="text-slate-400 text-xs">📍</span>
                      <span className="text-slate-300 text-sm font-medium">{label}</span>
                      <span className="text-slate-500 text-xs">{cityPhotos.length}枚</span>
                    </div>
                    <div className="flex gap-2 overflow-x-auto pb-1">
                      {cityPhotos.map((photo) => (
                        <div
                          key={photo.id}
                          onClick={() => onPhotoClick?.(photo)}
                          className="flex-shrink-0 w-16 h-16 rounded-lg overflow-hidden cursor-pointer active:opacity-70 transition-opacity"
                        >
                          <img src={photo.dataUrl} alt={photo.filename} className="w-full h-full object-cover" />
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* 折りたたみ時のサムネイル */}
            {!isExpanded && (
              <div className="flex gap-1.5 px-4 pb-3 overflow-x-auto">
                {Object.values(cities).flatMap(c => c.photos).slice(0, 6).map((photo) => (
                  <div
                    key={photo.id}
                    onClick={() => onPhotoClick?.(photo)}
                    className="flex-shrink-0 w-14 h-14 rounded-lg overflow-hidden cursor-pointer active:opacity-70"
                  >
                    <img src={photo.dataUrl} alt={photo.filename} className="w-full h-full object-cover" />
                  </div>
                ))}
                {totalPhotos > 6 && (
                  <div
                    onClick={() => toggleCountry(code)}
                    className="flex-shrink-0 w-14 h-14 rounded-lg bg-slate-600 flex items-center justify-center cursor-pointer"
                  >
                    <span className="text-slate-300 text-xs">+{totalPhotos - 6}</span>
                  </div>
                )}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
