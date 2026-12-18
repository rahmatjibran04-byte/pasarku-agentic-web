import { KurirPage } from "./kurir-page.js";

/**
 * Starts the courier page. index.html loads this module.
 *
 * App.page is the running page. The assistant's actions and its confirmation
 * dialog use it too, so they share the page's quotes and bookings.
 */
export class App {
  /** The running courier page, set when this module loads. */
  static page = null;

  /**
   * Create the courier page and connect it to the document.
   *
   * :param doc: the page's document
   * :return: the running courier page
   */
  static start(doc) {
    const page = new KurirPage(doc);
    page.start();
    return page;
  }
}

App.page = App.start(document);
// The artifact page script stores its booking through this same page object.
globalThis.__antarCepatPage = App.page;
