import { HubPage } from "./hub-page.js";

/**
 * Starts the PasarKu hub page. index.html loads this module.
 *
 * App.page is the running page. The assistant's actions and its confirmation
 * dialog use it too, so they share the page's basket and receipts.
 */
export class App {
  /** The running hub page, set when this module loads. */
  static page = null;

  /**
   * Create the hub page and connect it to the document.
   *
   * :param doc: the page's document
   * :return: the running hub page
   */
  static start(doc) {
    const page = new HubPage(doc);
    page.start();
    return page;
  }
}

App.page = App.start(document);
