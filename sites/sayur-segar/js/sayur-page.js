// Sayur Segar's page: catalog, basket, and pickup orders.
// The assistant's actions and its confirmation dialog use this same page object,
// so they share the basket, the stock, and the order rules with the page's own
// buttons and form. Operations return {ok: false, reason, field} when they refuse
// input, before changing anything, and throw only on unexpected failures.
import { SiteData } from "./sayur-data.js";

export class SayurPage {
  constructor(doc) {
    this.doc = doc;
    // A fresh copy: placing an order lowers the stock of this page only.
    this.catalog = SiteData.CATALOG.map((item) => ({ ...item }));
    this.cart = {};
    this.version = 0;
    this.latestOrder = null;
    this.orderCount = 0;
    this.qtyInputs = {};
  }

  start() {
    this.renderFacts();
    this.renderCatalog();
    this.wireOrderForm();
    this.renderCart();
    this.renderLatestOrder();
  }

  renderFacts() {
    const facts = SiteData.SHOP_FACTS;
    this.doc.getElementById("shop-facts").textContent =
      `${facts.hours} ${facts.address} ${facts.pickup} ${facts.delivery}`;
  }

  renderCatalog() {
    const list = this.doc.getElementById("catalog-list");
    list.replaceChildren();
    for (const item of this.catalog) {
      const row = this.doc.createElement("div");
      row.setAttribute("class", "catalog-row");
      const name = this.doc.createElement("span");
      name.setAttribute("class", "catalog-name");
      name.textContent = item.name;
      const price = this.doc.createElement("span");
      price.setAttribute("class", "catalog-price");
      price.textContent = `${SiteData.formatIDR(item.price)} / ${item.unit}`;
      const stock = this.doc.createElement("span");
      stock.setAttribute("class", "catalog-stock");
      stock.textContent = `Stok: ${item.stock} ${item.unit}`;
      const qty = this.doc.createElement("input");
      qty.setAttribute("type", "number");
      qty.setAttribute("min", "1");
      qty.setAttribute("max", "100");
      qty.setAttribute("aria-label", `Jumlah ${item.name}`);
      qty.value = "1";
      this.qtyInputs[item.id] = qty;
      const button = this.doc.createElement("button");
      button.setAttribute("type", "button");
      button.textContent = "Tambah ke keranjang";
      button.addEventListener("click", () => {
        const wanted = Number.parseInt(qty.value, 10);
        const result = this.addItem(item.id, wanted);
        if (result.ok === false) {
          this.showMessage(result.reason);
        }
      });
      row.append(name, price, stock, qty, button);
      list.append(row);
    }
  }

