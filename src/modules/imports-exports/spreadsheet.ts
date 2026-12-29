import ExcelJS from "exceljs";
import Papa from "papaparse";

export const MAX_IMPORT_FILE_BYTES = 5 * 1024 * 1024; // 5 MB

export interface ParsedSpreadsheet {
  headers: string[];
  rows: Array<Record<string, string>>;
}

export async function parseSpreadsheet(
  buffer: Buffer,
  fileName: string
): Promise<ParsedSpreadsheet> {
  if (buffer.byteLength > MAX_IMPORT_FILE_BYTES) {
    throw new Error("File exceeds maximum size of 5 MB");
  }

  const lower = fileName.toLowerCase();
  if (lower.endsWith(".csv")) {
    const text = buffer.toString("utf8").replace(/^\uFEFF/, "");
    const parsed = Papa.parse<Record<string, string>>(text, {
      header: true,
      skipEmptyLines: true,
      transformHeader: (h) => h.trim(),
    });
    if (parsed.errors.length > 0 && parsed.data.length === 0) {
      throw new Error(`CSV parse error: ${parsed.errors[0].message}`);
    }
    const headers = parsed.meta.fields ?? [];
    const rows = parsed.data.map((row) => {
      const clean: Record<string, string> = {};
      for (const h of headers) {
        clean[h] = String(row[h] ?? "").trim();
      }
      return clean;
    });
    return { headers, rows };
  }

  if (lower.endsWith(".xlsx")) {
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(buffer as unknown as ArrayBuffer);
    const sheet = workbook.worksheets[0];
    if (!sheet) {
      throw new Error("XLSX workbook contains no worksheets");
    }

    const headers: string[] = [];
    const rows: Array<Record<string, string>> = [];

    sheet.eachRow((row, rowNumber) => {
      const values = row.values as Array<unknown>;
      if (rowNumber === 1) {
        for (let i = 1; i < values.length; i++) {
          headers.push(String(values[i] ?? "").trim());
        }
        return;
      }

      const record: Record<string, string> = {};
      let hasValue = false;
      for (let i = 0; i < headers.length; i++) {
        const cellVal = values[i + 1];
        const str =
          cellVal && typeof cellVal === "object" && "text" in cellVal
            ? String((cellVal as { text: unknown }).text ?? "").trim()
            : String(cellVal ?? "").trim();
        if (str !== "") hasValue = true;
        record[headers[i]] = str;
      }
      if (hasValue) rows.push(record);
    });

    return { headers, rows };
  }

  throw new Error("Unsupported file format. Please upload a .csv or .xlsx file.");
}

export function buildCsvBuffer(
  headers: string[],
  rows: Array<Array<string | number | null | undefined>>
): Buffer {
  const csv = Papa.unparse({
    fields: headers,
    data: rows.map((r) => r.map((v) => (v === null || v === undefined ? "" : v))),
  });
  return Buffer.from(`\uFEFF${csv}`, "utf8");
}

export async function buildXlsxBuffer(
  sheetName: string,
  headers: string[],
  rows: Array<Array<string | number | null | undefined>>
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet(sheetName);
  sheet.addRow(headers);
  for (const row of rows) {
    sheet.addRow(row.map((v) => (v === null || v === undefined ? "" : v)));
  }
  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}
