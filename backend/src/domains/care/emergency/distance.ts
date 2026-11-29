export type Coordinates = { latitude: number; longitude: number };

export function firstKnownLocation(...places: ({ latitude: number | null; longitude: number | null } | null | undefined)[]): Coordinates | undefined {
  for (const place of places) {
    if (place?.latitude != null && place.longitude != null) return { latitude: place.latitude, longitude: place.longitude };
  }
  return undefined;
}

export function distanceKm(from: Coordinates, to: Coordinates) {
  const radians = Math.PI / 180;
  const lat = (to.latitude - from.latitude) * radians;
  const lon = (to.longitude - from.longitude) * radians;
  const a = Math.sin(lat / 2) ** 2 + Math.cos(from.latitude * radians) * Math.cos(to.latitude * radians) * Math.sin(lon / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(Math.min(1, a)));
}
