// Antar Cepat's page: tariff quotes and delivery bookings.
// The assistant's actions and its confirmation dialog use this same page object,
// so they share the tariff and the booking rules with the page's own form.
// Operations return {ok: false, reason, field} when they refuse input, before
// changing anything, and throw only on unexpected failures.
import { SiteData } from "./kurir-data.js";

export class KurirPage {
  constructor(doc) {
    this.doc = doc;
    this.latestQuote = null;
    this.latestBooking = null;
    this.bookingCount = 0;
  }

  start() {
    this.renderFacts();
    this.renderZones();
    this.wireBookingForm();
    this.renderQuote();
    this.renderLatestBooking();
  }

  renderFacts() {
    const facts = SiteData.SHOP_FACTS;
    this.doc.getElementById("courier-facts").textContent =
      `${facts.hours} ${facts.address} ${facts.pickup} ${facts.delivery}`;
  }

  renderZones() {
    const list = this.doc.getElementById("zones-list");
    list.replaceChildren();
    for (const zone of SiteData.ZONES) {
      const row = this.doc.createElement("div");
      row.setAttribute("class", "zone-row");
      const area = this.doc.createElement("span");
      area.setAttribute("class", "zone-area");
      area.textContent = zone.area;
      const distance = this.doc.createElement("span");
      distance.setAttribute("class", "zone-distance");
      distance.textContent = `${zone.distance_km} km`;
      const fee = this.doc.createElement("span");
      fee.setAttribute("class", "zone-fee");
      fee.textContent = SiteData.formatIDR(zone.fee);
      row.append(area, distance, fee);
      list.append(row);
    }
    const select = this.doc.getElementById("booking-zone");
    for (const zone of SiteData.ZONES) {
      select.append(new Option(zone.area, zone.area));
    }
  }

