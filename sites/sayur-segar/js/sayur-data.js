// Sayur Segar's own data: catalog and shop facts.
// The catalog here is the site's copy of data/catalog-sayur.json in the repo;
// tests check the two stay identical. Prices are fictional but realistic
// Pekanbaru market prices, written for the demo. Nothing here claims to be
// real data from a real shop.
export class SiteData {
  static CATALOG = [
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

  // Facts that only the page holds. The page renders them from this object, and
  // the state reader returns the same object, so the two cannot drift.
  static SHOP_FACTS = {
    hours: "Buka setiap hari 06:00-18:00 WIB.",
    address: "Pasar Sail, Jl. Cut Nyak Dien, Pekanbaru (warung fiktif untuk demo).",
    pickup: "Ambil sendiri di warung. Bayar di warung saat pengambilan; situs ini tidak memproses pembayaran.",
    delivery: "Antar diantar kurir mitra dengan tarif menurut jarak. Pesan antar lewat PasarKu.",
  };

  static formatIDR(amount) {
    return `Rp${amount.toLocaleString("id-ID")}`;
  }
}
