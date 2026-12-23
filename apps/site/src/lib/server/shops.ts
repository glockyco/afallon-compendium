import type { PlacementRef, VendorRow } from '@afallon/contracts/public';
import type { MapDataLoader } from '../map-data';

export type Shop = { offer: VendorRow; location: PlacementRef };

// A merchant and their offer can have independent activation conditions.
// Leave schedules, ambiguous locations and alternate prices in the full listing.
export async function directShops(offers: VendorRow[], reader: Pick<MapDataLoader, 'loadDocument'>): Promise<Shop[]> {
  const shops: Shop[] = [];
  for (const offer of offers) {
    const vendor = offer.counterpart;
    if (offer.requirements.length || !vendor.key || !vendor.slug || vendor.kind !== 'npcs') continue;
    const seller = await reader.loadDocument('npcs', vendor.slug);
    if (seller.kind !== 'npcs' || seller.document.ref.key !== vendor.key) throw new Error('Vendor mismatch for ' + vendor.slug);
    const [place, additional] = seller.document.locations;
    if (!place || additional || place.availability.length || place.placements.length !== 1) continue;
    shops.push({ offer, location: place.placements[0]! });
  }
  return shops;
}
