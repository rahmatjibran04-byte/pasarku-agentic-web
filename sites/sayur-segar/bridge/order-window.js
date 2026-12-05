// The order this site shares with the PasarKu hub, through its action bridge.
// bridge-actions.js registers it.
//
// A partner's write runs in a window on this site that the visitor sees, not in the
// partner's page. This module shows the order and a form for the visitor's own
// details there, with the site's own stylesheet. The calling assistant gets back
// only a reference and what was done, never what the visitor typed.
//
// The window starts a fresh catalog, like a fresh shop page, so it cannot see what
// the visitor did on this site's page, such as a basket. A real site would send the
// order to its own server here; this demo keeps it only in this window.
import { SiteData } from "../js/sayur-data.js";

/**
 * Shares one pickup order, made in one call, with the rules the page's own form uses.
 */
export class OrderWindow {
  /**
   * The site allowed to order through this window: the PasarKu hub, as an exact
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
      label: "Alamat",
      type: "text",
      autocomplete: "street-address",
      maxLength: 200,
    },
  ];

  /**
   * The site's name, for the window's header and title.
   */
  static SITE_NAME = "Sayur Segar";

  /**
   * The confirm button's label, which says what it does.
   */
  static CONFIRM_LABEL = "Buat pesanan ini";

  /**
   * Small layout for this window, on top of the site's stylesheet.
   */
  static STYLE = `
.order-window main { max-width: 620px; padding-top: 4px; }
.order-window h1 { font-size: 1.8rem; margin: 2px 0 6px; }
.order-window .panel { margin-top: 16px; padding: 16px 18px; border: 1px solid #fde68a; border-radius: 8px; background: #fef3c7; }
.order-window fieldset { margin: 0; border: 0; padding: 0; }
.order-window .actions { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 12px; }
.order-window .actions button { margin-top: 0; }
.order-window .code { font-size: 2rem; font-weight: 700; letter-spacing: .04em; margin: 0 0 8px; }
.order-window .field-error[hidden] { display: none; }
.order-window .field-error { color: #991b1b; }
`;

