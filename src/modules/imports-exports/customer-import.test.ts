import { describe, expect, it } from "vitest";
import { validateCustomerImportRows } from "./customer-import";
import {
  buildCsvBuffer,
  buildXlsxBuffer,
  parseSpreadsheet,
} from "./spreadsheet";

describe("spreadsheet & customer import", () => {
  it("builds and parses CSV with UTF-8 BOM", async () => {
    const buf = buildCsvBuffer(
      ["name", "customerType", "phone"],
      [["Metro Mart", "RETAILER", "9876543210"]]
    );
    expect(buf.toString("utf8").startsWith("\uFEFF")).toBe(true);

    const parsed = await parseSpreadsheet(buf, "customers.csv");
    expect(parsed.headers).toEqual(["name", "customerType", "phone"]);
    expect(parsed.rows).toHaveLength(1);
    expect(parsed.rows[0].name).toBe("Metro Mart");
  });

  it("builds and parses XLSX workbook", async () => {
    const buf = await buildXlsxBuffer(
      "Customers",
      ["name", "customerType", "gstin"],
      [["Apex Traders", "DEALER", "27AABCU9603R1ZM"]]
    );
    const parsed = await parseSpreadsheet(buf, "customers.xlsx");
    expect(parsed.rows).toHaveLength(1);
    expect(parsed.rows[0].gstin).toBe("27AABCU9603R1ZM");
  });

  it("reports row-level validation errors and duplicate codes in file", () => {
    const result = validateCustomerImportRows([
      { name: "Valid Co", customerCode: "C-01", customerType: "RETAILER" },
      { name: "Dup Code Co", customerCode: "C-01", customerType: "DEALER" },
      { name: "Bad GSTIN Co", customerCode: "C-02", gstin: "INVALID" },
    ]);

    expect(result.validRows).toHaveLength(1);
    expect(result.errors).toHaveLength(2);
    expect(result.errors[0].rowNumber).toBe(3);
    expect(result.errors[1].rowNumber).toBe(4);
  });
});
