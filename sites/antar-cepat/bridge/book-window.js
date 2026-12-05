// The delivery this site shares with the PasarKu hub, through its action bridge.
// bridge-actions.js registers it.
//
// A partner's write runs in a window on this site that the visitor sees, not in the
// partner's page. This module shows the delivery and a form for the visitor's own
// details there, with the site's own stylesheet. The calling assistant gets back
// only a reference and what was done, never what the visitor typed.
//
// The window starts a fresh tariff, like a fresh courier page, so it cannot see what
// the visitor did on this site's page, such as a booking. A real site would send the
// booking to its own server here; this demo keeps it only in this window.
import { SiteData } from "../js/kurir-data.js";

/**
 * Shares one delivery booking, made in one call, with the rules the page's own form uses.
 */
export class BookWindow {
  /**
   * The site allowed to book through this window: the PasarKu hub, as an exact
   * origin. Never "*". Local origin for this phase; the production hub origin is
   * added here when it is live — see PEER-CONFIG.md in the repo.
   */
  static CALLERS = [
    "http://127.0.0.1:8080",
  ];

  /**
   * The visitor's own details, which the agents never see.
   */
  static FIELDS = [
    {
      name: "customerName",
      label: "Nama pemesan",
      type: "text",
      autocomplete: "name",
      maxLength: 80,
    },
    {
      name: "address",
      label: "Alamat tujuan",
      type: "text",
      autocomplete: "street-address",
      maxLength: 200,
    },
  ];

  /**
   * The site's name, for the window's header and title.
   */
  static SITE_NAME = "Antar Cepat";

  /**
   * The confirm button's label, which says what it does.
   */
  static CONFIRM_LABEL = "Pesan antar ini";

  /**
   * Small layout for this window, on top of the site's stylesheet.
   */
  static STYLE = `
.book-window main { max-width: 620px; padding-top: 4px; }
.book-window h1 { font-size: 1.8rem; margin: 2px 0 6px; }
.book-window .panel { margin-top: 16px; padding: 16px 18px; border: 1px solid #bfdbfe; border-radius: 8px; background: #dbeafe; }
.book-window fieldset { margin: 0; border: 0; padding: 0; }
.book-window .actions { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 12px; }
.book-window .actions button { margin-top: 0; }
.book-window .code { font-size: 2rem; font-weight: 700; letter-spacing: .04em; margin: 0 0 8px; }
.book-window .field-error[hidden] { display: none; }
.book-window .field-error { color: #991b1b; }
`;

