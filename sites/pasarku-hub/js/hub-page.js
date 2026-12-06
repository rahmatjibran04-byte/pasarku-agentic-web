// PasarKu hub's page: the combined basket across the three peer shops, the
// delivery quote, and the combined receipt.
// The assistant's actions and its confirmation dialog use this same page object,
// so they share the basket and the order rules with the page's own form.
// Operations return {ok: false, reason, field} when they refuse input, before
// changing anything, and throw only on unexpected failures.
import { HubData } from "./hub-data.js";

export class HubPage {
  constructor(doc) {
    this.doc = doc;
    this.produceCart = {};
    this.bakeryCart = {};
    this.version = 0;
    this.latestReceipt = null;
    this.receiptCount = 0;
    this.latestQuote = null;
  }

  start() {
    this.renderFacts();
    this.renderPeers();
    this.renderZones();
    this.wireOrderForm();
    this.renderBasket();
    this.renderQuote();
    this.renderLatestReceipt();
  }

  renderFacts() {
    const facts = HubData.HUB_FACTS;
    this.doc.getElementById("hub-facts").textContent =
      `${facts.hours} ${facts.address} ${facts.pickup} ${facts.delivery}`;
  }

  renderPeers() {
    const list = this.doc.getElementById("peers-list");
    list.replaceChildren();
    for (const peer of HubData.PEERS) {
      const row = this.doc.createElement("div");
      row.setAttribute("class", "peer-row");
      const link = this.doc.createElement("a");
      link.setAttribute("href", peer.pageUrl);
      link.textContent = peer.name;
      const offers = this.doc.createElement("span");
      offers.setAttribute("class", "peer-offers");
      offers.textContent = peer.offers;
      row.append(link, offers);
      list.append(row);
    }
  }

  renderZones() {
    const select = this.doc.getElementById("order-zone");
    for (const zone of HubData.ZONES) {
      select.append(new Option(zone.area, zone.area));
    }
  }

