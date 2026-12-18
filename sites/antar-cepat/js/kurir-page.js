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
    // The page markup is ukup's Claude artifact: its inline script renders the
    // zone map, tariff table, live fee ticket, colour palettes and the local
    // tariff assistant. This page object only shares booking/quote state with
    // the agent actions, so the form, the tools and the bridge agree.
    this.wireBookingForm();
  }



  wireBookingForm() {
    for (const id of ["zn", "bel", "ex", "tm"]) {
      const field = this.doc.getElementById(id);
      const update = () => {
        const zone = SiteData.ZONES[Number(this.doc.getElementById("zn").value)] || SiteData.ZONES[0];
        const goods = Number.parseInt(String(this.doc.getElementById("bel").value).replace(/\D/g, ""), 10);
        const quote = SiteData.quote({
          zone: zone.area,
          goodsTotal: Number.isNaN(goods) ? 0 : goods,
          express: Boolean(this.doc.getElementById("ex").checked),
        });
        if (quote.ok) {
          this.latestQuote = quote;
        }
      };
      field.addEventListener("change", update);
      field.addEventListener("input", update);
    }
  }















  renderLatestBooking() {
    const done = this.doc.getElementById("done");
    if (!this.latestBooking) {
      return;
    }
    const booking = this.latestBooking;
    done.textContent =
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
    const optional = {};
    for (const [key, max] of [["phone", 20], ["pickupShop", 120], ["note", 300], ["paymentMethod", 20]]) {
      if (typeof args[key] === "string" && args[key].trim() !== "") {
        optional[key] = args[key].trim().slice(0, max);
      }
    }
    return {
      ok: true,
      quote: quote,
      name: name,
      address: address,
      deliveryTime: args.deliveryTime,
      express: args.express === true,
      goodsTotal: args.goodsTotal,
      ...optional,
    };
  }

  submitBooking(args) {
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
      ...(check.phone ? { phone: check.phone } : {}),
      ...(check.pickupShop ? { pickupShop: check.pickupShop } : {}),
      ...(check.note ? { note: check.note } : {}),
      ...(check.paymentMethod ? { paymentMethod: check.paymentMethod } : {}),
    };
    this.latestBooking = booking;
    this.latestQuote = check.quote;
    this.renderLatestBooking();
    return { ok: true, booking: booking };
  }
}
