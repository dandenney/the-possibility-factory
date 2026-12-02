import { describe, expect, it } from "vitest";
import { parseOptions, parseResults } from "./parse.ts";

const card = (name: string, icon: string, products: string[], lat = "27.769162") => `
<article class="card finder_location" data-latitude="${lat}" data-longitude="-82.636809">
  <h2 class="finder_dba_text" tabindex="0">${name}</h2>
  <svg class="svg_icon ${icon}"></svg>
  <a href="#" class="finder_address" target="_blank">
    <span>250 3RD ST S</span>, <span class="finder_address_city">SAINT PETERSBURG</span>, <span class="finder_address_state">FL</span>
  </a>
  ${products.map((p) => `<div class="popover_card_item col">${p}</div>`).join("")}
</article>`;

describe("parseResults", () => {
  it("reads stores, products and premise type", () => {
    const html = card("PUBLIX SUPER MARKET", "icon_store", ["Dragons Milk", "DM Crimson Keep"]) + card("VOODOO BREWING CO.", "on_prem_icon", ["Dragon&#39;s Share Cherry"]) + '<button id="more_results_button">';
    const { stores, more } = parseResults(html);
    expect(more).toBe(true);
    expect(stores).toHaveLength(2);
    expect(stores[0]).toMatchObject({ name: "PUBLIX SUPER MARKET", address: "250 3RD ST S", city: "SAINT PETERSBURG", state: "FL", lat: 27.769162, onPremise: false, products: ["Dragons Milk", "DM Crimson Keep"] });
    expect(stores[1]).toMatchObject({ onPremise: true, products: ["Dragon's Share Cherry"] });
  });

  it("drops cards with no coordinates and reports no more pages", () => {
    const { stores, more } = parseResults(card("NOWHERE", "icon_store", ["Dragons Milk"], ""));
    expect(stores).toEqual([]);
    expect(more).toBe(false);
  });
});

describe("parseOptions", () => {
  it("skips the blank Any option", () => {
    expect(parseOptions('<option value="">Any</option><option value="Dragons Milk">x</option><option value="Full Circle">y</option>')).toEqual(["Dragons Milk", "Full Circle"]);
  });
});
