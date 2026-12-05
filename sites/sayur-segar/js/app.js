import { SayurPage } from "./sayur-page.js";

/**
 * Starts the shop page. index.html loads this module.
 *
 * App.page is the running page. The assistant's actions and its confirmation
 * dialog use it too, so they share the page's basket and orders.
 */
export class App {
  /** The running shop page, set when this module loads. */
  static page = null;

  /**
   * Create the shop page and connect it to the document.
   *
   * :param doc: the page's document
   * :return: the running shop page
   */
  static start(doc) {
    const page = new SayurPage(doc);
    page.start();
    return page;
  }
}

App.page = App.start(document);
