// Registers this website's operations with the agent runtime.
// agent-manifest.json loads this module through "actions.module". Only the names in
// "actions.agentTools" become model tools, called website_<name>.
//
// Each action wraps an operation of the running courier page (App.page). The business
// rules stay in js/kurir-page.js and js/kurir-data.js. Operations return
// {ok: false, reason, field} when they refuse input, before changing anything, and
// throw only on unexpected failures. A throw is reported as "unknown".
// js/app.js is imported by the same URL that index.html uses, so there is one page state.
import { App } from "./js/app.js";
import { SiteData } from "./js/kurir-data.js";

/**
 * Describes the courier's operations as actions the agents can call.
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
    actions.register(SiteActions.quoteAction());
    actions.register(SiteActions.bookDeliveryAction());
  }

  /**
   * Describe the read action that returns the page's data and current state.
   *
   * :return: The action definition.
   */
  static readStateAction() {
    return {
      name: "get_courier_state",
      description: "Read the courier's delivery zones with distances and fees, the tariff formula and rules (hours, free delivery, express fee), the latest quote and the latest booking made in this tab. Call it before answering about zones, fees or hours, and again in each turn that needs it: the visitor can also use the page.",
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
   * Describe the read that works out one delivery fee from the tariff.
   *
   * :return: The action definition.
   */
  static quoteAction() {
    return {
      name: "get_delivery_quote",
      description: "Work out the delivery fee for one zone from the tariff: Rp8.000 for the first 3 km, then Rp2.000 per additional km, plus Rp5.000 when express is true. Free delivery (fee Rp0, express fee still applies) when the goods total is at least Rp150.000 and the distance is at most 5 km. Changes nothing. Call it before quoting a fee or booking a delivery.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["zone", "goodsTotal"],
        properties: {
          zone: {
            type: "string",
            enum: SiteData.zoneAreas(),
            description: "Delivery zone area from website_get_courier_state.",
          },
          goodsTotal: {
            type: "integer",
            minimum: 0,
            maximum: 10000000,
            description: "Total value of the goods being delivered, in rupiah.",
          },
          express: {
            type: "boolean",
            description: "Express delivery (under 1 hour) adds Rp5.000. Defaults to false.",
          },
        },
      },
      execute: SiteActions.quote,
    };
  }

  /**
   * Work out the fee through the site's own tariff function. Pure: it stores nothing.
   *
   * :param args: The validated arguments with zone, goodsTotal and express.
   * :return: The quote with its breakdown, or {ok: false, reason} when refused.
   */
  static quote(args) {
    return SiteData.quote(args);
  }

  /**
   * Describe the irreversible operation that the visitor must confirm.
   *
   * :return: The action definition.
   */
  static bookDeliveryAction() {
    return {
      name: "book_delivery",
      description: "Book a delivery for goods to an address in one of the 6 zones. First ask for the visitor's name, address, zone and delivery time. In the turn you call it, first call website_get_delivery_quote and wait for its result: the visitor must see the fee before confirming. The browser asks the visitor to confirm. The site refuses a time outside 08:00-20:00 WIB, an unknown zone, or a bad goods total. Returns the booking with its code. Payment is to the courier when the goods arrive; this site takes no payment.",
      // "irreversible" makes the runtime open a confirmation dialog before execute runs.
      effect: "irreversible",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["customerName", "address", "zone", "deliveryTime", "goodsTotal"],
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
          zone: {
            type: "string",
            enum: SiteData.zoneAreas(),
            description: "Delivery zone area from website_get_courier_state.",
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
      execute: SiteActions.bookDelivery,
    };
  }

  /**
   * Book through the same function the page's own form uses.
   *
   * :param args: The validated, visitor-confirmed arguments.
   * :return: The booking, or {ok: false, reason} when the site refuses it.
   * :raises Error: Only on an unexpected failure; the runtime then reports "unknown".
   */
  static bookDelivery(args) {
    return App.page.submitBooking(args);
  }
}

// The runtime calls the module's registerActions export.
export const registerActions = SiteActions.registerActions;