  wireBookingForm() {
    const form = this.doc.getElementById("booking-form");
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const result = this.submitBooking(this.readForm());
      if (result.ok === false) {
        this.markField(result.field, result.reason);
        this.showMessage(result.reason);
        return;
      }
      this.showMessage(`Pesanan antar ${result.booking.code} berhasil dibuat. Ongkir ${result.booking.quote.feeText}, antar jam ${result.booking.deliveryTime} WIB. ${SiteData.SHOP_FACTS.delivery}`);
      this.doc.getElementById("booking-name").value = "";
      this.doc.getElementById("booking-address").value = "";
      this.doc.getElementById("booking-time").value = "";
      this.doc.getElementById("booking-goods").value = "";
    });
    const quoteButton = this.doc.getElementById("quote-button");
    quoteButton.addEventListener("click", () => {
      const args = this.readForm();
      const quote = SiteData.quote(args);
      if (quote.ok === false) {
        this.markField(quote.field, quote.reason);
        this.showMessage(quote.reason);
        return;
      }
      this.latestQuote = quote;
      this.renderQuote();
      this.showMessage(`Ongkir ke ${quote.zone}: ${quote.feeText}${quote.freeDelivery ? " (gratis ongkir)" : ""}.`);
    });
    for (const id of ["booking-zone", "booking-goods", "booking-express"]) {
      this.doc.getElementById(id).addEventListener("change", () => {
        this.previewQuote();
      });
    }
  }

  // Recompute the quote preview from the form's current zone, goods total and
  // express choice, when the form has a goods total. Leaves the stored quote
  // alone when the form cannot give one yet.
  previewQuote() {
    const args = this.latestQuoteArgs();
    if (!args) {
      return;
    }
    const quote = SiteData.quote(args);
    if (!quote.ok) {
      return;
    }
    this.latestQuote = quote;
    this.renderQuote();
  }

  readForm() {
    return {
      customerName: this.doc.getElementById("booking-name").value,
      address: this.doc.getElementById("booking-address").value,
      zone: this.doc.getElementById("booking-zone").value,
      deliveryTime: this.doc.getElementById("booking-time").value,
      express: Boolean(this.doc.getElementById("booking-express").checked),
      goodsTotal: Number.parseInt(this.doc.getElementById("booking-goods").value, 10),
    };
  }

  markField(field, reason) {
    const ids = {
      customerName: "booking-name",
      address: "booking-address",
      zone: "booking-zone",
      deliveryTime: "booking-time",
      goodsTotal: "booking-goods",
    };
    const id = ids[field];
    if (!id) {
      return;
    }
    this.doc.getElementById("booking-name").setCustomValidity("");
    this.doc.getElementById("booking-address").setCustomValidity("");
    this.doc.getElementById(id).setCustomValidity(reason);
  }

  showMessage(text) {
    this.doc.getElementById("page-message").textContent = text;
  }

  clearMessage() {
    this.doc.getElementById("page-message").textContent = "";
  }

  renderQuote() {
    const panel = this.doc.getElementById("quote-panel");
    const text = this.doc.getElementById("quote-text");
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

  // The quote the form's current zone, goods total and express choice give, or
  // null when the form has no goods total yet.
  latestQuoteArgs() {
    const goods = this.doc.getElementById("booking-goods").value;
    if (goods === "" || goods === null || goods === undefined) {
      return null;
    }
    return {
      zone: this.doc.getElementById("booking-zone").value,
      goodsTotal: Number.parseInt(goods, 10),
      express: Boolean(this.doc.getElementById("booking-express").checked),
    };
  }

  renderLatestBooking() {
    const panel = this.doc.getElementById("latest-booking");
    const text = this.doc.getElementById("latest-booking-text");
    if (!this.latestBooking) {
      panel.hidden = true;
      text.textContent = "";
      return;
    }
    const booking = this.latestBooking;
    panel.hidden = false;
    text.textContent =
      `Pesanan antar ${booking.code}: ke ${booking.zone} (${booking.quote.distanceText}), ongkir ${booking.quote.feeText}, jam ${booking.deliveryTime} WIB - ${booking.name}, ${booking.address}`;
  }

  getState() {
    return {
      courier: "Antar Cepat",
      zones: SiteData.ZONES.map((zone) => ({ ...zone })),
      formula: { ...SiteData.FORMULA },
      rules: { ...SiteData.RULES },
      latestQuote: this.latestQuote ? { ...this.latestQuote } : null,
      latestBooking: this.latestBooking ? JSON.parse(JSON.stringify(this.latestBooking)) : null,
      facts: { ...SiteData.SHOP_FACTS },
    };
  }

  // The read-only check for book_delivery. The confirmation dialog calls it first,
  // and book_delivery calls it again before changing anything. The fee is worked
  // out from the arguments by the tariff, so no version counter is needed: the
  // fee cannot change behind the visitor's back.
  checkBooking(args) {
    const name = typeof args.customerName === "string" ? args.customerName.trim() : "";
    if (name === "") {
      return { ok: false, reason: "Nama pemesan wajib diisi.", field: "customerName" };
    }
    if (name.length > 80) {
      return { ok: false, reason: "Nama pemesan maksimal 80 karakter.", field: "customerName" };
    }
    const address = typeof args.address === "string" ? args.address.trim() : "";
    if (address === "") {
      return { ok: false, reason: "Alamat tujuan wajib diisi.", field: "address" };
    }
    if (address.length > 200) {
      return { ok: false, reason: "Alamat tujuan maksimal 200 karakter.", field: "address" };
    }
    const time = SiteData.checkTime(args.deliveryTime);
    if (!time.ok) {
      return time;
    }
    const quote = SiteData.quote(args);
    if (!quote.ok) {
      return quote;
    }
    return {
      ok: true,
      quote: quote,
      name: name,
      address: address,
      deliveryTime: args.deliveryTime,
      express: args.express === true,
      goodsTotal: args.goodsTotal,
    };
  }

  submitBooking(args) {
    this.clearMessage();
    const check = this.checkBooking(args);
    if (!check.ok) {
      return check;
    }
    this.bookingCount += 1;
    const booking = {
      code: `AC-${String(this.bookingCount).padStart(4, "0")}`,
      quote: check.quote,
      zone: check.quote.zone,
      deliveryTime: check.deliveryTime,
      express: check.express,
      goodsTotal: check.goodsTotal,
      name: check.name,
      address: check.address,
    };
    this.latestBooking = booking;
    this.latestQuote = check.quote;
    this.renderQuote();
    this.renderLatestBooking();
    return { ok: true, booking: booking };
  }
}
