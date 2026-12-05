// The actions this site shares with other agent sites, through its action bridge.
// The build names this file in bridge/agent-manifest.json. When another site's assistant
// calls this site, the bridge loads it in a hidden frame on this site's origin, which has
// no page. Only the names in the manifest's "actions.agentTools" reach a partner's agents.
//
// The reads shared here return only what the public page shows: the zones with distances
// and fees, the tariff formula and rules, and a fee worked out from them. They return no
// booking and nothing about one visitor, so their callerOrigins is EVERY_SITE. The write
// shared here is a delivery booked in this site's own window (bridge/book-window.js):
// only the PasarKu hub may make it, as an exact origin, and the visitor types their own
// details in that window.
import { SiteData } from "../js/kurir-data.js";
import { BookWindow } from "./book-window.js";

/**
 * Shares this site's tariff reads with the agent sites that call its network.
 *
 * A partner's agent calls them from the partner's page. Each read runs here, in a hidden
 * frame on this site's origin, with this site's own code. Nothing here can see the page
 * or what one visitor did on it, such as a booking.
 */
class BridgeActions {
  /**
   * Every site on the web, for reads that return only what the public page shows, such
   * as zones, prices or rules.
   */
  static EVERY_SITE = ["*"];

  /**
   * Register the shared reads and the booking.
   *
   * :param actions: The runtime registry facade with a register(definition) method.
   */
  static registerActions(actions) {
    actions.register(BridgeActions.readStateAction());
    actions.register(BridgeActions.quoteAction());
    actions.register(BookWindow.definition());
  }

  /**
   * Describe the shared read of the courier's zones, tariff and facts.
   *
   * :return: The action definition.
   */
  static readStateAction() {
    return {
      // The page's own action has the same name and input, so the network's instructions
      // fit both.
      name: "get_courier_state",
      description: "Read the delivery zones with distances and fees, the tariff formula and rules (hours, free delivery, express fee). Changes nothing. Call it before answering about zones, fees or hours.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.EVERY_SITE,
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: BridgeActions.readState,
    };
  }

  /**
   * Read the site's data and facts. No page is loaded: the bridge frame has none.
   *
   * :return: The zones, tariff, rules and facts.
   */
  static readState() {
    return {
      courier: "Antar Cepat",
      zones: SiteData.ZONES.map((zone) => ({ ...zone })),
      formula: { ...SiteData.FORMULA },
      rules: { ...SiteData.RULES },
      facts: { ...SiteData.SHOP_FACTS },
    };
  }

  /**
   * Describe the shared read that works out one delivery fee from the tariff.
   *
   * :return: The action definition.
   */
  static quoteAction() {
    return {
      // The page's own action has the same name and input, so the network's instructions
      // fit both.
      name: "get_delivery_quote",
      description: "Work out the delivery fee for one zone from the tariff: Rp8.000 for the first 3 km, then Rp2.000 per additional km, plus Rp5.000 when express is true. Free delivery (fee Rp0, express fee still applies) when the goods total is at least Rp150.000 and the distance is at most 5 km. Changes nothing.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.EVERY_SITE,
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["zone", "goodsTotal"],
        properties: {
          zone: {
            type: "string",
            enum: SiteData.zoneAreas(),
            description: "Delivery zone area from get_courier_state.",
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
      execute: BridgeActions.quote,
    };
  }

  /**
   * Work out the fee through the site's own tariff function. No page is loaded.
   *
   * :param args: The validated arguments with zone, goodsTotal and express.
   * :return: The quote with its breakdown, or {ok: false, reason} when refused.
   */
  static quote(args) {
    return SiteData.quote(args);
  }
}

// The bridge calls the module's registerActions export.
export const registerActions = BridgeActions.registerActions;
