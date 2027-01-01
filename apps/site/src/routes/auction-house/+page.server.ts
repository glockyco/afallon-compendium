import { loadAuctionGoods } from '$lib/server/auction-goods';

export const load = async () => ({ goods: await loadAuctionGoods() });
