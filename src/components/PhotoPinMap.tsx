import { useEffect, useRef, useState } from 'react'
import { MapContainer, TileLayer, useMap } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { TravelPhoto } from '../types'

const CARTO_ATTR  = '&copy; <a href="https://openstreetmap.org">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>'
const OSM_ATTR    = '&copy; <a href="https://openstreetmap.org">OpenStreetMap</a> contributors'
const ESRI_ATTR   = 'Tiles &copy; Esri &mdash; Source: Esri, USGS, AEX, GeoEye, Getmapping, IGN, IGP'
const TOPO_ATTR   = 'Map data: &copy; OpenStreetMap contributors | Map style: &copy; <a href="https://opentopomap.org">OpenTopoMap</a> (CC-BY-SA)'

const TILE_STYLES = [
  { id: 'dark',      label: 'ダーク',  url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',                                              attr: CARTO_ATTR, bg: '#0f172a' },
  { id: 'light',     label: 'ライト',  url: 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png',                                             attr: CARTO_ATTR, bg: '#f1f5f9' },
  { id: 'voyager',   label: 'カラー',  url: 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png',                                   attr: CARTO_ATTR, bg: '#e8e8e8' },
  { id: 'satellite', label: '衛星',   url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',               attr: ESRI_ATTR,  bg: '#000' },
  { id: 'topo',      label: '地形',   url: 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',                                                            attr: TOPO_ATTR,  bg: '#e8e8e8' },
  { id: 'osm',       label: '標準',   url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',                                                          attr: OSM_ATTR,   bg: '#e8e8e8' },
] as const

function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString('ja-JP', {
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit',
  })
}

const GOOGLE_MAPS_KEY = import.meta.env.VITE_GOOGLE_MAPS_KEY as string | undefined

// ストリートビューモーダル
function StreetViewModal({ lat, lng, onClose }: { lat: number; lng: number; onClose: () => void }) {
  const [loaded, setLoaded] = useState(false)
  const googleUrl    = `https://www.google.com/maps?cbll=${lat},${lng}&layer=c`
  const mapillaryUrl = `https://www.mapillary.com/app/?lat=${lat}&lng=${lng}&z=17`
  const embedUrl     = GOOGLE_MAPS_KEY
    ? `https://www.google.com/maps/embed/v1/streetview?key=${GOOGLE_MAPS_KEY}&location=${lat},${lng}&heading=0&pitch=0&fov=90`
    : null

  return (
    <div
      className="fixed inset-0 z-[950] bg-black/80 flex flex-col items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-slate-900 rounded-2xl overflow-hidden flex flex-col shadow-2xl"
        style={{ height: 'min(75vh, 520px)' }}
        onClick={e => e.stopPropagation()}
      >
        {/* ヘッダー */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-700 flex-shrink-0">
          <div>
            <p className="text-white text-sm font-semibold">ストリートビュー</p>
            <p className="text-slate-500 text-xs">{lat.toFixed(5)}, {lng.toFixed(5)}</p>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white w-8 h-8 flex items-center justify-center text-xl flex-shrink-0"
          >×</button>
        </div>

        {/* コンテンツ */}
        {embedUrl ? (
          /* APIキーあり → iframe で埋め込み表示 */
          <div className="relative flex-1 bg-slate-800">
            {!loaded && (
              <div className="absolute inset-0 flex items-center justify-center">
                <p className="text-slate-500 text-sm">読み込み中...</p>
              </div>
            )}
            <iframe
              src={embedUrl}
              className="w-full h-full"
              style={{ border: 'none', opacity: loaded ? 1 : 0, transition: 'opacity .3s' }}
              onLoad={() => setLoaded(true)}
              title="Street View"
              allow="fullscreen"
            />
          </div>
        ) : (
          /* APIキーなし → 設定案内 */
          <div className="flex-1 flex flex-col items-center justify-center gap-4 p-6 text-center">
            <p className="text-slate-300 text-sm font-medium">API キーを設定するとここに表示されます</p>
            <div className="bg-slate-800 rounded-xl p-4 text-left w-full text-xs text-slate-400 space-y-1.5">
              <p className="text-slate-300 font-medium mb-2">設定手順（無料）</p>
              <p>1. Google Cloud Console でプロジェクト作成</p>
              <p>2. 「Maps Embed API」を有効化</p>
              <p>3. API キーを発行</p>
              <p>4. プロジェクトの <code className="bg-slate-700 px-1 rounded">.env</code> に追記：</p>
              <p className="bg-slate-700 rounded px-2 py-1 font-mono text-slate-200 mt-1">
                VITE_GOOGLE_MAPS_KEY=AIza...
              </p>
            </div>
            <p className="text-slate-600 text-xs">または外部リンクからご確認ください</p>
          </div>
        )}

        {/* フッター：外部リンク */}
        <div className="flex items-center justify-center gap-6 px-4 py-2.5 border-t border-slate-700 flex-shrink-0">
          <a href={googleUrl} target="_blank" rel="noopener"
            className="text-blue-400 text-xs hover:text-blue-300 transition-colors">
            🚶 Google Maps ↗
          </a>
          <a href={mapillaryUrl} target="_blank" rel="noopener"
            className="text-green-400 text-xs hover:text-green-300 transition-colors">
            🏙️ Mapillary ↗
          </a>
        </div>
      </div>
    </div>
  )
}

// 地図タップ → ストリートビューモーダル
function MapClickHandler({ onMapClick }: { onMapClick: (lat: number, lng: number) => void }) {
  const map = useMap()
  const cbRef = useRef(onMapClick)
  useEffect(() => { cbRef.current = onMapClick })

  useEffect(() => {
    const onClick = (e: L.LeafletMouseEvent) => cbRef.current(e.latlng.lat, e.latlng.lng)
    map.on('click', onClick)
    return () => { map.off('click', onClick) }
  }, [map])
  return null
}

// 写真ピン一覧レイヤー（1枚ずつ個別ピン）
function PinsLayer({ photos, onPinClick }: {
  photos: TravelPhoto[]
  onPinClick: (id: string) => void
}) {
  const map = useMap()
  const markersRef = useRef<L.Marker[]>([])
  const onClickRef = useRef(onPinClick)
  useEffect(() => { onClickRef.current = onPinClick })

  useEffect(() => {
    markersRef.current.forEach(m => map.removeLayer(m))
    markersRef.current = []

    for (const photo of photos) {
      if (photo.lat == null || photo.lon == null) continue

      const icon = L.divIcon({
        className: '',
        html: `<div style="width:40px;height:40px;border-radius:50%;border:2.5px solid #fff;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,.7);background:url('${photo.dataUrl}') center/cover no-repeat;cursor:pointer"></div>`,
        iconSize: [40, 40],
        iconAnchor: [20, 20],
      })

      const label = photo.state ?? photo.city ?? photo.countryName
      const marker = L.marker([photo.lat, photo.lon], { icon })
      if (label) marker.bindTooltip(label, { direction: 'top', offset: [0, -20] })
      marker.on('click', (e) => {
        L.DomEvent.stopPropagation(e)
        map.flyTo([photo.lat!, photo.lon!], Math.max(map.getZoom(), 15), { duration: 0.8 })
        onClickRef.current(photo.id)
      })
      marker.addTo(map)
      markersRef.current.push(marker)
    }

    return () => {
      markersRef.current.forEach(m => map.removeLayer(m))
      markersRef.current = []
    }
  }, [map, photos]) // eslint-disable-line react-hooks/exhaustive-deps

  return null
}

interface Props {
  photos: TravelPhoto[]
  onUpdateComment: (id: string, comment: string) => void
}

export default function PhotoPinMap({ photos, onUpdateComment }: Props) {
  const [tileId, setTileId] = useState<string>('dark')
  const [selectedPhotoId, setSelectedPhotoId] = useState<string | null>(null)
  const [enlargedPhotoId, setEnlargedPhotoId] = useState<string | null>(null)
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null)
  const [streetViewPos, setStreetViewPos] = useState<{ lat: number; lng: number } | null>(null)

  const tile = TILE_STYLES.find(t => t.id === tileId) ?? TILE_STYLES[0]
  const photosWithGps = photos.filter(p => p.lat != null && p.lon != null)

  // photos が更新されたときにパネル内の selectedPhoto も最新を参照
  const selectedPhoto = photos.find(p => p.id === selectedPhotoId) ?? null
  const enlargedPhoto = photos.find(p => p.id === enlargedPhotoId) ?? null

  const handleClose = () => {
    setSelectedPhotoId(null)
    setEditingCommentId(null)
  }

  return (
    <div style={{ height: '100%', width: '100%' }} className="overflow-hidden relative">

      {/* タイルスタイル切替 */}
      <div className="absolute top-2 left-2 right-2 z-[1000] flex gap-1 overflow-x-auto" style={{ scrollbarWidth: 'none' }}>
        {TILE_STYLES.map(t => (
          <button
            key={t.id}
            onClick={() => setTileId(t.id)}
            className={`flex-shrink-0 text-xs px-2.5 py-1 rounded-full transition-colors ${
              tileId === t.id
                ? 'bg-blue-500 text-white'
                : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700/80'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <MapContainer
        center={[36.5, 137]}
        zoom={5}
        style={{ height: '100%', width: '100%', background: tile.bg, outline: 'none' }}
        minZoom={2}
        maxZoom={18}
        maxBounds={[[-85.051129, -180], [85.051129, 180]]}
        maxBoundsViscosity={1.0}
      >
        <TileLayer url={tile.url} attribution={tile.attr} noWrap={true} />
        <PinsLayer photos={photosWithGps} onPinClick={setSelectedPhotoId} />
        <MapClickHandler onMapClick={(lat, lng) => setStreetViewPos({ lat, lng })} />
      </MapContainer>

      {/* GPS付き写真がない時のガイド */}
      {photosWithGps.length === 0 && (
        <div className="absolute inset-0 flex items-center justify-center z-[800] pointer-events-none">
          <div className="bg-slate-800/90 text-slate-400 text-sm px-4 py-3 rounded-xl text-center">
            <p>GPS付きの写真を追加すると</p>
            <p>ここにピンが表示されます</p>
          </div>
        </div>
      )}

      {/* 写真詳細パネル */}
      {selectedPhoto && (
        <div className="absolute top-0 right-0 bottom-0 z-[800] w-64 flex flex-col bg-slate-800 border-l border-slate-700 shadow-2xl">
          {/* ヘッダー */}
          <div className="flex items-center justify-between px-3 py-3 border-b border-slate-700 flex-shrink-0">
            <div>
              <h2 className="text-white font-bold text-sm">
                {selectedPhoto.state ?? selectedPhoto.city ?? selectedPhoto.countryName}
              </h2>
              <p className="text-slate-400 text-xs mt-0.5">{selectedPhoto.countryName}</p>
            </div>
            <button
              onClick={handleClose}
              className="text-slate-400 hover:text-white w-7 h-7 flex items-center justify-center text-lg flex-shrink-0"
            >×</button>
          </div>

          {/* 写真（大） */}
          <div className="flex-shrink-0 cursor-pointer" onClick={() => setEnlargedPhotoId(selectedPhoto.id)}>
            <img
              src={selectedPhoto.dataUrl}
              alt={selectedPhoto.filename}
              className="w-full object-cover"
              style={{ maxHeight: '200px' }}
            />
          </div>

          {/* 日時・コメント */}
          <div className="flex-1 overflow-y-auto p-3">
            <p className="text-slate-400 text-xs">
              {selectedPhoto.takenAt ? formatDateTime(selectedPhoto.takenAt) : '—'}
            </p>

            <div className="mt-3">
              <p className="text-slate-500 text-[10px] uppercase tracking-wider mb-1">メモ</p>
              {editingCommentId === selectedPhoto.id ? (
                <textarea
                  autoFocus
                  defaultValue={selectedPhoto.comment ?? ''}
                  onBlur={e => {
                    onUpdateComment(selectedPhoto.id, e.target.value)
                    setEditingCommentId(null)
                  }}
                  className="w-full bg-slate-700 text-white text-xs rounded px-2 py-1.5 resize-none outline-none focus:ring-1 focus:ring-blue-500 min-h-[80px]"
                  placeholder="コメントを入力..."
                />
              ) : (
                <p
                  onClick={() => setEditingCommentId(selectedPhoto.id)}
                  className={`text-xs px-1 py-1 cursor-pointer rounded ${
                    selectedPhoto.comment ? 'text-slate-200' : 'text-slate-600 hover:text-slate-400'
                  }`}
                >
                  {selectedPhoto.comment ?? '+ コメントを追加'}
                </p>
              )}
            </div>

            {/* ストリートビューボタン（GPS座標がある場合） */}
            {selectedPhoto.lat != null && selectedPhoto.lon != null && (
              <button
                onClick={() => setStreetViewPos({ lat: selectedPhoto.lat!, lng: selectedPhoto.lon! })}
                className="mt-3 w-full bg-slate-700 hover:bg-slate-600 text-slate-300 text-xs py-2 rounded-lg transition-colors"
              >
                🚶 この場所のストリートビュー
              </button>
            )}
          </div>
        </div>
      )}

      {/* ストリートビューモーダル */}
      {streetViewPos && (
        <StreetViewModal
          lat={streetViewPos.lat}
          lng={streetViewPos.lng}
          onClose={() => setStreetViewPos(null)}
        />
      )}

      {/* 拡大表示（ライトボックス） */}
      {enlargedPhoto && (
        <div
          className="fixed inset-0 z-[900] bg-black/90 flex items-center justify-center"
          onClick={() => setEnlargedPhotoId(null)}
        >
          <img
            src={enlargedPhoto.dataUrl}
            className="max-w-[90%] max-h-[85vh] object-contain"
            onClick={e => e.stopPropagation()}
          />
          <button
            onClick={() => setEnlargedPhotoId(null)}
            className="absolute top-4 right-4 text-white text-3xl w-10 h-10 flex items-center justify-center"
          >×</button>
        </div>
      )}
    </div>
  )
}
