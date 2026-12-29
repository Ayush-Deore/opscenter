import Decimal from "decimal.js";

Decimal.set({ precision: 20, rounding: Decimal.ROUND_HALF_UP });

export type DiscountType = "NONE" | "PERCENT" | "FIXED";

export interface DiscountSpec {
  type: DiscountType;
  value?: string | number;
}

export interface LineCalculationInput {
  productId: string;
  quantity: string | number;
  unitPrice: string | number;
  discount?: DiscountSpec;
  taxRate: string | number;
}

export interface DocumentCalculationInput {
  lines: LineCalculationInput[];
  documentDiscount?: DiscountSpec;
  sellerState?: string | null;
  buyerState?: string | null;
}

export type TaxMode = "INTRA_STATE" | "INTER_STATE" | "UNSPECIFIED";

export interface CalculatedLine {
  productId: string;
  quantity: string;
  unitPrice: string;
  grossAmount: string;
  lineDiscountType: DiscountType;
  lineDiscountValue: string;
  lineDiscountAmount: string;
  allocatedDocDiscount: string;
  taxableAmount: string;
  taxRate: string;
  taxAmount: string;
  cgstAmount: string;
  sgstAmount: string;
  igstAmount: string;
  lineTotal: string;
}

export interface TaxGroupSummary {
  taxRate: string;
  taxableAmount: string;
  cgstAmount: string;
  sgstAmount: string;
  igstAmount: string;
  totalTax: string;
}

export interface CalculatedDocument {
  taxMode: TaxMode;
  lines: CalculatedLine[];
  subtotal: string;
  totalLineDiscounts: string;
  documentDiscountType: DiscountType;
  documentDiscountValue: string;
  documentDiscountAmount: string;
  taxableTotal: string;
  cgstTotal: string;
  sgstTotal: string;
  igstTotal: string;
  totalTax: string;
  taxGroups: TaxGroupSummary[];
  grandTotal: string;
}

export class CalculationError extends Error {
  public readonly statusCode = 400;
  constructor(message: string) {
    super(message);
    this.name = "CalculationError";
  }
}

function round2(d: Decimal): Decimal {
  return d.toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
}

function computeDiscount(
  baseAmount: Decimal,
  spec: DiscountSpec | undefined,
  label: string
): { type: DiscountType; value: Decimal; amount: Decimal } {
  const type = spec?.type ?? "NONE";
  if (type === "NONE") {
    return { type: "NONE", value: new Decimal(0), amount: new Decimal(0) };
  }

  const rawVal = new Decimal(spec?.value ?? 0);
  if (rawVal.isNaN() || rawVal.isNegative()) {
    throw new CalculationError(`${label} cannot be negative`);
  }

  if (type === "PERCENT") {
    if (rawVal.greaterThan(100)) {
      throw new CalculationError(`${label} percentage cannot exceed 100%`);
    }
    const amount = round2(baseAmount.mul(rawVal).div(100));
    return { type, value: rawVal, amount };
  }

  if (rawVal.greaterThan(baseAmount)) {
    throw new CalculationError(`${label} cannot exceed ${baseAmount.toFixed(2)}`);
  }
  return { type, value: rawVal, amount: round2(rawVal) };
}

export function determineTaxMode(
  sellerState?: string | null,
  buyerState?: string | null
): TaxMode {
  const s = sellerState?.trim().toLowerCase();
  const b = buyerState?.trim().toLowerCase();
  if (!s || !b) return "UNSPECIFIED";
  return s === b ? "INTRA_STATE" : "INTER_STATE";
}

/**
 * Centralized, server-authoritative decimal pricing, discount, and GST tax engine.
 * - Line discounts apply before tax.
 * - Optional document discount is allocated proportionally across lines before tax.
 * - Intra-state splits tax 50/50 into CGST + SGST; inter-state uses IGST.
 */
