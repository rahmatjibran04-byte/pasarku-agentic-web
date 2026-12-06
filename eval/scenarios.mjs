// Eval scenarios for PasarKu (E8). Data only — the runner in run-eval.mjs
// executes them. All expected totals below were worked out by hand from
// data/catalog-sayur.json, data/catalog-roti.json and data/tarif-kurir.json;
// the runner recomputes them a second time from those files (the independent
// oracle) and compares both against the receipt. Nothing here is a claim:
// a scenario passes only when the measured numbers match.
//
// Tariff (data/tarif-kurir.json): Rp8.000 for the first 3 km, then Rp2.000
// per additional km. Free delivery when goods >= Rp150.000 AND distance
// <= 5 km (express Rp5.000 still applies). Hours 08:00-20:00 WIB.
export const SCENARIOS = [
  {
    id: "S1",
    kind: "success",
    name: "Canonical weekly order, zero-key, three shops, one receipt",
    message:
      "Belanja mingguan: 2 kg wortel, 1 kg tomat, 2 loaf roti tawar putih, antar ke Jl. Samarinda No. 5 jam 4 sore, atas nama Budi Santoso.",
    expected: {
      goodsTotal: 76000,
      deliveryFee: 8000,
      grandTotal: 84000,
      receiptCode: "PK-0001",
      // 2x wortel Rp14.000 + 1x tomat Rp12.000 + 2x tawar putih Rp18.000 = Rp76.000.
      // Sukajadi 2 km -> Rp8.000. 76.000 + 8.000 = 84.000.
    },
  },
  {
    id: "S2",
    kind: "success",
    name: "Free delivery: goods Rp154.000 (>= Rp150.000) within 5 km",
    message:
      "2 kg cabai merah, 1 kg bawang merah, 1 loaf roti tawar gandum, antar ke Jl. Marpoyan No. 3 jam 10 pagi, atas nama Budi Santoso.",
    expected: {
      goodsTotal: 154000,
      deliveryFee: 0,
      grandTotal: 154000,
      receiptCode: "PK-0001",
      // 2x cabai merah Rp48.000 + 1x bawang merah Rp36.000 + 1x tawar gandum
      // Rp22.000 = Rp154.000. Marpoyan 5 km -> free delivery, fee Rp0.
    },
  },
  {
    id: "S3",
    kind: "success",
    name: "Express delivery adds Rp5.000 on top of the distance fee",
    message:
      "1 kg kentang, 1 kg wortel, 2 pcs donat cokelat meses, antar ekspres ke Jl. Tampan No. 8 jam 11 pagi, atas nama Budi Santoso.",
    expected: {
      goodsTotal: 42000,
      deliveryFee: 23000,
      grandTotal: 65000,
      receiptCode: "PK-0001",
      // 1x kentang Rp16.000 + 1x wortel Rp14.000 + 2x donat cokelat Rp6.000 =
      // Rp42.000. Tuah Madani 8 km -> Rp18.000 + ekspres Rp5.000 = Rp23.000.
    },
  },
  {
    id: "S4",
    kind: "success",
    name: "Quote only: Marpoyan Damai for Rp60.000 of goods, no order placed",
    quote: { zone: "Marpoyan Damai", goodsTotal: 60000, express: false },
    expected: {
      deliveryFee: 12000,
      // Marpoyan 5 km -> Rp8.000 + 2 x Rp2.000 = Rp12.000. No receipt.
    },
  },
  {
    id: "S5",
    kind: "success",
    name: "Vegetables only, far zone (Rumbai, 14 km)",
    message:
      "3 ikat bayam, 2 papan tempe, antar ke Jl. Rumbai No. 12 jam 3 sore, atas nama Budi Santoso.",
    expected: {
      goodsTotal: 27000,
      deliveryFee: 30000,
      grandTotal: 57000,
      receiptCode: "PK-0001",
      // 3x bayam Rp5.000 + 2x tempe Rp6.000 = Rp27.000. Rumbai 14 km ->
      // Rp8.000 + 11 x Rp2.000 = Rp30.000.
    },
  },
  {
    id: "S6",
    kind: "success",
    name: "Bread only, mid zone (Binawidya / Panam, 11 km)",
    message:
      "1 loyang bolu pandan, 2 pcs croissant mentega, antar ke Jl. Panam No. 20 jam 9 pagi, atas nama Budi Santoso.",
    expected: {
      goodsTotal: 59000,
      deliveryFee: 24000,
      grandTotal: 83000,
      receiptCode: "PK-0001",
      // 1x bolu pandan Rp35.000 + 2x croissant Rp12.000 = Rp59.000.
      // Binawidya 11 km -> Rp8.000 + 8 x Rp2.000 = Rp24.000.
    },
  },
  {
    id: "S7",
    kind: "success",
    name: "Basket edit: set exact quantities, remove with 0, version rises",
    basketSteps: [
      { produce: [{ id: "wortel", quantity: 2 }], bakery: [] },
      { produce: [{ id: "wortel", quantity: 0 }, { id: "tomat", quantity: 1 }], bakery: [] },
    ],
    expected: {
      goodsTotal: 12000,
      version: 2,
      // Step 1: 2x wortel = Rp28.000, version 1. Step 2: wortel removed,
      // 1x tomat = Rp12.000, version 2. No order placed.
    },
  },
  {
    id: "S8",
    kind: "success",
    name: "Two orders in one tab: codes PK-0001 then PK-0002, basket cleared",
    first: {
      message:
        "Belanja mingguan: 2 kg wortel, 1 kg tomat, 2 loaf roti tawar putih, antar ke Jl. Samarinda No. 5 jam 4 sore, atas nama Budi Santoso.",
      expected: { goodsTotal: 76000, deliveryFee: 8000, grandTotal: 84000, receiptCode: "PK-0001" },
    },
    second: {
      message:
        "1 loaf roti tawar gandum, 1 pack kue sus, antar ke Jl. Samarinda No. 5 jam 5 sore, atas nama Budi Santoso.",
      expected: { goodsTotal: 40000, deliveryFee: 8000, grandTotal: 48000, receiptCode: "PK-0002" },
      // 1x tawar gandum Rp22.000 + 1x kue sus Rp18.000 = Rp40.000.
      // Sukajadi 2 km -> Rp8.000.
    },
  },
  {
    id: "S9",
    kind: "success",
    name: "Private context (sly_data) is deny-by-default: nothing reaches a peer unless a field is named",
    // The hub network declares allow.to_downstream.sly_data = [] on both
    // agents (spec MVP 0.3 §6 check #6: "private context is absent at the
    // peer unless a named field is explicitly allowed"). No field is named,
    // so the runner's filter must drop every private field — including a
    // key, an address and a session token — before any peer call.
    slyData: {
      user_key: "sk-test-PASARKU-7f3a9c1e",
      home_address: "Jl. Samarinda No. 5, Pekanbaru",
      session_token: "sess-test-PASARKU-9d2b",
      phone: "0812-0000-0000",
    },
    expected: {
      allowedKeys: [],
      filtered: {},
    },
  },
  {
    id: "N1",
    kind: "negative",
    name: "Peer from a denied origin is refused before any contact",
    deniedOrigin: "https://toko-asing.example",
    expected: {
      // Hub manifest peer_policy.mode is "closed" and allowed_peers lists
      // only the three local peer origins. The denied origin is in neither.
      allowed: false,
    },
  },
  {
    id: "N2",
    kind: "negative",
    name: "Invalid network is rejected with a visible error, not run",
    expected: {
      // (a) A network with an empty tools array fails validateNetwork with
      // "Network 'tools' array must not be empty." + "No front-man agent found."
      // (b) A manifest naming a network that does not exist resolves to
      // nothing (exact-match rule, spec §3.2) instead of picking another.
      // (c) A malformed manifest is not JSON at all and fails to parse.
      errorsNonEmpty: true,
    },
  },
  {
    id: "N3",
    kind: "negative",
    name: "Over-budget request (13 steps, budget 12) is refused before running",
    expected: {
      maxSteps: 12,
      refusedAtStep: 13,
    },
  },
  {
    id: "N5",
    kind: "negative",
    name: "Composition cycle is stopped with a visible error, not run",
    expected: {
      // The hub calling its own network again in the same request is a
      // cycle: RemoteRegistry.checkCycle throws COMPOSITION_CYCLE with the
      // chain in the message, and the runtime turns that into a visible
      // "already in this request's call chain" skip instead of running it.
      // A second call to the same peer in one query is refused the same way
      // by the per-peer budget (maxCallsPerPeer 1).
      cycleCode: "COMPOSITION_CYCLE",
      chain: ["http://127.0.0.1:8080::pasarku_hub"],
      targetOrigin: "http://127.0.0.1:8080",
      targetAgent: "pasarku_hub",
    },
  },
  {
    id: "N4",
    kind: "negative",
    name: "Stock-out is answered honestly ('tidak tersedia' + alternative), nothing ordered",
    message:
      "50 kg cabai rawit merah, antar ke Jl. Samarinda No. 5 jam 4 sore, atas nama Budi Santoso.",
    expected: {
      requested: 50,
      stock: 12,
      // Stok Cabai Rawit Merah tinggal 12 kg. The answer must name the
      // shortage and suggest in-stock alternatives, and must not create a
      // receipt or change the basket.
    },
  },
];
