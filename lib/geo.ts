import zipcodes from "zipcodes";

/** Nearest town to a point (used for "near you" searches). */
export function placeFromCoords(lat: number, lng: number) {
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  const z = zipcodes.lookupByCoords(lat, lng);
  return { zip: z?.zip ?? "", city: z?.city ?? "your area", state: z?.state ?? "", latitude: lat, longitude: lng };
}

export function lookupZip(zip: string) {
  const clean = zip.trim().slice(0, 5);
  if (!/^\d{5}$/.test(clean)) return null;
  const z = zipcodes.lookup(clean);
  if (!z) return null;
  return { zip: clean, city: z.city, state: z.state, latitude: z.latitude, longitude: z.longitude };
}
