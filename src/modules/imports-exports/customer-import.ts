import type { z } from "zod";
import { createCustomerSchema } from "@/modules/customers/customer.schemas";

export const CUSTOMER_IMPORT_FIELDS = [
  "name",
  "customerCode",
  "customerType",
  "primaryContactName",
  "phone",
  "email",
  "gstin",
  "pan",
  "paymentTerms",
  "notes",
] as const;

export type CustomerImportField = (typeof CUSTOMER_IMPORT_FIELDS)[number];

export interface CustomerImportRowError {
  rowNumber: number;
  message: string;
}

export type ValidatedCustomerRow = z.infer<typeof createCustomerSchema> & {
  rowNumber: number;
};

export function validateCustomerImportRows(
  rawRows: Array<Record<string, string>>,
  columnMapping: Partial<Record<CustomerImportField, string>> = {}
) {
  const validRows: ValidatedCustomerRow[] = [];
  const errors: CustomerImportRowError[] = [];
  const seenCodes = new Set<string>();

  const getCol = (
    row: Record<string, string>,
    field: CustomerImportField
  ): string => {
    const mappedHeader = columnMapping[field] || field;
    return (row[mappedHeader] ?? "").trim();
  };

  rawRows.forEach((row, index) => {
    const rowNumber = index + 2; // 1-indexed header + 1-indexed data
    const candidate = {
      name: getCol(row, "name"),
      customerCode: getCol(row, "customerCode"),
      customerType: getCol(row, "customerType") || "RETAILER",
      primaryContactName: getCol(row, "primaryContactName"),
      phone: getCol(row, "phone"),
      email: getCol(row, "email"),
      gstin: getCol(row, "gstin").toUpperCase(),
      pan: getCol(row, "pan").toUpperCase(),
      paymentTerms: getCol(row, "paymentTerms"),
      notes: getCol(row, "notes"),
    };

    const parsed = createCustomerSchema.safeParse(candidate);
    if (!parsed.success) {
      const issues = parsed.error.issues
        .map((i) => `${i.path.join(".") || "row"}: ${i.message}`)
        .join("; ");
      errors.push({ rowNumber, message: issues });
      return;
    }

    const code = parsed.data.customerCode?.trim();
    if (code) {
      if (seenCodes.has(code)) {
        errors.push({
          rowNumber,
          message: `Duplicate customerCode '${code}' within file`,
        });
        return;
      }
      seenCodes.add(code);
    }

    validRows.push({ ...parsed.data, rowNumber });
  });

  return {
    totalRows: rawRows.length,
    validRows,
    errors,
  };
}
