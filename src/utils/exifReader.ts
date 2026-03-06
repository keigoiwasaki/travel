import exifr from 'exifr'

export interface GpsResult {
  lat: number
  lon: number
  takenAt?: string
}

export async function extractGps(file: File): Promise<GpsResult | null> {
  try {
    const data = await exifr.parse(file, { gps: true })
    if (!data?.latitude || !data?.longitude) return null
    return {
      lat: data.latitude,
      lon: data.longitude,
      takenAt: data.DateTimeOriginal?.toISOString(),
    }
  } catch {
    return null
  }
}
