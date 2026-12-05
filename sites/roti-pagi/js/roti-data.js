// Roti Pagi's own data: catalog and shop facts.
// The catalog here is the site's copy of data/catalog-roti.json in the repo;
// tests check the two stay identical. Prices are fictional but realistic
// Pekanbaru bakery prices, written for the demo. Nothing here claims to be
// real data from a real shop.
export class SiteData {
  static CATALOG = [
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

  // Facts that only the page holds. The page renders them from this object, and
  // the state reader returns the same object, so the two cannot drift.
  static SHOP_FACTS = {
    hours: "Buka setiap hari 06:00-20:00 WIB.",
    address: "Jl. Sudirman, Pekanbaru (toko fiktif untuk demo).",
    pickup: "Ambil sendiri di toko. Bayar di toko saat pengambilan; situs ini tidak memproses pembayaran.",
    delivery: "Antar diantar kurir mitra dengan tarif menurut jarak. Pesan antar lewat PasarKu.",
  };

  static formatIDR(amount) {
    return `Rp${amount.toLocaleString("id-ID")}`;
  }
}