  wireOrderForm() {
    const form = this.doc.getElementById("order-form");
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const args = {
        customerName: this.doc.getElementById("order-name").value,
        address: this.doc.getElementById("order-address").value,
        deliveryZone: this.doc.getElementById("order-zone").value,
        deliveryTime: this.doc.getElementById("order-time").value,
        express: Boolean(this.doc.getElementById("order-express").checked),
        note: this.doc.getElementById("order-note").value,
        expectedVersion: this.version,
      };
      const result = this.submitOrder(args);
      if (result.ok === false) {
        this.markField(result.field, result.reason);
        this.showMessage(result.reason);
        return;
      }
      const receipt = result.receipt;
      this.showMessage(`Pesanan ${receipt.code} berhasil dibuat. Total bayar ${receipt.grandTotalText} (belanja ${receipt.goodsTotalText} + ongkir ${receipt.delivery.feeText}).`);
      this.doc.getElementById("order-name").value = "";
      this.doc.getElementById("order-address").value = "";
      this.doc.getElementById("order-time").value = "";
      this.doc.getElementById("order-note").value = "";
    });
    for (const id of ["order-zone", "order-express"]) {
      this.doc.getElementById(id).addEventListener("change", () => {
        this.previewQuote();
      });
    }
  }

  markField(field, reason) {
    const ids = {
      customerName: "order-name",
      address: "order-address",
      deliveryZone: "order-zone",
      deliveryTime: "order-time",
    };
    const id = ids[field];
    if (!id) {
      return;
    }
    this.doc.getElementById("order-name").setCustomValidity("");
    this.doc.getElementById("order-address").setCustomValidity("");
    this.doc.getElementById(id).setCustomValidity(reason);
  }

  showMessage(text) {
    this.doc.getElementById("page-message").textContent = text;
  }

  clearMessage() {
    this.doc.getElementById("page-message").textContent = "";
  }

  // Recompute the delivery quote preview from the form's current zone and express
  // choice and the basket's goods total, when the form has a zone.
  previewQuote() {
    const zone = this.doc.getElementById("order-zone").value;
    if (!zone) {
      return;
    }
    const quote = HubData.quoteFee({
      zone: zone,
      goodsTotal: this.basketState().goodsTotal,
      express: Boolean(this.doc.getElementById("order-express").checked),
    });
    if (!quote.ok) {
      return;
    }
    this.latestQuote = quote;
    this.renderQuote();
  }

  renderQuote() {
    const panel = this.doc.getElementById("delivery-quote-panel");
    const text = this.doc.getElementById("delivery-quote-text");
    const quote = this.latestQuote;
    if (!quote) {
      panel.hidden = true;
      text.textContent = "";
      return;
    }
    panel.hidden = false;
    text.textContent =
      `Ongkir ke ${quote.zone} (${quote.distanceText}): ${quote.feeText}` +
      (quote.freeDelivery ? " — gratis ongkir (total belanja minimal Rp150.000, jarak maksimal 5 km)." : "") +
      (quote.express ? " Termasuk ekspres Rp5.000." : "");
  }

  renderBasket() {
    const list = this.doc.getElementById("cart-list");
    list.replaceChildren();
    const state = this.basketState();
    for (const line of [...state.produce, ...state.bakery]) {
      const row = this.doc.createElement("div");
      row.setAttribute("class", "cart-row");
      const text = this.doc.createElement("span");
      text.textContent = `${line.quantity} x ${line.name} (${line.unit}) - ${line.lineTotalText} [${line.shop}]`;
      const remove = this.doc.createElement("button");
      remove.setAttribute("type", "button");
      remove.textContent = "Hapus";
      remove.addEventListener("click", () => {
        const produce = state.produce.filter((entry) => entry.id !== line.id).map((entry) => ({ id: entry.id, quantity: entry.quantity }));
        const bakery = state.bakery.filter((entry) => entry.id !== line.id).map((entry) => ({ id: entry.id, quantity: entry.quantity }));
        this.buildBasket({ produce: produce, bakery: bakery });
      });
      row.append(text, remove);
      list.append(row);
    }
    this.doc.getElementById("cart-total").textContent = state.goodsTotalText;
    this.doc.getElementById("cart-count").textContent = String(state.count);
    this.doc.getElementById("cart-version").textContent = `Versi keranjang: ${state.version}`;
    // M-1 (QA E12): an empty basket above a receipt looks broken unless it
    // says why it is empty. After an order the basket is empty because the
    // order cleared it — say so, naming the receipt.
    const note = this.doc.getElementById("cart-note");
    if (note) {
      if (state.count === 0 && this.latestReceipt) {
        note.textContent = `Keranjang dikosongkan setelah pesanan ${this.latestReceipt.code} dibuat.`;
        note.hidden = false;
      } else {
        note.textContent = "";
        note.hidden = true;
      }
    }
  }

  renderLatestReceipt() {
    const panel = this.doc.getElementById("latest-order");
    const text = this.doc.getElementById("latest-order-text");
    if (!this.latestReceipt) {
      panel.hidden = true;
      text.textContent = "";
      return;
    }
    const receipt = this.latestReceipt;
    panel.hidden = false;
    text.textContent =
      `Pesanan ${receipt.code}: ${receipt.produce.map((line) => `${line.quantity} x ${line.name}`).join(", ")}` +
      (receipt.bakery.length ? ` + ${receipt.bakery.map((line) => `${line.quantity} x ${line.name}`).join(", ")}` : "") +
      ` - Belanja ${receipt.goodsTotalText} + ongkir ${receipt.delivery.feeText} = ${receipt.grandTotalText} - ${receipt.name}, ${receipt.address}, jam ${receipt.deliveryTime} WIB`;
  }

  produceIds() {
    return HubData.produceIds();
  }

  bakeryIds() {
    return HubData.bakeryIds();
  }

  findProduce(id) {
    return HubData.PRODUCE.find((item) => item.id === id);
  }

  findBakery(id) {
    return HubData.BAKERY.find((item) => item.id === id);
  }

  basketState() {
    const produce = [];
    const bakery = [];
    let goodsTotal = 0;
    let count = 0;
    for (const [id, quantity] of Object.entries(this.produceCart)) {
      const item = this.findProduce(id);
      if (!item || quantity <= 0) {
        continue;
      }
      const lineTotal = item.price * quantity;
      goodsTotal += lineTotal;
      count += quantity;
      produce.push({
        id: item.id, name: item.name, unit: item.unit, shop: "Sayur Segar",
        quantity: quantity, price: item.price, priceText: HubData.formatIDR(item.price),
        lineTotal: lineTotal, lineTotalText: HubData.formatIDR(lineTotal),
      });
    }
    for (const [id, quantity] of Object.entries(this.bakeryCart)) {
      const item = this.findBakery(id);
      if (!item || quantity <= 0) {
        continue;
      }
      const lineTotal = item.price * quantity;
      goodsTotal += lineTotal;
      count += quantity;
      bakery.push({
        id: item.id, name: item.name, unit: item.unit, shop: "Roti Pagi",
        quantity: quantity, price: item.price, priceText: HubData.formatIDR(item.price),
        lineTotal: lineTotal, lineTotalText: HubData.formatIDR(lineTotal),
      });
    }
    return {
      produce: produce,
      bakery: bakery,
      goodsTotal: goodsTotal,
      goodsTotalText: HubData.formatIDR(goodsTotal),
      count: count,
      version: this.version,
    };
  }

  getState() {
    return {
      hub: "PasarKu",
      peers: HubData.PEERS.map((peer) => ({ ...peer })),
      basket: this.basketState(),
      latestQuote: this.latestQuote ? { ...this.latestQuote } : null,
      latestReceipt: this.latestReceipt ? JSON.parse(JSON.stringify(this.latestReceipt)) : null,
      facts: { ...HubData.HUB_FACTS },
    };
  }

  searchProduce(query) {
    return this.searchCatalog(HubData.PRODUCE, "Sayur Segar", query);
  }

  searchBakery(query) {
    return this.searchCatalog(HubData.BAKERY, "Roti Pagi", query);
  }

  searchCatalog(catalog, shop, query) {
    const needle = typeof query === "string" ? query.trim().toLowerCase() : "";
    const items = catalog
      .filter((item) => needle === "" || item.name.toLowerCase().includes(needle))
      .map((item) => ({
        id: item.id,
        name: item.name,
        price: item.price,
        priceText: HubData.formatIDR(item.price),
        unit: item.unit,
        stock: item.stock,
      }));
    return { shop: shop, items: items };
  }

  quoteDelivery(args) {
    const goodsTotal = args.goodsTotal === undefined || args.goodsTotal === null
      ? this.basketState().goodsTotal
      : args.goodsTotal;
    return HubData.quoteFee({ zone: args.zone, goodsTotal: goodsTotal, express: args.express });
  }

  buildBasket(args) {
    this.clearMessage();
    const produce = Array.isArray(args.produce) ? args.produce : [];
    const bakery = Array.isArray(args.bakery) ? args.bakery : [];
    if (produce.length === 0 && bakery.length === 0 && (args.produce === undefined && args.bakery === undefined)) {
      return { ok: false, reason: "Sebut sayur atau roti yang mau dimasukkan ke keranjang.", field: "produce" };
    }
    // Check everything before changing anything.
    for (const line of produce) {
      const item = this.findProduce(line.id);
      if (!item) {
        return { ok: false, reason: `Sayur dengan id "${line.id}" tidak ada di katalog.`, field: "id" };
      }
      if (!Number.isInteger(line.quantity) || line.quantity < 0 || line.quantity > 100) {
        return { ok: false, reason: "Jumlah harus antara 0 dan 100.", field: "quantity" };
      }
      if (line.quantity > item.stock) {
        return { ok: false, reason: `Stok ${item.name} tinggal ${item.stock} ${item.unit}.`, field: "quantity" };
      }
    }
    for (const line of bakery) {
      const item = this.findBakery(line.id);
      if (!item) {
        return { ok: false, reason: `Roti dengan id "${line.id}" tidak ada di katalog.`, field: "id" };
      }
      if (!Number.isInteger(line.quantity) || line.quantity < 0 || line.quantity > 100) {
        return { ok: false, reason: "Jumlah harus antara 0 dan 100.", field: "quantity" };
      }
      if (line.quantity > item.stock) {
        return { ok: false, reason: `Stok ${item.name} tinggal ${item.stock} ${item.unit}.`, field: "quantity" };
      }
    }
    let changed = false;
    const nextProduce = {};
    for (const line of produce) {
      if (line.quantity > 0) {
        nextProduce[line.id] = line.quantity;
      }
    }
    const nextBakery = {};
    for (const line of bakery) {
      if (line.quantity > 0) {
        nextBakery[line.id] = line.quantity;
      }
    }
    if (JSON.stringify(nextProduce) !== JSON.stringify(this.produceCart)
      || JSON.stringify(nextBakery) !== JSON.stringify(this.bakeryCart)) {
      changed = true;
    }
    this.produceCart = nextProduce;
    this.bakeryCart = nextBakery;
    if (changed) {
      this.version += 1;
      this.renderBasket();
      this.previewQuote();
    }
    return this.getState();
  }

  // The read-only check for place_order. The confirmation dialog calls it first,
  // and place_order calls it again before changing anything.
  checkOrder(args) {
    const name = typeof args.customerName === "string" ? args.customerName.trim() : "";
    if (name === "") {
      return { ok: false, reason: "Nama pemesan wajib diisi.", field: "customerName" };
    }
    if (name.length > 80) {
      return { ok: false, reason: "Nama pemesan maksimal 80 karakter.", field: "customerName" };
    }
    const address = typeof args.address === "string" ? args.address.trim() : "";
    if (address === "") {
      return { ok: false, reason: "Alamat wajib diisi.", field: "address" };
    }
    if (address.length > 200) {
      return { ok: false, reason: "Alamat maksimal 200 karakter.", field: "address" };
    }
    const time = HubData.checkTime(args.deliveryTime);
    if (!time.ok) {
      return time;
    }
    const note = typeof args.note === "string" ? args.note.trim() : "";
    if (note.length > 200) {
      return { ok: false, reason: "Catatan maksimal 200 karakter.", field: "note" };
    }
    if (args.expectedVersion !== this.version) {
      return { ok: false, reason: "Keranjang berubah sejak terakhir dibaca. Baca lagi keadaan pasar sebelum memesan.", field: "expectedVersion" };
    }
    const basket = this.basketState();
    if (basket.produce.length === 0 && basket.bakery.length === 0) {
      return { ok: false, reason: "Keranjang masih kosong. Tambahkan sayur atau roti dulu sebelum memesan.", field: "items" };
    }
    for (const line of [...basket.produce, ...basket.bakery]) {
      const item = line.shop === "Sayur Segar" ? this.findProduce(line.id) : this.findBakery(line.id);
      if (line.quantity > item.stock) {
        return { ok: false, reason: `Stok ${item.name} tinggal ${item.stock} ${item.unit}.`, field: "quantity" };
      }
    }
    const quote = HubData.quoteFee({
      zone: args.deliveryZone,
      goodsTotal: basket.goodsTotal,
      express: args.express,
    });
    if (!quote.ok) {
      return quote;
    }
    return {
      ok: true,
      produce: basket.produce,
      bakery: basket.bakery,
      goodsTotal: basket.goodsTotal,
      goodsTotalText: basket.goodsTotalText,
      delivery: quote,
      grandTotal: basket.goodsTotal + quote.fee,
      grandTotalText: HubData.formatIDR(basket.goodsTotal + quote.fee),
      name: name,
      address: address,
      deliveryZone: args.deliveryZone,
      deliveryTime: args.deliveryTime,
      express: args.express === true,
      note: note,
    };
  }

  submitOrder(args) {
    this.clearMessage();
    const check = this.checkOrder(args);
    if (!check.ok) {
      return check;
    }
    this.receiptCount += 1;
    const receipt = {
      code: `PK-${String(this.receiptCount).padStart(4, "0")}`,
      produce: check.produce,
      bakery: check.bakery,
      goodsTotal: check.goodsTotal,
      goodsTotalText: check.goodsTotalText,
      delivery: check.delivery,
      grandTotal: check.grandTotal,
      grandTotalText: check.grandTotalText,
      name: check.name,
      address: check.address,
      deliveryZone: check.deliveryZone,
      deliveryTime: check.deliveryTime,
      express: check.express,
      note: check.note,
    };
    this.latestReceipt = receipt;
    this.latestQuote = check.delivery;
    this.produceCart = {};
    this.bakeryCart = {};
    this.version += 1;
    this.renderBasket();
    this.renderQuote();
    this.renderLatestReceipt();
    return { ok: true, receipt: receipt };
  }
}
