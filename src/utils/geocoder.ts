export interface LocationInfo {
  code: string        // ISO alpha-2 (例: "JP")
  name: string        // 国名
  state?: string      // 都道府県・州名
  stateCode?: string  // ISO 3166-2 コード (例: "JP-01")
  city?: string       // 市区町村
  lat?: number
  lon?: number
}

const reverseCache = new Map<string, LocationInfo>()
const forwardCache = new Map<string, LocationInfo | null>()

function parseAddr(addr: Record<string, string>): LocationInfo | null {
  const code = addr.country_code?.toUpperCase()
  const name = addr.country
  if (!code || !name) return null
  const state = addr.state ?? addr.province ?? addr.region ?? addr.county ?? undefined
  const stateCode: string | undefined =
    addr['ISO3166-2-lvl4'] ??
    addr['ISO3166-2-lvl3'] ??
    addr['ISO3166-2-lvl5'] ??
    addr['ISO3166-2-lvl6'] ??
    undefined
  // city: 都市レベルを優先。東京のように city==state（"東京都"）になる場合は区（suburb）を使用
  let city = addr.city ?? addr.town ?? addr.village ?? addr.municipality ?? undefined
  if (!city || city === state) {
    city = addr.suburb ?? addr.city_district ?? addr.borough ?? city ?? undefined
  }
  return { code, name, state, stateCode, city }
}

// GPS座標 → 場所情報
export async function reverseGeocode(lat: number, lon: number): Promise<LocationInfo | null> {
  const key = `${lat.toFixed(2)},${lon.toFixed(2)}`
  if (reverseCache.has(key)) return reverseCache.get(key)!
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lon}&format=json&zoom=14`
    const res = await fetch(url, {
      headers: { 'Accept-Language': 'ja,en', 'User-Agent': 'TravelMapApp/1.0' },
    })
    if (!res.ok) return null
    const json = await res.json()
    const info = parseAddr(json.address ?? {})
    if (info) {
      info.lat = parseFloat(json.lat)
      info.lon = parseFloat(json.lon)
      reverseCache.set(key, info)
    }
    return info
  } catch {
    return null
  }
}

// テキスト検索 → 場所情報
export async function forwardGeocode(query: string): Promise<LocationInfo[]> {
  const key = query.toLowerCase().trim()
  if (forwardCache.has(key)) {
    const cached = forwardCache.get(key)
    return cached ? [cached] : []
  }
  try {
    const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query)}&format=json&limit=5&addressdetails=1`
    const res = await fetch(url, {
      headers: { 'Accept-Language': 'ja,en', 'User-Agent': 'TravelMapApp/1.0' },
    })
    if (!res.ok) return []
    const results = await res.json()
    const infos: LocationInfo[] = []
    for (const r of results) {
      const info = parseAddr(r.address ?? {})
      if (info) {
        info.lat = parseFloat(r.lat)
        info.lon = parseFloat(r.lon)
        infos.push(info)
      }
    }
    forwardCache.set(key, infos[0] ?? null)
    return infos
  } catch {
    return []
  }
}
