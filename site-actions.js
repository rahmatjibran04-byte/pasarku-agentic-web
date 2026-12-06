// Registers this website's operations with the agent runtime.
// agent-manifest.json loads this module through "actions.module". Only the names in
// "actions.agentTools" become model tools, called website_<name>.
//
// Each action wraps an operation of the running hub page (App.page). The business
// rules stay in js/hub-page.js and js/hub-data.js. Operations return
// {ok: false, reason, field} when they refuse input, before changing anything, and
// throw only on unexpected failures. A throw is reported as "unknown".
// js/app.js is imported by the same URL that index.html uses, so there is one page state.
import { App } from "./js/app.js";
import { HubData } from "./js/hub-data.js";

/**
 * Describes the hub's operations as actions the agents can call.
 *
 * Each action wraps a function the page already uses, so the assistant and the manual
 * UI share one set of rules. The runtime validates arguments against inputSchema before
 * execute runs, and asks the visitor to confirm "irreversible" actions first.
 *
 * The prices and fees here come from the hub's own copies of the peers' public data
 * (js/hub-data.js). The assistant also asks each peer site to confirm live stock,
 * prices and fees with its partner tool before building the basket.
 */
class SiteActions {
  /**
   * Register every site action with the runtime.
   *
   * :param actions: The runtime registry facade with a register(definition) method.
   */
  static registerActions(actions) {
    actions.register(SiteActions.readStateAction());
    actions.register(SiteActions.searchProduceAction());
    actions.register(SiteActions.searchBakeryAction());
    actions.register(SiteActions.quoteDeliveryAction());
    actions.register(SiteActions.buildBasketAction());
    actions.register(SiteActions.placeOrderAction());
  }

  /**
   * Describe the read action that returns the page's data and current state.
   *
   * :return: The action definition.
   */
  static readStateAction() {
    return {
      name: "get_hub_state",
      description: "Read the three peer shops with their links, the combined basket with its goods total and version, the latest delivery quote and the latest receipt made in this tab. Call it before answering about the basket, the shops or an order, and again in each turn that needs it: the visitor can also use the page.",
      effect: "read",
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: SiteActions.readState,
    };
  }

  /**
   * Return a fresh copy of the page state.
   *
   * :return: The page state as plain JSON data.
   */
  static readState() {
    return App.page.getState();
  }

