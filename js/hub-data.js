// PasarKu hub's own data: copies of the three peers' public data, and the peers'
// addresses.
//
// The catalogs here are the hub's copies of data/catalog-sayur.json,
// data/catalog-roti.json and data/tarif-kurir.json in the repo; tests check they
// stay identical. Prices are fictional but realistic Pekanbaru prices, written for
// the demo. Nothing here claims to be real data from a real shop.
//
// PEER URLS — LOCALHOST ONLY, FOR THIS PHASE. The three peers are served on
// different loopback origins so the browser treats them as different sites, like
// the Marrow Point example. The skill allows http only on localhost, 127.0.0.1
// and [::1], so with four sites one host is shared: Sayur Segar and Antar Cepat
// both use localhost, on different ports (8081 and 8083) — different ports are
// different origins, so consent cards still appear, but the two sites share the
// key cookie host. Local testing only, with a low-limit key; production hosts
// are all distinct, so this goes away. Before hosting, replace every URL below
// partner URLs in pasarku_hub.hocon (tools + link_labels), the origins in
// agent-manifest.json (allowed_peers), the peer links on this page, and the
// CALLERS lists in each peer's bridge window — all from the single checklist in
// PEER-CONFIG.md in the repo. Do not scatter production URLs anywhere else.
export class HubData {
  static PEERS = [
    {
      name: "Sayur Segar",
      network: "sayur_segar",
      pageUrl: "http://localhost:8081/",
      networkUrl: "http://localhost:8081/sayur_segar",
      offers: "sayur dan kebutuhan dapur",
    },
    {
      name: "Roti Pagi",
      network: "roti_pagi",
      pageUrl: "http://[::1]:8082/",
      networkUrl: "http://[::1]:8082/roti_pagi",
      offers: "roti dan kue",
    },
    {
      name: "Antar Cepat",
      network: "antar_cepat",
      pageUrl: "http://localhost:8083/",
      networkUrl: "http://localhost:8083/antar_cepat",
      offers: "antar belanja ke 6 zona Pekanbaru",
    },
  ];

  static PRODUCE = [
    { id: "bayam", name: "Bayam", price: 5000, stock: 40, unit: "ikat" },
    { id: "kangkung", name: "Kangkung", price: 4000, stock: 40, unit: "ikat" },
    { id: "sawi-hijau", name: "Sawi Hijau", price: 12000, stock: 25, unit: "kg" },
    { id: "wortel", name: "Wortel", price: 14000, stock: 30, unit: "kg" },
    { id: "kentang", name: "Kentang", price: 16000, stock: 30, unit: "kg" },
    { id: "tomat", name: "Tomat", price: 12000, stock: 25, unit: "kg" },
    { id: "cabai-merah", name: "Cabai Merah Keriting", price: 48000, stock: 15, unit: "kg" },
    { id: "cabai-rawit", name: "Cabai Rawit Merah", price: 60000, stock: 12, unit: "kg" },
    { id: "bawang-merah", name: "Bawang Merah", price: 36000, stock: 20, unit: "kg" },
    { id: "bawang-putih", name: "Bawang Putih", price: 38000, stock: 20, unit: "kg" },
    { id: "kol", name: "Kol", price: 9000, stock: 20, unit: "kg" },
    { id: "timun", name: "Timun", price: 8000, stock: 25, unit: "kg" },
    { id: "terong", name: "Terong Ungu", price: 10000, stock: 20, unit: "kg" },
    { id: "labu-siam", name: "Labu Siam", price: 7000, stock: 20, unit: "kg" },
    { id: "jagung", name: "Jagung Manis", price: 12000, stock: 25, unit: "kg" },
    { id: "daun-bawang", name: "Daun Bawang", price: 3000, stock: 30, unit: "ikat" },
    { id: "tempe", name: "Tempe", price: 6000, stock: 30, unit: "papan" },
    { id: "tahu", name: "Tahu Putih", price: 6000, stock: 30, unit: "bungkus isi 5" },
  ];

  static BAKERY = [
    { id: "tawar-putih", name: "Roti Tawar Putih", price: 18000, stock: 20, unit: "loaf" },
    { id: "tawar-gandum", name: "Roti Tawar Gandum", price: 22000, stock: 12, unit: "loaf" },
    { id: "sobek-cokelat", name: "Roti Sobek Cokelat", price: 15000, stock: 15, unit: "pcs" },
    { id: "sobek-keju", name: "Roti Sobek Keju", price: 16000, stock: 15, unit: "pcs" },
    { id: "donat-gula", name: "Donat Gula", price: 5000, stock: 30, unit: "pcs" },
    { id: "donat-cokelat", name: "Donat Cokelat Meses", price: 6000, stock: 30, unit: "pcs" },
    { id: "unyil-cokelat", name: "Roti Unyil Cokelat", price: 20000, stock: 10, unit: "pack isi 10" },
    { id: "pisang-cokelat", name: "Roti Pisang Cokelat", price: 8000, stock: 20, unit: "pcs" },
    { id: "croissant", name: "Croissant Mentega", price: 12000, stock: 12, unit: "pcs" },
    { id: "abon-sapi", name: "Roti Abon Sapi", price: 10000, stock: 15, unit: "pcs" },
    { id: "bolu-pandan", name: "Bolu Pandan", price: 35000, stock: 8, unit: "loyang" },
    { id: "kue-sus", name: "Kue Sus", price: 18000, stock: 10, unit: "pack isi 6" },
  ];

