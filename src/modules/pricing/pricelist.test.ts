import { describe, expect, it } from "vitest";
import { selectEffectivePrice } from "./pricelist.service";

describe("price list resolution", () => {
  it("prefers active price list unit price over base selling price", () => {
    const res = selectEffectivePrice("100.00", "85.00", "Wholesale Tier A");
    expect(res).toEqual({
      unitPrice: "85.00",
      source: "PRICE_LIST",
      priceListName: "Wholesale Tier A",
    });
  });

  it("falls back to base selling price when product is not in price list", () => {
    const res = selectEffectivePrice("100.00", null, "Wholesale Tier A");
    expect(res).toEqual({
      unitPrice: "100.00",
      source: "BASE_PRICE",
    });
  });
});
