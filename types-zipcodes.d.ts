declare module "zipcodes" {
  type Z = { zip: string; latitude: number; longitude: number; city: string; state: string };
  const z: { lookup(zip: string): Z | undefined; lookupByCoords(lat: number, lng: number): Z | null };
  export default z;
}