  static ZONES = [
    { area: "Sukajadi / Senapelan (pusat kota)", distance_km: 2, fee: 8000 },
    { area: "Marpoyan Damai", distance_km: 5, fee: 12000 },
    { area: "Tuah Madani / Tampan", distance_km: 8, fee: 18000 },
    { area: "Binawidya / Panam", distance_km: 11, fee: 24000 },
    { area: "Rumbai", distance_km: 14, fee: 30000 },
    { area: "Kulim / Tenayan Raya", distance_km: 17, fee: 36000 },
  ];

  static FORMULA = {
    base_fee: 8000,
    base_km: 3,
    per_km: 2000,
    description: "Rp8.000 for the first 3 km, then Rp2.000 per additional km (distance rounded up to whole km).",
  };

  static RULES = {
    express_fee: 5000,
    express_note: "Express delivery (under 1 hour) adds Rp5.000.",
    free_delivery: "Free delivery when the goods total is at least Rp150.000 AND the distance is at most 5 km.",
    hours: "08:00-20:00 WIB",
    max_distance_km: 20,
  };

  static HUB_FACTS = {
    hours: "Pasar buka setiap hari 06:00-20:00 WIB. Antar 08:00-20:00 WIB.",
    address: "PasarKu — pasar online fiktif untuk demo; warung dan kurir di Pekanbaru.",
    pickup: "Ambil sendiri di tiap warung, atau pesan antar lewat kurir mitra.",
    delivery: "Ongkir Rp8.000 untuk 3 km pertama, lalu Rp2.000 per km berikutnya. Gratis ongkir bila total belanja minimal Rp150.000 dan jarak maksimal 5 km. Bayar di warung/toko saat pengambilan, atau bayar ongkir saat barang diterima.",
  };

  static formatIDR(amount) {
    return `Rp${amount.toLocaleString("id-ID")}`;
  }

  static produceIds() {
    return HubData.PRODUCE.map((item) => item.id);
  }

  static bakeryIds() {
    return HubData.BAKERY.map((item) => item.id);
  }

  static zoneAreas() {
    return HubData.ZONES.map((zone) => zone.area);
  }

  static findZone(area) {
    return HubData.ZONES.find((zone) => zone.area === area);
  }

  /**
   * Work out the delivery fee from the courier's tariff. Pure: the same math as
   * the courier site's own function, so the two cannot disagree. Free delivery
   * waives the distance fee only; an express order still pays Rp5.000.
   *
   * :param args: zone (area string), goodsTotal (rupiah, 0 or more), express (bool).
   * :return: The quote with its breakdown, or {ok: false, reason, field}.
   */
  static quoteFee(args) {
    const zone = HubData.findZone(args.zone);
    if (!zone) {
      return { ok: false, reason: `Zona "${args.zone}" tidak ada. Pilih salah satu dari 6 zona Pekanbaru.`, field: "zone" };
    }
    if (!Number.isInteger(args.goodsTotal) || args.goodsTotal < 0 || args.goodsTotal > 10000000) {
      return { ok: false, reason: "Total belanja harus antara Rp0 dan Rp10.000.000.", field: "goodsTotal" };
    }
    const express = args.express === true;
    const freeDelivery = args.goodsTotal >= 150000 && zone.distance_km <= 5;
    const baseFee = freeDelivery ? 0 : zone.fee;
    const expressFee = express ? HubData.RULES.express_fee : 0;
    const fee = baseFee + expressFee;
    return {
      ok: true,
      zone: zone.area,
      distanceKm: zone.distance_km,
      distanceText: `${zone.distance_km} km`,
      goodsTotal: args.goodsTotal,
      goodsTotalText: HubData.formatIDR(args.goodsTotal),
      baseFee: baseFee,
      baseFeeText: HubData.formatIDR(baseFee),
      express: express,
      expressFee: expressFee,
      expressFeeText: HubData.formatIDR(expressFee),
      freeDelivery: freeDelivery,
      fee: fee,
      feeText: HubData.formatIDR(fee),
      freeNote: freeDelivery ? "Gratis ongkir: total belanja minimal Rp150.000 dan jarak maksimal 5 km." : "",
    };
  }

  /**
   * Check a delivery time against the courier's hours. Pure.
   *
   * :param time: "HH:MM".
   * :return: {ok: true} or {ok: false, reason, field}.
   */
  static checkTime(time) {
    if (typeof time !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) {
      return { ok: false, reason: "Jam antar harus format HH:MM, contoh 16:00.", field: "deliveryTime" };
    }
    if (time < "08:00" || time > "20:00") {
      return { ok: false, reason: "Jam antar harus antara 08:00 dan 20:00 WIB.", field: "deliveryTime" };
    }
    return { ok: true };
  }
}