export function calculateDocumentTotals(
  input: DocumentCalculationInput
): CalculatedDocument {
  if (!input.lines || input.lines.length === 0) {
    throw new CalculationError("At least one line item is required");
  }

  const taxMode = determineTaxMode(input.sellerState, input.buyerState);

  const prelimLines = input.lines.map((line, idx) => {
    const qty = new Decimal(line.quantity);
    const unitPrice = new Decimal(line.unitPrice);
    const taxRate = new Decimal(line.taxRate);

    if (qty.isNaN() || qty.lte(0)) {
      throw new CalculationError(`Line ${idx + 1}: quantity must be greater than 0`);
    }
    if (unitPrice.isNaN() || unitPrice.isNegative()) {
      throw new CalculationError(`Line ${idx + 1}: unit price cannot be negative`);
    }
    if (taxRate.isNaN() || taxRate.isNegative() || taxRate.gt(100)) {
      throw new CalculationError(`Line ${idx + 1}: tax rate must be between 0 and 100`);
    }

    const gross = round2(qty.mul(unitPrice));
    const lineDisc = computeDiscount(
      gross,
      line.discount,
      `Line ${idx + 1} discount`
    );
    const netAfterLine = gross.minus(lineDisc.amount);

    return {
      productId: line.productId,
      qty,
      unitPrice,
      gross,
      lineDisc,
      netAfterLine,
      taxRate,
    };
  });

  const subtotal = prelimLines.reduce(
    (acc, l) => acc.plus(l.gross),
    new Decimal(0)
  );
  const totalLineDiscounts = prelimLines.reduce(
    (acc, l) => acc.plus(l.lineDisc.amount),
    new Decimal(0)
  );
  const netBeforeDocDiscount = prelimLines.reduce(
    (acc, l) => acc.plus(l.netAfterLine),
    new Decimal(0)
  );

  const docDisc = computeDiscount(
    netBeforeDocDiscount,
    input.documentDiscount,
    "Document discount"
  );

  // Proportional allocation of document discount across lines (last line absorbs rounding remainder)
  let remainingDocDiscount = docDisc.amount;
  const taxGroupMap = new Map<
    string,
    {
      taxRate: Decimal;
      taxable: Decimal;
      cgst: Decimal;
      sgst: Decimal;
      igst: Decimal;
      totalTax: Decimal;
    }
  >();

  const calculatedLines: CalculatedLine[] = prelimLines.map((l, idx) => {
    let allocatedDoc = new Decimal(0);
    if (docDisc.amount.gt(0) && netBeforeDocDiscount.gt(0)) {
      if (idx === prelimLines.length - 1) {
        allocatedDoc = remainingDocDiscount;
      } else {
        allocatedDoc = round2(
          docDisc.amount.mul(l.netAfterLine).div(netBeforeDocDiscount)
        );
        remainingDocDiscount = remainingDocDiscount.minus(allocatedDoc);
      }
    }

    const taxable = l.netAfterLine.minus(allocatedDoc);
    const taxAmount = round2(taxable.mul(l.taxRate).div(100));

    let cgst = new Decimal(0);
    let sgst = new Decimal(0);
    let igst = new Decimal(0);

    if (taxMode === "INTRA_STATE") {
      cgst = round2(taxAmount.div(2));
      sgst = taxAmount.minus(cgst);
    } else {
      igst = taxAmount;
    }

    const lineTotal = taxable.plus(taxAmount);

    const rateKey = l.taxRate.toFixed(2);
    const existingGroup = taxGroupMap.get(rateKey) ?? {
      taxRate: l.taxRate,
      taxable: new Decimal(0),
      cgst: new Decimal(0),
      sgst: new Decimal(0),
      igst: new Decimal(0),
      totalTax: new Decimal(0),
    };
    existingGroup.taxable = existingGroup.taxable.plus(taxable);
    existingGroup.cgst = existingGroup.cgst.plus(cgst);
    existingGroup.sgst = existingGroup.sgst.plus(sgst);
    existingGroup.igst = existingGroup.igst.plus(igst);
    existingGroup.totalTax = existingGroup.totalTax.plus(taxAmount);
    taxGroupMap.set(rateKey, existingGroup);

    return {
      productId: l.productId,
      quantity: l.qty.toString(),
      unitPrice: l.unitPrice.toFixed(2),
      grossAmount: l.gross.toFixed(2),
      lineDiscountType: l.lineDisc.type,
      lineDiscountValue: l.lineDisc.value.toFixed(2),
      lineDiscountAmount: l.lineDisc.amount.toFixed(2),
      allocatedDocDiscount: allocatedDoc.toFixed(2),
      taxableAmount: taxable.toFixed(2),
      taxRate: l.taxRate.toFixed(2),
      taxAmount: taxAmount.toFixed(2),
      cgstAmount: cgst.toFixed(2),
      sgstAmount: sgst.toFixed(2),
      igstAmount: igst.toFixed(2),
      lineTotal: lineTotal.toFixed(2),
    };
  });

  const taxableTotal = netBeforeDocDiscount.minus(docDisc.amount);
  const taxGroups: TaxGroupSummary[] = Array.from(taxGroupMap.values())
    .sort((a, b) => a.taxRate.cmp(b.taxRate))
    .map((g) => ({
      taxRate: g.taxRate.toFixed(2),
      taxableAmount: g.taxable.toFixed(2),
      cgstAmount: g.cgst.toFixed(2),
      sgstAmount: g.sgst.toFixed(2),
      igstAmount: g.igst.toFixed(2),
      totalTax: g.totalTax.toFixed(2),
    }));

  const cgstTotal = Array.from(taxGroupMap.values()).reduce(
    (acc, g) => acc.plus(g.cgst),
    new Decimal(0)
  );
  const sgstTotal = Array.from(taxGroupMap.values()).reduce(
    (acc, g) => acc.plus(g.sgst),
    new Decimal(0)
  );
  const igstTotal = Array.from(taxGroupMap.values()).reduce(
    (acc, g) => acc.plus(g.igst),
    new Decimal(0)
  );
  const totalTax = cgstTotal.plus(sgstTotal).plus(igstTotal);
  const grandTotal = taxableTotal.plus(totalTax);

  return {
    taxMode,
    lines: calculatedLines,
    subtotal: subtotal.toFixed(2),
    totalLineDiscounts: totalLineDiscounts.toFixed(2),
    documentDiscountType: docDisc.type,
    documentDiscountValue: docDisc.value.toFixed(2),
    documentDiscountAmount: docDisc.amount.toFixed(2),
    taxableTotal: taxableTotal.toFixed(2),
    cgstTotal: cgstTotal.toFixed(2),
    sgstTotal: sgstTotal.toFixed(2),
    igstTotal: igstTotal.toFixed(2),
    totalTax: totalTax.toFixed(2),
    taxGroups,
    grandTotal: grandTotal.toFixed(2),
  };
}
