import { NextResponse } from 'next/server'
import { fetchWeatherForCoords } from '../../../lib/weather'

export async function GET(request: Request) {
  const url = new URL(request.url)
  const lat = Number(url.searchParams.get('lat'))
  const lon = Number(url.searchParams.get('lon'))

  if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
    return NextResponse.json({ error: 'Valid lat and lon coordinates are required' }, { status: 400 })
  }

  try {
    const data = await fetchWeatherForCoords(lat, lon)
    return NextResponse.json({ data })
  } catch {
    // Keep the bedside display available even when the upstream weather provider is unavailable.
    const fallback = {
      current: { temp: 27, weather: [{ id: 801, main: 'Clouds', description: 'partly cloudy' }] },
      daily: [{ temp: { max: 30, min: 24 }, weather: [{ main: 'Clouds' }] }],
    }
    return NextResponse.json({ data: fallback, fallback: true })
  }
}