  /**
   * Describe the shared order.
   *
   * :return: The action definition.
   */
  static definition() {
    return {
      name: "reserve_order",
      description: "Order vegetables for pickup in one call. Call get_shop_state first and use its ids. A window opens on this site, where the visitor checks the order and types their own name and address, so never ask for them. It returns only once the visitor has confirmed or cancelled there: with ok true, the order is made and the window has closed. Returns the order reference, the items and the total, or ok false with the site's reason, such as the visitor cancelling. Payment is at the shop on pickup; this site takes no payment.",
      effect: "irreversible",
      availability: "bridge",
      callerOrigins: OrderWindow.CALLERS,
      // The form below shows the order and asks the visitor to confirm or cancel, so the
      // bridge's generic dialog of the raw arguments is not needed.
      confirmsInWindow: true,
      // Only what the agent knows: the items. Never names or addresses.
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["items"],
        properties: {
          items: {
            type: "array",
            minItems: 1,
            maxItems: 18,
            items: {
              type: "object",
              additionalProperties: false,
              required: ["id", "quantity"],
              properties: {
                id: {
                  type: "string",
                  enum: SiteData.CATALOG.map((item) => item.id),
                  description: "Vegetable id from get_shop_state.",
                },
                quantity: {
                  type: "integer",
                  minimum: 1,
                  maximum: 100,
                  description: "How many, in the item's unit.",
                },
              },
            },
            description: "The vegetables to order, each once.",
          },
        },
      },
      execute: OrderWindow.start,
    };
  }

  /**
   * Check the items against a fresh catalog, with the site's own stock rules.
   * Pure: no page, no window, so tests can call it directly.
   *
   * :param items: The requested lines, each with id and quantity.
   * :return: The checked lines with totals, or {ok: false, reason, field}.
   */
  static checkItems(items) {
    if (!Array.isArray(items) || items.length === 0 || items.length > 12) {
      return { ok: false, reason: "Daftar pesanan tidak valid.", field: "items" };
    }
    const seen = new Set();
    const lines = [];
    let total = 0;
    for (const line of items) {
      const item = SiteData.CATALOG.find((entry) => entry.id === line.id);
      if (!item) {
        return { ok: false, reason: `Sayur dengan id "${line.id}" tidak ada di katalog.`, field: "id" };
      }
      if (seen.has(line.id)) {
        return { ok: false, reason: `Sayur ${item.name} disebut dua kali. Sebut sekali saja.`, field: "id" };
      }
      seen.add(line.id);
      if (!Number.isInteger(line.quantity) || line.quantity < 1 || line.quantity > 100) {
        return { ok: false, reason: "Jumlah harus antara 1 dan 100.", field: "quantity" };
      }
      if (line.quantity > item.stock) {
        return { ok: false, reason: `Stok ${item.name} tinggal ${item.stock} ${item.unit}.`, field: "quantity" };
      }
      const lineTotal = item.price * line.quantity;
      total += lineTotal;
      lines.push({
        id: item.id,
        name: item.name,
        unit: item.unit,
        quantity: line.quantity,
        price: item.price,
        priceText: SiteData.formatIDR(item.price),
        lineTotal: lineTotal,
        lineTotalText: SiteData.formatIDR(lineTotal),
      });
    }
    return { ok: true, items: lines, total: total, totalText: SiteData.formatIDR(total) };
  }

  /**
   * Check the request with the site's rules, then ask the visitor in this window.
   *
   * :param args: The validated request.
   * :param context: The bridge's call details, with the calling site's origin.
   * :return: A refusal now, or a promise of the result or the visitor's cancel.
   */
  static start(args, context) {
    const check = OrderWindow.checkItems(args.items);
    if (!check.ok) {
      return check;
    }
    const state = {
      check: check,
      caller: OrderWindow.hostOf(context?.callerOrigin),
      done: false,
    };
    return new Promise(OrderWindow.showForm.bind(null, state));
  }

  /**
   * Show what will happen and the details form, and wait for the visitor.
   *
   * :param state: The checked order, the caller and whether the form is done.
   * :param resolve: Resolves the action with its result.
   */
  static showForm(state, resolve) {
    state.resolve = resolve;
    document.title = `Pesan di ${OrderWindow.SITE_NAME}`;
    OrderWindow.addStyles();
    document.body.classList.add("order-window");
    const box = OrderWindow.element("main", "");
    box.append(
      OrderWindow.intro(state),
      OrderWindow.summaryCard(state),
      OrderWindow.form(state, box),
    );
    document.body.append(OrderWindow.header(), box);
    state.form.elements[OrderWindow.FIELDS[0].name].focus();
  }

  /**
   * Add the site's stylesheet and this window's layout to the page head.
   */
  static addStyles() {
    // Resolved from this module, so the bridge page's own location does not matter.
    const sheet = document.createElement("link");
    sheet.rel = "stylesheet";
    sheet.href = new URL("../styles.css", import.meta.url).href;
    document.head.append(sheet, OrderWindow.element("style", OrderWindow.STYLE));
  }

  /**
   * Make the site's header, with its name, so the visitor sees whose window this is.
   *
   * :return: The header element.
   */
  static header() {
    const header = document.createElement("header");
    header.append(OrderWindow.element("span", OrderWindow.SITE_NAME, "brand"));
    return header;
  }

  /**
   * Say which site asked for this, and where the visitor's details go.
   *
   * :param state: The window's state, with the caller's host.
   * :return: The intro section.
   */
  static intro(state) {
    const intro = OrderWindow.element("section", "", "intro");
    intro.append(
      OrderWindow.element("h1", "Pesan sayur untuk diambil di warung"),
      OrderWindow.element("p", `Asisten di ${state.caller} meminta kami membuat pesanan ini untuk Anda. Ketik nama dan alamat Anda di sini, bukan di chat. Bila Anda mengonfirmasi, chat di sana hanya menerima kode pesanan dan isinya, bukan data Anda.`),
    );
    return intro;
  }

  /**
   * Show what will happen and what it costs, with the site's own terms.
   *
   * :param state: The window's state, with the checked order.
   * :return: The summary section.
   */
  static summaryCard(state) {
    const card = OrderWindow.element("section", "", "panel");
    card.setAttribute("aria-label", "Pesanan yang Anda konfirmasi");
    for (const line of state.check.items) {
      card.append(OrderWindow.element("p", `${line.quantity} x ${line.name} (${line.unit}) - ${line.lineTotalText}`));
    }
    card.append(OrderWindow.element("p", `Total: ${state.check.totalText}`));
    card.append(OrderWindow.element("p", SiteData.SHOP_FACTS.pickup));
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
    const form = OrderWindow.element("form", "", "panel");
    form.noValidate = true;
    state.form = form;
    state.messages = {};
    state.messages.request = OrderWindow.message("request");
    state.messages.request.setAttribute("role", "alert");
    const fieldset = document.createElement("fieldset");
    fieldset.append(OrderWindow.element("legend", "Data Anda"));
    for (const field of OrderWindow.FIELDS) {
      fieldset.append(OrderWindow.field(state, field));
    }
    const confirmButton = OrderWindow.element("button", OrderWindow.CONFIRM_LABEL);
    confirmButton.type = "submit";
    const cancelButton = OrderWindow.element("button", "Batalkan", "secondary");
    cancelButton.type = "button";
    const actions = OrderWindow.element("div", "", "actions");
    actions.append(confirmButton, cancelButton);
    form.append(state.messages.request, fieldset, actions);
    form.addEventListener("submit", OrderWindow.submit.bind(null, state, box));
    cancelButton.addEventListener("click", OrderWindow.cancel.bind(null, state, box));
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
    const id = `order-${field.name}`;
    const wrap = OrderWindow.element("div", "", "field");
    const label = OrderWindow.element("label", field.label);
    label.htmlFor = id;
    const input = document.createElement("input");
    input.id = id;
    input.name = field.name;
    input.type = field.type;
    input.autocomplete = field.autocomplete;
    input.maxLength = field.maxLength;
    input.required = true;
    state.messages[field.name] = OrderWindow.message(field.name);
    input.setAttribute("aria-describedby", state.messages[field.name].id);
    wrap.append(label, input, state.messages[field.name]);
    return wrap;
  }

  /**
   * Check the details with the site's rules, and make the order when they pass.
   *
   * :param state: The window's state, with the form and the resolver.
   * :param box: The window's content, replaced once the order is made.
   * :param event: The submit event.
   */
  static submit(state, box, event) {
    event.preventDefault();
    if (state.done) {
      return;
    }
    const details = {};
    for (const field of OrderWindow.FIELDS) {
      details[field.name] = state.form.elements[field.name].value;
    }
    const errors = OrderWindow.detailErrors(details);
    OrderWindow.showErrors(state, errors);
    if (Object.keys(errors).length > 0) {
      return;
    }
    // The order lives only in this window: a real site sends it to its own server here.
    const done = {
      code: OrderWindow.makeCode("RP"),
      items: state.check.items,
      total: state.check.total,
      totalText: state.check.totalText,
      name: details.customerName.trim(),
      address: details.address.trim(),
    };
    state.done = true;
    box.replaceChildren(OrderWindow.confirmation(state, done));
    state.resolve(OrderWindow.result(done));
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
      errors.address = "Alamat wajib diisi.";
    } else if (address.length > 200) {
      errors.address = "Alamat maksimal 200 karakter.";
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
   * :param done: The order, with its reference.
   * :return: The confirmation section.
   */
  static confirmation(state, done) {
    const box = OrderWindow.element("section", "", "confirmation");
    box.append(
      OrderWindow.element("h2", "Pesanan dibuat"),
      OrderWindow.element("p", "Kode pesanan Anda:"),
      OrderWindow.element("p", done.code, "code"),
      OrderWindow.element("p", `${done.items.map((line) => `${line.quantity} x ${line.name}`).join(", ")} - Total ${done.totalText}`),
      OrderWindow.element("p", `${done.name}, ${done.address}`),
      OrderWindow.element("p", `Jendela ini menutup sekarang. Chat di ${state.caller} juga menampilkan kode ini.`),
    );
    return box;
  }

  /**
   * End the action without an order, after the visitor clicks Cancel.
   *
   * :param state: The resolver, the caller's host and whether the form is done.
   * :param box: The window's content.
   */
  static cancel(state, box) {
    if (state.done) {
      return;
    }
    state.done = true;
    const notice = OrderWindow.element("section", "", "panel");
    notice.append(
      OrderWindow.element("h2", "Dibatalkan"),
      OrderWindow.element("p", `Tidak ada pesanan dibuat. Jendela ini menutup sekarang, dan chat di ${state.caller} berlanjut.`),
    );
    box.replaceChildren(notice);
    state.resolve({
      ok: false,
      reason: "The visitor cancelled in this site's window. Nothing was ordered.",
    });
  }

  /**
   * Describe the result for the calling assistant. It leaves out what the visitor typed:
   * that stays in this site's window.
   *
   * :param done: The order, with its reference.
   * :return: The reference and what was done.
   */
  static result(done) {
    return {
      ok: true,
      reference: done.code,
      items: done.items.map((line) => `${line.quantity} x ${line.name}`),
      total: done.total,
      totalText: done.totalText,
      note: "Ordered. The visitor checked the order and typed their details in this site's window, which has now closed.",
    };
  }

  /**
   * Make a reference code from the current time, so two orders do not share one.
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
    const line = OrderWindow.element("p", "", "field-error");
    line.id = `order-${name}-error`;
    line.hidden = true;
    return line;
  }
}
