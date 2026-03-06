import { useState, useEffect, useMemo, useRef } from 'react'
import { MapContainer, TileLayer, useMap } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { TravelPhoto } from '../types'

const CARTO_ATTR  = '&copy; <a href="https://openstreetmap.org">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>'
const OSM_ATTR    = '&copy; <a href="https://openstreetmap.org">OpenStreetMap</a> contributors'
const ESRI_ATTR   = 'Tiles &copy; Esri &mdash; Source: Esri, USGS, AEX, GeoEye, Getmapping, IGN, IGP'
const TOPO_ATTR   = 'Map data: &copy; OpenStreetMap contributors | Map style: &copy; <a href="https://opentopomap.org">OpenTopoMap</a> (CC-BY-SA)'
const COUNTRIES_URL = 'https://cdn.jsdelivr.net/gh/datasets/geo-countries@master/data/countries.geojson'
const STATE_POLYGON_KEY = 'travel_state_polygons_v1'
const STATE_NAMES_KEY = 'travel_state_names_v1'

const TILE_STYLES = [
  { id: 'dark',      label: 'ダーク',  url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',                                              attr: CARTO_ATTR, bg: '#0f172a' },
  { id: 'light',     label: 'ライト',  url: 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png',                                             attr: CARTO_ATTR, bg: '#f1f5f9' },
  { id: 'voyager',   label: 'カラー',  url: 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png',                                   attr: CARTO_ATTR, bg: '#e8e8e8' },
  { id: 'satellite', label: '衛星',   url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',               attr: ESRI_ATTR,  bg: '#000' },
  { id: 'topo',      label: '地形',   url: 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',                                                            attr: TOPO_ATTR,  bg: '#e8e8e8' },
  { id: 'osm',       label: '標準',   url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',                                                          attr: OSM_ATTR,   bg: '#e8e8e8' },
] as const

const CODE_OVERRIDES: Record<string, string> = {
  'CN-TW': 'TW',
}

function getIsoCode(feature: any): string {
  const props = feature?.properties ?? {}
  const candidates = [props['ISO3166-1-Alpha-2'], props['ISO_A2'], props['ISO_A2_EH']]
  const raw = candidates.find(c => c && c !== '-99' && c !== '-1') ?? ''
  return CODE_OVERRIDES[raw] ?? raw
}

function getCountryStyle(feature: any, visitedSet: Set<string>, selectedCountry: string | null, selectedRegionCountryCode?: string | null) {
  const code: string = getIsoCode(feature)
  const isVisited = visitedSet.has(code)
  const isSelected = code === selectedCountry || (!!selectedRegionCountryCode && code === selectedRegionCountryCode)
  if (isSelected) {
    return { fillColor: '#f59e0b', fillOpacity: 0.6, color: '#f59e0b', weight: 0, opacity: 0 }
  }
  return {
    fillColor: isVisited ? '#22c55e' : '#1e293b',
    fillOpacity: isVisited ? 0.45 : 0.15,
    color: isVisited ? '#16a34a' : '#334155',
    weight: isVisited ? 1.5 : 0,
    opacity: 1,
  }
}

function CountriesLayer({ geo, visitedSet, selectedCountry, selectedRegionCountryCode, onCountryClick }: {
  geo: any
  visitedSet: Set<string>
  selectedCountry: string | null
  selectedRegionCountryCode?: string | null
  onCountryClick: (code: string, name: string) => void
}) {
  const map = useMap()
  const layerRef = useRef<L.GeoJSON | null>(null)
  const layersByCodeRef = useRef<Map<string, L.Path>>(new Map())
  const onClickRef = useRef(onCountryClick)
  const prevSelectedRef = useRef<string | null>(null)
  const prevRegionCodeRef = useRef<string | null | undefined>(null)
  useEffect(() => { onClickRef.current = onCountryClick })

  useEffect(() => {
    if (!geo) return
    if (layerRef.current) { map.removeLayer(layerRef.current); layerRef.current = null }
    layersByCodeRef.current.clear()

    layerRef.current = L.geoJSON(geo, {
      style: (f) => getCountryStyle(f, visitedSet, selectedCountry, selectedRegionCountryCode),
      onEachFeature: (feature, layer) => {
        const code: string = getIsoCode(feature)
        const name: string = feature.properties?.name ?? feature.properties?.ADMIN ?? ''
        if (code) layersByCodeRef.current.set(code, layer as unknown as L.Path)
        layer.on('click', () => { if (code) onClickRef.current(code, name) })
        if (name) (layer as any).bindTooltip(name, { sticky: true })
      },
    }).addTo(map)

    prevSelectedRef.current = selectedCountry ?? null
    prevRegionCodeRef.current = selectedRegionCountryCode

    return () => { if (layerRef.current) { map.removeLayer(layerRef.current); layerRef.current = null } }
  }, [map, geo, visitedSet]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const byCode = layersByCodeRef.current
    if (byCode.size === 0) return

    // 変更が必要なコードだけ更新（旧選択 + 新選択の最大4コード）
    const codesToUpdate = new Set<string>()
    ;[prevSelectedRef.current, selectedCountry, prevRegionCodeRef.current ?? null, selectedRegionCountryCode ?? null]
      .forEach(c => { if (c) codesToUpdate.add(c) })

    codesToUpdate.forEach(code => {
      const layer = byCode.get(code)
      if (!layer) return
      const feature = (layer as any).feature
      if (feature) layer.setStyle(getCountryStyle(feature, visitedSet, selectedCountry, selectedRegionCountryCode))
    })

    prevSelectedRef.current = selectedCountry ?? null
    prevRegionCodeRef.current = selectedRegionCountryCode
  }, [selectedCountry, selectedRegionCountryCode, visitedSet])

  return null
}

function getRegionStyle(key: string, selectedRegionKey: string | null | undefined) {
  const isSelected = key === selectedRegionKey
  return {
    fillColor: '#0b88f5',
    fillOpacity: 0.3,
    // color: isSelected ? '#ffffff' : '#0b88f5',
    weight: isSelected ? 2.5 : 2,
    opacity: 1,
  }
}

function StatePolygonsLayer({ polygons, stateNames, onRegionClick, selectedRegionKey }: {
  polygons: Map<string, any>
  stateNames: Map<string, string>
  onRegionClick: (key: string, name: string) => void
  selectedRegionKey?: string | null
}) {
  const map = useMap()
  const layerRef = useRef<L.GeoJSON | null>(null)
  const subLayersRef = useRef<Map<string, L.Path>>(new Map())
  const onClickRef = useRef(onRegionClick)
  const selectedKeyRef = useRef(selectedRegionKey)
  const stateNamesRef = useRef(stateNames)
  useEffect(() => { onClickRef.current = onRegionClick })
  useEffect(() => { selectedKeyRef.current = selectedRegionKey })
  useEffect(() => { stateNamesRef.current = stateNames })

  // 地域ポリゴン専用ペイン（国ポリゴンより前面に表示・クリック優先）
  useEffect(() => {
    if (!map.getPane('regionPane')) {
      map.createPane('regionPane')
      const pane = map.getPane('regionPane')!
      pane.style.zIndex = '450'
    }
  }, [map])

  useEffect(() => {
    if (layerRef.current) { map.removeLayer(layerRef.current); layerRef.current = null }
    subLayersRef.current.clear()
    if (polygons.size === 0) return

    const features = Array.from(polygons.entries()).map(([key, geometry]) => ({
      type: 'Feature' as const,
      geometry,
      properties: { _key: key },
    }))

    layerRef.current = L.geoJSON(
      features as any,
      {
        pane: 'regionPane',
        style: (feature) => {
          const key = feature?.properties?._key ?? ''
          return getRegionStyle(key, selectedKeyRef.current)
        },
        onEachFeature: (feature, layer) => {
          const key: string = feature.properties?._key ?? ''
          if (key) subLayersRef.current.set(key, layer as unknown as L.Path)
          layer.on('click', (e) => {
            L.DomEvent.stopPropagation(e)
            if (key) onClickRef.current(key, stateNamesRef.current.get(key) ?? '')
          })
        },
      }
    ).addTo(map)

    return () => {
      if (layerRef.current) { map.removeLayer(layerRef.current); layerRef.current = null }
      subLayersRef.current.clear()
    }
  }, [map, polygons]) // eslint-disable-line react-hooks/exhaustive-deps

  // selectedRegionKey が変わったら直接サブレイヤーのスタイルを更新
  useEffect(() => {
    subLayersRef.current.forEach((layer, key) => {
      layer.setStyle(getRegionStyle(key, selectedRegionKey))
    })
  }, [selectedRegionKey])

  // 選択地域の白いボーダーを最前面ペインに描画
  const borderLayerRef = useRef<L.GeoJSON | null>(null)
  useEffect(() => {
    if (borderLayerRef.current) { map.removeLayer(borderLayerRef.current); borderLayerRef.current = null }
    if (!selectedRegionKey) return
    const geometry = polygons.get(selectedRegionKey)
    if (!geometry) return

    if (!map.getPane('regionBorderPane')) {
      map.createPane('regionBorderPane')
      const pane = map.getPane('regionBorderPane')!
      pane.style.zIndex = '500'
      pane.style.pointerEvents = 'none' // クリックは下のレイヤーに通す
    }

    borderLayerRef.current = L.geoJSON(
      { type: 'Feature', geometry, properties: {} } as any,
      {
        pane: 'regionBorderPane',
        style: { fillOpacity: 0, color: '#ffffff', weight: 3, opacity: 1 },
      }
    ).addTo(map)

    return () => { if (borderLayerRef.current) { map.removeLayer(borderLayerRef.current); borderLayerRef.current = null } }
  }, [map, polygons, selectedRegionKey])

  return null
}


interface Props {
  visitedCountries: string[]
  selectedCountry: string | null
  selectedRegionKey: string | null
  selectedRegionCountryCode?: string | null
  photos: TravelPhoto[]
  onCountryClick: (code: string, name: string) => void
  onRegionClick: (key: string, name: string) => void
}

function loadStoredPolygons(): Map<string, any> {
  try {
    const stored = localStorage.getItem(STATE_POLYGON_KEY)
    if (stored) return new Map(JSON.parse(stored))
  } catch {}
  return new Map()
}

function loadStoredNames(): Map<string, string> {
  try {
    const stored = localStorage.getItem(STATE_NAMES_KEY)
    if (stored) return new Map(JSON.parse(stored))
  } catch {}
  return new Map()
}

export default function WorldMap({ visitedCountries, selectedCountry, selectedRegionKey, selectedRegionCountryCode, photos, onCountryClick, onRegionClick }: Props) {
  const [countriesGeo, setCountriesGeo] = useState<any>(null)
  const [statePolygons, setStatePolygons] = useState<Map<string, any>>(loadStoredPolygons)
  const [stateNames, setStateNames] = useState<Map<string, string>>(loadStoredNames)
  const [fetchingStates, setFetchingStates] = useState(false)
  const [tileId, setTileId] = useState<string>('dark')

  const scheduledKeys = useRef<Set<string>>(new Set(loadStoredPolygons().keys()))
  const visitedSet = useMemo(() => new Set(visitedCountries), [visitedCountries])
  const tile = TILE_STYLES.find(t => t.id === tileId) ?? TILE_STYLES[0]

  useEffect(() => {
    fetch(COUNTRIES_URL).then((r) => r.json()).then(setCountriesGeo)
  }, [])

  useEffect(() => {
    // 写真が使用しているキーを収集
    const activeKeys = new Set<string>()
    for (const photo of photos) {
      if (photo.lat == null || photo.lon == null) continue
      activeKeys.add(photo.stateCode ?? `${photo.lat.toFixed(1)},${photo.lon.toFixed(1)}`)
    }

    // 孤立ポリゴン（対応写真がなくなったキー）を削除
    const basePolygons = loadStoredPolygons()
    const baseNames = loadStoredNames()
    let orphanFound = false
    for (const key of Array.from(basePolygons.keys())) {
      if (!activeKeys.has(key)) {
        basePolygons.delete(key)
        baseNames.delete(key)
        scheduledKeys.current.delete(key)
        orphanFound = true
      }
    }
    if (orphanFound) {
      setStatePolygons(new Map(basePolygons))
      setStateNames(new Map(baseNames))
      try {
        localStorage.setItem(STATE_POLYGON_KEY, JSON.stringify(Array.from(basePolygons.entries())))
        localStorage.setItem(STATE_NAMES_KEY, JSON.stringify(Array.from(baseNames.entries())))
      } catch {}
    }

    // 新規写真の地域ポリゴンを取得
    const toFetch: Array<{ key: string; lat: number; lon: number }> = []
    for (const photo of photos) {
      if (photo.lat == null || photo.lon == null) continue
      const key = photo.stateCode ?? `${photo.lat.toFixed(1)},${photo.lon.toFixed(1)}`
      if (scheduledKeys.current.has(key)) continue
      scheduledKeys.current.add(key)
      toFetch.push({ key, lat: photo.lat, lon: photo.lon })
    }

    if (toFetch.length === 0) return
    setFetchingStates(true)

    const fetchAll = async () => {
      const updated = new Map(basePolygons)
      const updatedNames = new Map(baseNames)

      for (const { key, lat, lon } of toFetch) {
        try {
          const url = `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lon}&format=json&zoom=5&polygon_geojson=1`
          const res = await fetch(url, {
            headers: { 'Accept-Language': 'ja,en', 'User-Agent': 'TravelMapApp/1.0' },
          })
          const data = await res.json()
          if (data.geojson) updated.set(key, data.geojson)
          // 都道府県・州名を保存
          const regionName: string = data.address?.state ?? data.address?.province ?? data.address?.region ?? data.address?.county ?? ''
          if (regionName) updatedNames.set(key, regionName)
          await new Promise(r => setTimeout(r, 1200))
        } catch {
          scheduledKeys.current.delete(key)
        }
      }

      setStatePolygons(new Map(updated))
      setStateNames(new Map(updatedNames))
      try {
        localStorage.setItem(STATE_POLYGON_KEY, JSON.stringify(Array.from(updated.entries())))
        localStorage.setItem(STATE_NAMES_KEY, JSON.stringify(Array.from(updatedNames.entries())))
      } catch {}
      setFetchingStates(false)
    }

    fetchAll()
  }, [photos]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div style={{ height: '100%', width: '100%' }} className="overflow-hidden relative">
      {fetchingStates && (
        <div className="absolute top-2 left-1/2 -translate-x-1/2 z-[1000] bg-slate-800/90 text-white text-xs px-3 py-1.5 rounded-full pointer-events-none">
          地域データ取得中...
        </div>
      )}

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

        {countriesGeo && (
          <CountriesLayer
            geo={countriesGeo}
            visitedSet={visitedSet}
            selectedCountry={selectedCountry}
            selectedRegionCountryCode={selectedRegionCountryCode}
            onCountryClick={onCountryClick}
          />
        )}

        {statePolygons.size > 0 && (
          <StatePolygonsLayer polygons={statePolygons} stateNames={stateNames} onRegionClick={onRegionClick} selectedRegionKey={selectedRegionKey} />
        )}

      </MapContainer>

      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-[1000] flex gap-3 bg-slate-900/80 backdrop-blur px-3 py-1.5 rounded-full text-xs text-slate-400 pointer-events-none">
        <span><span className="text-green-400">●</span> 訪問国</span>
        <span><span className="text-amber-400">●</span> 訪問地域</span>
        <span>ピンチでズーム</span>
      </div>
    </div>
  )
}
