// Antar Cepat's own data: delivery zones, tariff formula and courier facts.
// This is the site's copy of data/tarif-kurir.json in the repo; tests check the
// two stay identical. Prices are fictional but realistic Pekanbaru courier
// tariffs, written for the demo. Nothing here claims to be real data from a
// real courier. Distances are road distances from Pasar Sail, Pekanbaru.
export class SiteData {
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
    // Free delivery waives the distance fee only; an express order still pays the
    // Rp5.000 express fee. The quote always shows the breakdown, so this is visible.
    free_delivery: "Free delivery when the goods total is at least Rp150.000 AND the distance is at most 5 km.",
    hours: "08:00-20:00 WIB",
    max_distance_km: 20,
  };

  // Facts that only the page holds. The page renders them from this object, and
  // the state reader returns the same object, so the two cannot drift.
  static SHOP_FACTS = {
    hours: "Buka setiap hari 08:00-20:00 WIB.",
    address: "Berangkat dari Pasar Sail, Pekanbaru (kurir fiktif untuk demo).",
    pickup: "Kurir mengambil barang di warung/toko, lalu mengantar ke alamat tujuan.",
    delivery: "Ongkir Rp8.000 untuk 3 km pertama, lalu Rp2.000 per km berikutnya. Gratis ongkir bila total belanja minimal Rp150.000 dan jarak maksimal 5 km. Antar ekspres (kurang dari 1 jam) tambah Rp5.000. Bayar ongkir saat barang diterima; situs ini tidak memproses pembayaran.",
  };

  static formatIDR(amount) {
    return `Rp${amount.toLocaleString("id-ID")}`;
  }

  static zoneAreas() {
    return SiteData.ZONES.map((zone) => zone.area);
  }

  static findZone(area) {
    return SiteData.ZONES.find((zone) => zone.area === area);
  }

  /**
   * Work out the delivery fee from the site's own tariff. Pure: no page, no
   * window, so the page, the actions and the bridge window all use it.
   *
   * :param args: zone (area string), goodsTotal (rupiah, 0 or more), express (bool).
   * :return: The quote with its breakdown, or {ok: false, reason, field}.
   */
  static quote(args) {
    const zone = SiteData.findZone(args.zone);
    if (!zone) {
      return { ok: false, reason: `Zona "${args.zone}" tidak ada. Pilih salah satu dari 6 zona Pekanbaru.`, field: "zone" };
    }
    if (!Number.isInteger(args.goodsTotal) || args.goodsTotal < 0 || args.goodsTotal > 10000000) {
      return { ok: false, reason: "Total belanja harus antara Rp0 dan Rp10.000.000.", field: "goodsTotal" };
    }
    const express = args.express === true;
    const freeDelivery = args.goodsTotal >= 150000 && zone.distance_km <= 5;
    const baseFee = freeDelivery ? 0 : zone.fee;
    const expressFee = express ? SiteData.RULES.express_fee : 0;
    const fee = baseFee + expressFee;
    return {
      ok: true,
      zone: zone.area,
      distanceKm: zone.distance_km,
      distanceText: `${zone.distance_km} km`,
      goodsTotal: args.goodsTotal,
      goodsTotalText: SiteData.formatIDR(args.goodsTotal),
      baseFee: baseFee,
      baseFeeText: SiteData.formatIDR(baseFee),
      express: express,
      expressFee: expressFee,
      expressFeeText: SiteData.formatIDR(expressFee),
      freeDelivery: freeDelivery,
      fee: fee,
      feeText: SiteData.formatIDR(fee),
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