  wireOrderForm() {
    const form = this.doc.getElementById("order-form");
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const name = this.doc.getElementById("order-name");
      const address = this.doc.getElementById("order-address");
      const note = this.doc.getElementById("order-note");
      name.setCustomValidity("");
      address.setCustomValidity("");
      const result = this.submitOrder({
        customerName: name.value,
        address: address.value,
        note: note.value,
        expectedVersion: this.version,
      });
      if (result.ok === false) {
        if (result.field === "customerName") {
          name.setCustomValidity(result.reason);
        } else if (result.field === "address") {
          address.setCustomValidity(result.reason);
        }
        this.showMessage(result.reason);
        return;
      }
      this.showMessage(`Pesanan ${result.order.code} berhasil dibuat. Total ${result.order.totalText}. ${SiteData.SHOP_FACTS.pickup}`);
      name.value = "";
      address.value = "";
      note.value = "";
    });
  }

  showMessage(text) {
    this.doc.getElementById("page-message").textContent = text;
  }

  clearMessage() {
    this.doc.getElementById("page-message").textContent = "";
  }

  renderCart() {
    const list = this.doc.getElementById("cart-list");
    list.replaceChildren();
    const state = this.cartState();
    for (const line of state.items) {
      const row = this.doc.createElement("div");
      row.setAttribute("class", "cart-row");
      const text = this.doc.createElement("span");
      text.textContent = `${line.quantity} x ${line.name} (${line.unit}) - ${line.lineTotalText}`;
      const remove = this.doc.createElement("button");
      remove.setAttribute("type", "button");
      remove.textContent = "Hapus";
      remove.addEventListener("click", () => {
        this.setCartQuantities([{ id: line.id, quantity: 0 }]);
      });
      row.append(text, remove);
      list.append(row);
    }
    this.doc.getElementById("cart-total").textContent = state.totalText;
    this.doc.getElementById("cart-count").textContent = String(state.count);
    this.doc.getElementById("cart-version").textContent = `Versi keranjang: ${state.version}`;
  }

  renderLatestOrder() {
    const panel = this.doc.getElementById("latest-order");
    const text = this.doc.getElementById("latest-order-text");
    if (!this.latestOrder) {
      panel.hidden = true;
      text.textContent = "";
      return;
    }
    const order = this.latestOrder;
    panel.hidden = false;
    text.textContent =
      `Pesanan ${order.code}: ${order.items.map((line) => `${line.quantity} x ${line.name}`).join(", ")} - Total ${order.totalText} - ${order.name}, ${order.address}`;
  }

  catalogIds() {
    return this.catalog.map((item) => item.id);
  }

  findItem(id) {
    return this.catalog.find((item) => item.id === id);
  }

  cartState() {
    const items = [];
    let total = 0;
    let count = 0;
    for (const [id, quantity] of Object.entries(this.cart)) {
      const item = this.findItem(id);
      if (!item || quantity <= 0) {
        continue;
      }
      const lineTotal = item.price * quantity;
      total += lineTotal;
      count += quantity;
      items.push({
        id: item.id,
        name: item.name,
        unit: item.unit,
        quantity: quantity,
        price: item.price,
        priceText: SiteData.formatIDR(item.price),
        lineTotal: lineTotal,
        lineTotalText: SiteData.formatIDR(lineTotal),
      });
    }
    return { items: items, total: total, totalText: SiteData.formatIDR(total), count: count, version: this.version };
  }

  getState() {
    return {
      shop: "Sayur Segar",
      catalog: this.catalog.map((item) => ({
        id: item.id,
        name: item.name,
        price: item.price,
        priceText: SiteData.formatIDR(item.price),
        unit: item.unit,
        stock: item.stock,
      })),
      cart: this.cartState(),
      latestOrder: this.latestOrder ? { ...this.latestOrder, items: this.latestOrder.items.map((line) => ({ ...line })) } : null,
      facts: { ...SiteData.SHOP_FACTS },
    };
  }

  addItem(id, quantity) {
    this.clearMessage();
    const item = this.findItem(id);
    if (!item) {
      return { ok: false, reason: `Sayur dengan id "${id}" tidak ada di katalog.`, field: "id" };
    }
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 100) {
      return { ok: false, reason: "Jumlah harus antara 1 dan 100.", field: "quantity" };
    }
    const inCart = this.cart[id] || 0;
    if (inCart + quantity > item.stock) {
      return { ok: false, reason: `Stok ${item.name} tinggal ${item.stock} ${item.unit}.`, field: "quantity" };
    }
    this.cart[id] = inCart + quantity;
    this.version += 1;
    this.renderCart();
    return this.getState();
  }

  setCartQuantities(items) {
    this.clearMessage();
    if (!Array.isArray(items)) {
      return { ok: false, reason: "Daftar jumlah tidak valid.", field: "items" };
    }
    // Check everything before changing anything.
    for (const line of items) {
      const item = this.findItem(line.id);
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
    let changed = false;
    for (const line of items) {
      if (line.quantity === 0) {
        if (Object.hasOwn(this.cart, line.id)) {
          delete this.cart[line.id];
          changed = true;
        }
      } else if (this.cart[line.id] !== line.quantity) {
        this.cart[line.id] = line.quantity;
        changed = true;
      }
    }
    if (changed) {
      this.version += 1;
      this.renderCart();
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
    const note = typeof args.note === "string" ? args.note.trim() : "";
    if (note.length > 200) {
      return { ok: false, reason: "Catatan maksimal 200 karakter.", field: "note" };
    }
    if (args.expectedVersion !== this.version) {
      return { ok: false, reason: "Keranjang berubah sejak terakhir dibaca. Baca lagi keadaan toko sebelum memesan.", field: "expectedVersion" };
    }
    const cart = this.cartState();
    if (cart.items.length === 0) {
      return { ok: false, reason: "Keranjang masih kosong. Tambahkan sayur dulu sebelum memesan.", field: "items" };
    }
    for (const line of cart.items) {
      const item = this.findItem(line.id);
      if (line.quantity > item.stock) {
        return { ok: false, reason: `Stok ${item.name} tinggal ${item.stock} ${item.unit}.`, field: "quantity" };
      }
    }
    return { ok: true, items: cart.items, total: cart.total, totalText: cart.totalText, name: name, address: address, note: note };
  }

  submitOrder(args) {
    this.clearMessage();
    const check = this.checkOrder(args);
    if (!check.ok) {
      return check;
    }
    for (const line of check.items) {
      this.findItem(line.id).stock -= line.quantity;
    }
    this.orderCount += 1;
    const order = {
      code: `SS-${String(this.orderCount).padStart(4, "0")}`,
      items: check.items,
      total: check.total,
      totalText: check.totalText,
      name: check.name,
      address: check.address,
      note: check.note,
    };
    this.latestOrder = order;
    this.cart = {};
    this.version += 1;
    this.renderCart();
    this.renderCatalog();
    this.renderLatestOrder();
    return { ok: true, order: order };
  }
}
