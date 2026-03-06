export interface TravelPhoto {
  id: string
  dataUrl: string
  filename: string
  countryCode: string   // ISO alpha-2 (例: "JP")
  countryName: string   // 例: "Japan"
  state?: string        // 例: "北海道", "Tokyo"
  stateCode?: string    // ISO 3166-2 (例: "JP-01" = 北海道)
  city?: string         // 例: "Shinjuku", "Kyoto"
  lat?: number
  lon?: number
  takenAt?: string
  uploadedAt: string
  comment?: string      // 日記コメント
}
