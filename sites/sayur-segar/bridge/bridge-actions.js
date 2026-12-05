// The actions this site shares with other agent sites, through its action bridge.
// The build names this file in bridge/agent-manifest.json. When another site's assistant
// calls this site, the bridge loads it in a hidden frame on this site's origin, which has
// no page. Only the names in the manifest's "actions.agentTools" reach a partner's agents.
//
// The one read shared here returns only what the public page shows: the catalog
// (names, prices, units, stock) and the shop's facts (hours, address, pickup and
// delivery notes). It returns no basket, no order, and nothing about one visitor, so
// its callerOrigins is EVERY_SITE. The PasarKu hub will call it (E6); listing the
// hub's exact origin instead is a later tightening step once the hub's host is known.
import { SiteData } from "../js/sayur-data.js";
import { OrderWindow } from "./order-window.js";

/**
 * Shares this site's catalog read with the agent sites that call its network.
 *
 * A partner's agent calls it from the partner's page. The read runs here, in a hidden
 * frame on this site's origin, with this site's own code. Nothing here can see the page
 * or what one visitor did on it, such as a basket.
 */
class BridgeActions {
  /**
   * Every site on the web, for a read that returns only what the public page shows, such
   * as times, prices or a menu.
   */
  static EVERY_SITE = ["*"];

  /**
   * Register the shared read.
   *
   * :param actions: The runtime registry facade with a register(definition) method.
   */
  static registerActions(actions) {
    actions.register(BridgeActions.readStateAction());
    actions.register(OrderWindow.definition());
  }

  /**
   * Describe the shared read of the site's catalog and facts.
   *
   * :return: The action definition.
   */
  static readStateAction() {
    return {
      // The page's own action has the same name and input, so the network's instructions
      // fit both.
      name: "get_shop_state",
      description: "Read the vegetable catalog (name, price in rupiah, unit, stock) and the shop's facts (opening hours, address, pickup and delivery notes). Changes nothing. Call it before answering about catalog or prices.",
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
   * :return: The catalog and the shop's facts.
   */
  static readState() {
    return {
      shop: "Sayur Segar",
      catalog: SiteData.CATALOG.map((item) => ({
        id: item.id,
        name: item.name,
        price: item.price,
        priceText: SiteData.formatIDR(item.price),
        unit: item.unit,
        stock: item.stock,
      })),
      facts: { ...SiteData.SHOP_FACTS },
    };
  }
}

// The bridge calls the module's registerActions export.
export const registerActions = BridgeActions.registerActions;
