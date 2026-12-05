// Registers this website's operations with the agent runtime.
// agent-manifest.json loads this module through "actions.module". Only the names in
// "actions.agentTools" become model tools, called website_<name>.
//
// Each action wraps an operation of the running shop page (App.page). The business
// rules stay in js/sayur-page.js and js/sayur-data.js. Operations return
// {ok: false, reason, field} when they refuse input, before changing anything, and
// throw only on unexpected failures. A throw is reported as "unknown".
// js/app.js is imported by the same URL that index.html uses, so there is one page state.
import { App } from "./js/app.js";

/**
 * Describes the shop's operations as actions the agents can call.
 *
 * Each action wraps a function the page already uses, so the assistant and the manual
 * UI share one set of rules. The runtime validates arguments against inputSchema before
 * execute runs, and asks the visitor to confirm "irreversible" actions first.
 */
class SiteActions {
  /**
   * Register every site action with the runtime.
   *
   * :param actions: The runtime registry facade with a register(definition) method.
   */
  static registerActions(actions) {
    actions.register(SiteActions.readStateAction());
    actions.register(SiteActions.addItemAction());
    actions.register(SiteActions.setCartQuantitiesAction());
    actions.register(SiteActions.placeOrderAction());
  }

  /**
   * Describe the read action that returns the page's data and current state.
   *
   * :return: The action definition.
   */
  static readStateAction() {
    return {
      name: "get_shop_state",
      description: "Read the actual vegetable catalog (name, price in rupiah, unit, stock), the shop's facts (opening hours, address, pickup and delivery notes), the current basket with its total and version, and the latest order made in this tab. Call it before answering about catalog, prices, stock or the basket, and again in each turn that needs it: the visitor can also use the page.",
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
   * Describe a reversible write the agent may run without a confirmation dialog.
   *
   * :return: The action definition.
   */
  static addItemAction() {
    return {
      name: "add_item",
      description: "Call it only when the visitor asks, with an id from website_get_shop_state. Add a quantity of one vegetable to the visible basket, keeping existing items. Returns the updated state with the new version, or ok false with a reason. Does not place an order.",
      // "write" runs immediately. Use it only for changes the visitor can undo on the page.
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["id", "quantity"],
        properties: {
          // An enum of real IDs stops the model from inventing items.
          id: {
            type: "string",
            enum: App.page.catalogIds(),
            description: "Vegetable id from website_get_shop_state.",
          },
          quantity: {
            type: "integer",
            minimum: 1,
            maximum: 100,
            description: "How many to add, in the item's unit (ikat, kg, papan, or bungkus).",
          },
        },
      },
      execute: SiteActions.addItem,
    };
  }

  /**
   * Add an item through the site's own basket function.
   *
   * :param args: The validated arguments with id and quantity.
   * :return: The updated page state, which becomes the tool receipt.
   */
  static addItem(args) {
    return App.page.addItem(args.id, args.quantity);
  }

  /**
   * Describe the write that sets exact basket quantities.
   *
   * :return: The action definition.
   */
  static setCartQuantitiesAction() {
    return {
      name: "set_cart_quantities",
      description: "Call it only when the visitor asks to change or remove items in the basket. Set exact quantities for the listed items; 0 removes an item. Checks every line before changing any, so a refused change keeps the basket as it was. Returns the updated state with the new version, or ok false with a reason. Does not place an order.",
      effect: "write",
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
                  enum: App.page.catalogIds(),
                  description: "Vegetable id from website_get_shop_state.",
                },
                quantity: {
                  type: "integer",
                  minimum: 0,
                  maximum: 100,
                  description: "Exact quantity to keep in the basket; 0 removes the item.",
                },
              },
            },
            description: "The items to set, each once.",
          },
        },
      },
      execute: SiteActions.setCartQuantities,
    };
  }

  /**
   * Set quantities through the site's own basket function.
   *
   * :param args: The validated arguments with items.
   * :return: The updated page state, which becomes the tool receipt.
   */
  static setCartQuantities(args) {
    return App.page.setCartQuantities(args.items);
  }

  /**
   * Describe the irreversible operation that the visitor must confirm.
   *
   * :return: The action definition.
   */
  static placeOrderAction() {
    return {
      name: "place_order",
      description: "Place the pickup order for the current basket. First ask for the visitor's name and address. In the turn you call it, first call website_get_shop_state and wait for its result: this needs its current version, and results from earlier turns are not kept. The browser asks the visitor to confirm. The site refuses a stale expectedVersion, an empty basket, or a basket larger than the stock. Returns the receipt with the order code. Payment is at the shop on pickup; this site takes no payment.",
      // "irreversible" makes the runtime open a confirmation dialog before execute runs.
      effect: "irreversible",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["customerName", "address", "expectedVersion"],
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
            description: "The address the visitor gave (pickup contact, or delivery address for a courier order through PasarKu).",
          },
          note: {
            type: "string",
            maxLength: 200,
            description: "A note the visitor gave. Optional.",
          },
          expectedVersion: {
            type: "integer",
            minimum: 0,
            description: "The latest basket version in this turn: from website_get_shop_state, or from a basket change made after that read.",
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