  /**
   * Describe the shared booking.
   *
   * :return: The action definition.
   */
  static definition() {
    return {
      name: "reserve_delivery",
      description: "Book a delivery in one call. Call get_delivery_quote first and use its zone. A window opens on this site, where the visitor checks the delivery and types their own name and address, so never ask for them. It returns only once the visitor has confirmed or cancelled there: with ok true, the delivery is booked and the window has closed. Returns the booking reference, the zone, the time and the fee, or ok false with the site's reason, such as the visitor cancelling. Payment is to the courier when the goods arrive; this site takes no payment.",
      effect: "irreversible",
      availability: "bridge",
      callerOrigins: BookWindow.CALLERS,
      // The form below shows the delivery and asks the visitor to confirm or cancel, so the
      // bridge's generic dialog of the raw arguments is not needed.
      confirmsInWindow: true,
      // Only what the agent knows: the delivery, not the visitor. Never names or addresses.
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["zone", "deliveryTime", "goodsTotal"],
        properties: {
          zone: {
            type: "string",
            enum: SiteData.zoneAreas(),
            description: "Delivery zone area from get_courier_state.",
          },
          deliveryTime: {
            type: "string",
            description: "Delivery time as HH:MM, between 08:00 and 20:00 WIB. The site checks the format and the hours.",
          },
          express: {
            type: "boolean",
            description: "Express delivery (under 1 hour) adds Rp5.000. Defaults to false.",
          },
          goodsTotal: {
            type: "integer",
            minimum: 0,
            maximum: 10000000,
            description: "Total value of the goods being delivered, in rupiah.",
          },
        },
      },
      execute: BookWindow.start,
    };
  }

  /**
   * Check the delivery against the tariff and the courier's hours. Pure: no page,
   * no window, so tests can call it directly.
   *
   * :param args: The requested zone, time, goods total and express choice.
   * :return: The checked delivery with its quote, or {ok: false, reason, field}.
   */
  static check(args) {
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
      deliveryTime: args.deliveryTime,
      express: args.express === true,
      goodsTotal: args.goodsTotal,
    };
  }

  /**
   * Check the request with the site's rules, then ask the visitor in this window.
   *
   * :param args: The validated request.
   * :param context: The bridge's call details, with the calling site's origin.
   * :return: A refusal now, or a promise of the result or the visitor's cancel.
   */
  static start(args, context) {
    const check = BookWindow.check(args);
    if (!check.ok) {
      return check;
    }
    const state = {
      check: check,
      caller: BookWindow.hostOf(context?.callerOrigin),
      done: false,
    };
    return new Promise(BookWindow.showForm.bind(null, state));
  }

  /**
   * Show what will happen and the details form, and wait for the visitor.
   *
   * :param state: The checked delivery, the caller and whether the form is done.
   * :param resolve: Resolves the action with its result.
   */
  static showForm(state, resolve) {
    state.resolve = resolve;
    document.title = `Pesan antar di ${BookWindow.SITE_NAME}`;
    BookWindow.addStyles();
    document.body.classList.add("book-window");
    const box = BookWindow.element("main", "");
    box.append(
      BookWindow.intro(state),
      BookWindow.summaryCard(state),
      BookWindow.form(state, box),
    );
    document.body.append(BookWindow.header(), box);
    state.form.elements[BookWindow.FIELDS[0].name].focus();
  }

  /**
   * Add the site's stylesheet and this window's layout to the page head.
   */
  static addStyles() {
    // Resolved from this module, so the bridge page's own location does not matter.
    const sheet = document.createElement("link");
    sheet.rel = "stylesheet";
    sheet.href = new URL("../styles.css", import.meta.url).href;
    document.head.append(sheet, BookWindow.element("style", BookWindow.STYLE));
  }

  /**
   * Make the site's header, with its name, so the visitor sees whose window this is.
   *
   * :return: The header element.
   */
  static header() {
    const header = document.createElement("header");
    header.append(BookWindow.element("span", BookWindow.SITE_NAME, "brand"));
    return header;
  }

  /**
   * Say which site asked for this, and where the visitor's details go.
   *
   * :param state: The window's state, with the caller's host.
   * :return: The intro section.
   */
  static intro(state) {
    const intro = BookWindow.element("section", "", "intro");
    intro.append(
      BookWindow.element("h1", "Pesan antar"),
      BookWindow.element("p", `Asisten di ${state.caller} meminta kami mengantar belanja Anda. Ketik nama dan alamat Anda di sini, bukan di chat. Bila Anda mengonfirmasi, chat di sana hanya menerima kode pesanan dan ongkirnya, bukan data Anda.`),
    );
    return intro;
  }

  /**
   * Show what will happen and what it costs, with the site's own terms.
   *
   * :param state: The window's state, with the checked delivery.
   * :return: The summary section.
   */
  static summaryCard(state) {
    const quote = state.check.quote;
    const card = BookWindow.element("section", "", "panel");
    card.setAttribute("aria-label", "Antar yang Anda konfirmasi");
    card.append(BookWindow.element("p", `Zona: ${quote.zone} (${quote.distanceText})`));
    card.append(BookWindow.element("p", `Jam antar: ${state.check.deliveryTime} WIB${state.check.express ? " (ekspres)" : ""}`));
    card.append(BookWindow.element("p", `Total belanja: ${quote.goodsTotalText}`));
    card.append(BookWindow.element("p", `Ongkir: ${quote.feeText}${quote.freeDelivery ? " (gratis ongkir)" : ""}`));
    card.append(BookWindow.element("p", "Bayar ongkir saat barang diterima; situs ini tidak memproses pembayaran."));
    return card;
  }

  /**
   * Make the details form, with the confirm button and Cancel.
   *
   * :param state: The window's state. The form and its error lines are stored on it.
   * :param box: The window's content, replaced once the visitor confirms or cancels.
   * :return: The form.
   */
  static form(state, box) {
    const form = BookWindow.element("form", "", "panel");
    form.noValidate = true;
    state.form = form;
    state.messages = {};
    state.messages.request = BookWindow.message("request");
    state.messages.request.setAttribute("role", "alert");
    const fieldset = document.createElement("fieldset");
    fieldset.append(BookWindow.element("legend", "Data Anda"));
    for (const field of BookWindow.FIELDS) {
      fieldset.append(BookWindow.field(state, field));
    }
    const confirmButton = BookWindow.element("button", BookWindow.CONFIRM_LABEL);
    confirmButton.type = "submit";
    const cancelButton = BookWindow.element("button", "Batalkan", "secondary");
    cancelButton.type = "button";
    const actions = BookWindow.element("div", "", "actions");
    actions.append(confirmButton, cancelButton);
    form.append(state.messages.request, fieldset, actions);
    form.addEventListener("submit", BookWindow.submit.bind(null, state, box));
    cancelButton.addEventListener("click", BookWindow.cancel.bind(null, state, box));
    return form;
  }

  /**
   * Make one labelled input with its error line.
   *
   * :param state: The window's state. The field's error line is stored on it.
   * :param field: The field from FIELDS.
   * :return: The field's wrapper.
   */
  static field(state, field) {
    const id = `book-${field.name}`;
    const wrap = BookWindow.element("div", "", "field");
    const label = BookWindow.element("label", field.label);
    label.htmlFor = id;
    const input = document.createElement("input");
    input.id = id;
    input.name = field.name;
    input.type = field.type;
    input.autocomplete = field.autocomplete;
    input.maxLength = field.maxLength;
    input.required = true;
    state.messages[field.name] = BookWindow.message(field.name);
    input.setAttribute("aria-describedby", state.messages[field.name].id);
    wrap.append(label, input, state.messages[field.name]);
    return wrap;
  }

  /**
   * Check the details with the site's rules, and book when they pass.
   *
   * :param state: The window's state, with the form and the resolver.
   * :param box: The window's content, replaced once the booking is made.
   * :param event: The submit event.
   */
  static submit(state, box, event) {
    event.preventDefault();
    if (state.done) {
      return;
    }
    const details = {};
    for (const field of BookWindow.FIELDS) {
      details[field.name] = state.form.elements[field.name].value;
    }
    const errors = BookWindow.detailErrors(details);
    BookWindow.showErrors(state, errors);
    if (Object.keys(errors).length > 0) {
      return;
    }
    // The booking lives only in this window: a real site sends it to its own server here.
    const done = {
      code: BookWindow.makeCode("AC"),
      quote: state.check.quote,
      deliveryTime: state.check.deliveryTime,
      express: state.check.express,
      name: details.customerName.trim(),
      address: details.address.trim(),
    };
    state.done = true;
    box.replaceChildren(BookWindow.confirmation(state, done));
    state.resolve(BookWindow.result(done));
  }

  /**
   * The same checks the page's own form runs, as {fieldName: message}.
   *
   * :param details: The visitor's name and address.
   * :return: The errors by field name, empty when all is fine.
   */
  static detailErrors(details) {
    const errors = {};
    const name = typeof details.customerName === "string" ? details.customerName.trim() : "";
    if (name === "") {
      errors.customerName = "Nama pemesan wajib diisi.";
    } else if (name.length > 80) {
      errors.customerName = "Nama pemesan maksimal 80 karakter.";
    }
    const address = typeof details.address === "string" ? details.address.trim() : "";
    if (address === "") {
      errors.address = "Alamat tujuan wajib diisi.";
    } else if (address.length > 200) {
      errors.address = "Alamat tujuan maksimal 200 karakter.";
    }
    return errors;
  }

  /**
   * Show each error under its field, mark the field invalid, and focus the first one.
   *
   * :param state: The window's state, with the form and its error lines.
   * :param errors: The errors by field name, empty when all is fine.
   */
  static showErrors(state, errors) {
    let first = null;
    for (const name of Object.keys(state.messages)) {
      const text = errors[name] || "";
      state.messages[name].textContent = text;
      state.messages[name].hidden = !text;
      const input = state.form.elements[name];
      if (input) {
        input.setAttribute("aria-invalid", text ? "true" : "false");
        if (text && !first) {
          first = input;
        }
      }
    }
    first?.focus();
  }

  /**
   * Show the result in this window, with the details the visitor typed so they can
   * check them here.
   *
   * :param state: The window's state, with the caller's host.
   * :param done: The booking, with its reference.
   * :return: The confirmation section.
   */
  static confirmation(state, done) {
    const box = BookWindow.element("section", "", "confirmation");
    box.append(
      BookWindow.element("h2", "Pesanan antar dibuat"),
      BookWindow.element("p", "Kode pesanan antar Anda:"),
      BookWindow.element("p", done.code, "code"),
      BookWindow.element("p", `Ke ${done.quote.zone}, jam ${done.deliveryTime} WIB - Ongkir ${done.quote.feeText}`),
      BookWindow.element("p", `${done.name}, ${done.address}`),
      BookWindow.element("p", `Jendela ini menutup sekarang. Chat di ${state.caller} juga menampilkan kode ini.`),
    );
    return box;
  }

  /**
   * End the action without a booking, after the visitor clicks Cancel.
   *
   * :param state: The resolver, the caller's host and whether the form is done.
   * :param box: The window's content.
   */
  static cancel(state, box) {
    if (state.done) {
      return;
    }
    state.done = true;
    const notice = BookWindow.element("section", "", "panel");
    notice.append(
      BookWindow.element("h2", "Dibatalkan"),
      BookWindow.element("p", `Tidak ada pesanan antar dibuat. Jendela ini menutup sekarang, dan chat di ${state.caller} berlanjut.`),
    );
    box.replaceChildren(notice);
    state.resolve({
      ok: false,
      reason: "The visitor cancelled in this site's window. Nothing was booked.",
    });
  }

  /**
   * Describe the result for the calling assistant. It leaves out what the visitor typed:
   * that stays in this site's window.
   *
   * :param done: The booking, with its reference.
   * :return: The reference and what was done.
   */
  static result(done) {
    return {
      ok: true,
      reference: done.code,
      zone: done.quote.zone,
      deliveryTime: done.deliveryTime,
      express: done.express,
      fee: done.quote.fee,
      feeText: done.quote.feeText,
      note: "Booked. The visitor checked the delivery and typed their details in this site's window, which has now closed.",
    };
  }

  /**
   * Make a reference code from the current time, so two bookings do not share one.
   * The code is a reference made by this site's function, not by the model.
   *
   * :param prefix: The site's code prefix.
   * :return: The code.
   */
  static makeCode(prefix) {
    return `${prefix}-${Date.now().toString(36).toUpperCase().slice(-6)}`;
  }

  /**
   * Give the host of the calling site, for the window's text.
   *
   * :param origin: The caller's origin from the bridge, if any.
   * :return: The host, or "another site" when the origin is missing or not a URL.
   */
  static hostOf(origin) {
    try {
      return new URL(origin).host;
    } catch {
      return "another site";
    }
  }

  /**
   * Make an element with text and an optional class.
   *
   * :param tag: The tag name.
   * :param text: The text.
   * :param className: The class, or "" for none.
   * :return: The element.
   */
  static element(tag, text, className = "") {
    const element = document.createElement(tag);
    element.textContent = text;
    if (className) {
      element.className = className;
    }
    return element;
  }

  /**
   * Make a hidden error line for one field.
   *
   * :param name: The field's name, for the line's id.
   * :return: The element.
   */
  static message(name) {
    const line = BookWindow.element("p", "", "field-error");
    line.id = `book-${name}-error`;
    line.hidden = true;
    return line;
  }
}