  /**
   * Describe the read that searches the vegetable shop's catalog.
   *
   * :return: The action definition.
   */
  static searchProduceAction() {
    return {
      name: "search_produce",
      description: "Search the Sayur Segar catalog by name (empty query lists everything): id, name, price in rupiah, unit and stock. Changes nothing. Call it before adding vegetables to the basket, and confirm live stock with the sayur_segar partner tool first.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: {
          query: {
            type: "string",
            maxLength: 80,
            description: "Part of a vegetable name, such as wortel. Empty lists the whole catalog.",
          },
        },
      },
      execute: SiteActions.searchProduce,
    };
  }

  /**
   * Search through the page's own catalog function.
   *
   * :param args: The validated arguments with an optional query.
   * :return: The matching vegetables.
   */
  static searchProduce(args) {
    return App.page.searchProduce(args.query);
  }

  /**
   * Describe the read that searches the bakery's catalog.
   *
   * :return: The action definition.
   */
  static searchBakeryAction() {
    return {
      name: "search_bakery",
      description: "Search the Roti Pagi catalog by name (empty query lists everything): id, name, price in rupiah, unit and stock. Changes nothing. Call it before adding bread to the basket, and confirm live stock with the roti_pagi partner tool first.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: {
          query: {
            type: "string",
            maxLength: 80,
            description: "Part of a bread name, such as tawar. Empty lists the whole catalog.",
          },
        },
      },
      execute: SiteActions.searchBakery,
    };
  }

  /**
   * Search through the page's own catalog function.
   *
   * :param args: The validated arguments with an optional query.
   * :return: The matching breads.
   */
  static searchBakery(args) {
    return App.page.searchBakery(args.query);
  }

  /**
   * Describe the read that works out one delivery fee from the tariff.
   *
   * :return: The action definition.
   */
  static quoteDeliveryAction() {
    return {
      name: "quote_delivery",
      description: "Work out the delivery fee for one zone from the courier tariff: Rp8.000 for the first 3 km, then Rp2.000 per additional km, plus Rp5.000 when express is true. Free delivery (fee Rp0, express fee still applies) when the goods total is at least Rp150.000 and the distance is at most 5 km. Without goodsTotal it uses the current basket total. Changes nothing. Call it before quoting a fee or placing an order, and confirm it with the antar_cepat partner tool first.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["zone"],
        properties: {
          zone: {
            type: "string",
            enum: HubData.zoneAreas(),
            description: "Delivery zone area from website_get_hub_state.",
          },
          goodsTotal: {
            type: "integer",
            minimum: 0,
            maximum: 10000000,
            description: "Total value of the goods, in rupiah. Defaults to the current basket total.",
          },
          express: {
            type: "boolean",
            description: "Express delivery (under 1 hour) adds Rp5.000. Defaults to false.",
          },
        },
      },
      execute: SiteActions.quoteDelivery,
    };
  }

  /**
   * Work out the fee through the page's own quote function. Pure: it stores nothing.
   *
   * :param args: The validated arguments with zone, goodsTotal and express.
   * :return: The quote with its breakdown, or {ok: false, reason} when refused.
   */
  static quoteDelivery(args) {
    return App.page.quoteDelivery(args);
  }

  /**
   * Describe the write that builds the combined basket.
   *
   * :return: The action definition.
   */
  static buildBasketAction() {
    return {
      name: "build_basket",
      description: "Call it only when the visitor asks, with the exact vegetables and breads they want, using ids from website_search_produce and website_search_bakery. Sets the whole combined basket at once; 0 removes an item, and empty lists clear the basket. Checks every line before changing any, so a refused change keeps the basket as it was. Returns the updated state with the new version, or ok false with a reason. Does not place an order.",
      // "write" runs immediately. Use it only for changes the visitor can undo on the page.
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: {
          produce: {
            type: "array",
            maxItems: 18,
            items: {
              type: "object",
              additionalProperties: false,
              required: ["id", "quantity"],
              properties: {
                id: {
                  type: "string",
                  enum: HubData.produceIds(),
                  description: "Vegetable id from website_search_produce.",
                },
                quantity: {
                  type: "integer",
                  minimum: 0,
                  maximum: 100,
                  description: "Exact quantity to keep in the basket; 0 removes the item.",
                },
              },
            },
            description: "The vegetables to keep in the basket, each once.",
          },
          bakery: {
            type: "array",
            maxItems: 12,
            items: {
              type: "object",
              additionalProperties: false,
              required: ["id", "quantity"],
              properties: {
                id: {
                  type: "string",
                  enum: HubData.bakeryIds(),
                  description: "Bread id from website_search_bakery.",
                },
                quantity: {
                  type: "integer",
                  minimum: 0,
                  maximum: 100,
                  description: "Exact quantity to keep in the basket; 0 removes the item.",
                },
              },
            },
            description: "The breads to keep in the basket, each once.",
          },
        },
      },
      execute: SiteActions.buildBasket,
    };
  }

  /**
   * Build the basket through the site's own basket function.
   *
   * :param args: The validated arguments with produce and bakery lines.
   * :return: The updated page state, which becomes the tool receipt.
   */
  static buildBasket(args) {
    return App.page.buildBasket(args);
  }

  /**
   * Describe the irreversible operation that the visitor must confirm.
   *
   * :return: The action definition.
   */
  static placeOrderAction() {
    return {
      name: "place_order",
      description: "Place the combined order for the current basket, with delivery by the courier. First ask for the visitor's name, address, delivery zone and delivery time. In the turn you call it, first call website_get_hub_state and wait for its result: this needs its current version, and results from earlier turns are not kept. Also call website_quote_delivery first, so the visitor sees the fee. The browser asks the visitor to confirm. The site refuses a stale expectedVersion, an empty basket, a time outside 08:00-20:00 WIB, or a basket larger than the stock. Returns the receipt with the order code. Payment is at the shops on pickup, or to the courier when the goods arrive; this site takes no payment.",
      // "irreversible" makes the runtime open a confirmation dialog before execute runs.
      effect: "irreversible",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["customerName", "address", "deliveryZone", "deliveryTime", "expectedVersion"],
        properties: {
          customerName: {
            type: "string",
            minLength: 1,
            maxLength: 80,
            description: "The name the visitor gave.",
          },
          address: {
            type: "string",
            minLength: 1,
            maxLength: 200,
            description: "The delivery address the visitor gave.",
          },
          deliveryZone: {
            type: "string",
            enum: HubData.zoneAreas(),
            description: "Delivery zone area from website_get_hub_state.",
          },
          deliveryTime: {
            type: "string",
            description: "Delivery time as HH:MM, between 08:00 and 20:00 WIB. The site checks the format and the hours.",
          },
          express: {
            type: "boolean",
            description: "Express delivery (under 1 hour) adds Rp5.000. Defaults to false.",
          },
          note: {
            type: "string",
            maxLength: 200,
            description: "A note the visitor gave. Optional.",
          },
          expectedVersion: {
            type: "integer",
            minimum: 0,
            description: "The latest basket version in this turn: from website_get_hub_state, or from a basket change made after that read.",
          },
        },
      },
      execute: SiteActions.placeOrder,
    };
  }

  /**
   * Order through the same function the page's own form uses.
   *
   * :param args: The validated, visitor-confirmed arguments.
   * :return: The order receipt, or {ok: false, reason} when the site refuses the order.
   * :raises Error: Only on an unexpected failure; the runtime then reports "unknown".
   */
  static placeOrder(args) {
    return App.page.submitOrder(args);
  }
}

// The runtime calls the module's registerActions export.
export const registerActions = SiteActions.registerActions;
