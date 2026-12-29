import React from "react";
import {
  Document,
  Image,
  Page,
  StyleSheet,
  Text,
  View,
  renderToBuffer,
} from "@react-pdf/renderer";

const styles = StyleSheet.create({
  page: {
    padding: 32,
    fontSize: 9,
    fontFamily: "Helvetica",
    color: "#0f172a",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    borderBottomWidth: 1,
    borderBottomColor: "#cbd5e1",
    paddingBottom: 12,
    marginBottom: 14,
  },
  logo: { height: 36, marginBottom: 4, objectFit: "contain" },
  title: { fontSize: 16, fontWeight: "bold", textAlign: "right" },
  muted: { color: "#475569", fontSize: 8 },
  bold: { fontWeight: "bold" },
  sectionRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 14,
    gap: 16,
  },
  box: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    borderRadius: 4,
    padding: 8,
  },
  tableHeader: {
    flexDirection: "row",
    backgroundColor: "#f1f5f9",
    borderBottomWidth: 1,
    borderBottomColor: "#cbd5e1",
    paddingVertical: 5,
    paddingHorizontal: 6,
    fontWeight: "bold",
  },
  tableRow: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: "#e2e8f0",
    paddingVertical: 5,
    paddingHorizontal: 6,
  },
  colItem: { flex: 3 },
  colNum: { flex: 1, textAlign: "right" },
  totalsBox: {
    marginTop: 12,
    marginLeft: "auto",
    width: 220,
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 4,
    padding: 8,
  },
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 3,
  },
  grandRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    borderTopWidth: 1,
    borderTopColor: "#94a3b8",
    paddingTop: 5,
    marginTop: 4,
    fontWeight: "bold",
    fontSize: 10,
  },
  notesBox: {
    marginTop: 14,
    borderTopWidth: 1,
    borderTopColor: "#e2e8f0",
    paddingTop: 8,
  },
});

export interface QuotationPdfData {
  tenant: {
    name: string;
    legalName: string | null;
    gstin: string | null;
    billingAddress: string | null;
    state: string | null;
    pinCode: string | null;
    phone: string | null;
    businessEmail: string | null;
    logoDataUrl: string | null;
  };
  quotation: {
    quotationNumber: string;
    status: string;
    issueDate: string;
    validUntil: string | null;
    currency: string;
    taxMode: string;
    subtotal: string;
    totalLineDiscounts: string;
    documentDiscountAmount: string;
    taxableTotal: string;
    cgstTotal: string;
    sgstTotal: string;
    igstTotal: string;
    totalTax: string;
    grandTotal: string;
    termsAndConditions: string | null;
    customerNotes: string | null;
    customer: {
      name: string;
      customerCode: string;
      gstin: string | null;
    };
    items: Array<{
      lineNumber: number;
      skuSnapshot: string;
      productNameSnapshot: string;
      unitSymbolSnapshot: string;
      quantity: string;
      unitPrice: string;
      discountAmount: string;
      taxRate: string;
      lineTotal: string;
    }>;
  };
}

function QuotationPdfDocument({ data }: { data: QuotationPdfData }) {
  const { tenant, quotation } = data;
  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <View>
            {tenant.logoDataUrl ? (
              // eslint-disable-next-line jsx-a11y/alt-text
              <Image src={tenant.logoDataUrl} style={styles.logo} />
            ) : null}
            <Text style={[styles.bold, { fontSize: 12 }]}>
              {tenant.legalName || tenant.name}
            </Text>
            {tenant.billingAddress ? (
              <Text style={styles.muted}>{tenant.billingAddress}</Text>
            ) : null}
            <Text style={styles.muted}>
              {[tenant.state, tenant.pinCode].filter(Boolean).join(" - ")}
            </Text>
            {tenant.gstin ? (
              <Text style={styles.muted}>GSTIN: {tenant.gstin}</Text>
            ) : null}
            {tenant.phone || tenant.businessEmail ? (
              <Text style={styles.muted}>
                {[tenant.phone, tenant.businessEmail].filter(Boolean).join(" | ")}
              </Text>
            ) : null}
          </View>
          <View>
            <Text style={styles.title}>QUOTATION</Text>
            <Text style={{ textAlign: "right", marginTop: 4 }}>
              #{quotation.quotationNumber}
            </Text>
            <Text style={[styles.muted, { textAlign: "right" }]}>
              Status: {quotation.status}
            </Text>
            <Text style={[styles.muted, { textAlign: "right" }]}>
              Date: {quotation.issueDate}
            </Text>
            {quotation.validUntil ? (
              <Text style={[styles.muted, { textAlign: "right" }]}>
                Valid until: {quotation.validUntil}
              </Text>
            ) : null}
          </View>
        </View>

        <View style={styles.sectionRow}>
          <View style={styles.box}>
            <Text style={[styles.bold, { marginBottom: 3 }]}>Quote To:</Text>
            <Text style={styles.bold}>{quotation.customer.name}</Text>
            <Text style={styles.muted}>
              Code: {quotation.customer.customerCode}
            </Text>
            {quotation.customer.gstin ? (
              <Text style={styles.muted}>
                GSTIN: {quotation.customer.gstin}
              </Text>
            ) : null}
          </View>
        </View>

        <View style={styles.tableHeader}>
          <Text style={styles.colItem}>Item</Text>
          <Text style={styles.colNum}>Qty</Text>
          <Text style={styles.colNum}>Rate</Text>
          <Text style={styles.colNum}>Disc</Text>
          <Text style={styles.colNum}>Tax %</Text>
          <Text style={styles.colNum}>Total</Text>
        </View>
        {quotation.items.map((item) => (
          <View key={item.lineNumber} style={styles.tableRow}>
            <View style={styles.colItem}>
              <Text style={styles.bold}>{item.productNameSnapshot}</Text>
              <Text style={styles.muted}>
                SKU: {item.skuSnapshot} ({item.unitSymbolSnapshot})
              </Text>
            </View>
            <Text style={styles.colNum}>{item.quantity}</Text>
            <Text style={styles.colNum}>{item.unitPrice}</Text>
            <Text style={styles.colNum}>{item.discountAmount}</Text>
            <Text style={styles.colNum}>{item.taxRate}%</Text>
            <Text style={styles.colNum}>{item.lineTotal}</Text>
          </View>
        ))}

        <View style={styles.totalsBox}>
          <View style={styles.totalRow}>
            <Text>Subtotal</Text>
            <Text>
              {quotation.currency} {quotation.subtotal}
            </Text>
          </View>
          <View style={styles.totalRow}>
            <Text>Line discounts</Text>
            <Text>-{quotation.totalLineDiscounts}</Text>
          </View>
          {Number(quotation.documentDiscountAmount) > 0 ? (
            <View style={styles.totalRow}>
              <Text>Document discount</Text>
              <Text>-{quotation.documentDiscountAmount}</Text>
            </View>
          ) : null}
          <View style={styles.totalRow}>
            <Text>Taxable total</Text>
            <Text>{quotation.taxableTotal}</Text>
          </View>
          {quotation.taxMode === "INTRA_STATE" ? (
            <>
              <View style={styles.totalRow}>
                <Text>CGST</Text>
                <Text>{quotation.cgstTotal}</Text>
              </View>
              <View style={styles.totalRow}>
                <Text>SGST</Text>
                <Text>{quotation.sgstTotal}</Text>
              </View>
            </>
          ) : (
            <View style={styles.totalRow}>
              <Text>IGST / Tax</Text>
              <Text>{quotation.totalTax}</Text>
            </View>
          )}
          <View style={styles.grandRow}>
            <Text>Grand Total</Text>
            <Text>
              {quotation.currency} {quotation.grandTotal}
            </Text>
          </View>
        </View>

        {(quotation.customerNotes || quotation.termsAndConditions) && (
          <View style={styles.notesBox}>
            {quotation.customerNotes ? (
              <View style={{ marginBottom: 6 }}>
                <Text style={styles.bold}>Notes</Text>
                <Text style={styles.muted}>{quotation.customerNotes}</Text>
              </View>
            ) : null}
            {quotation.termsAndConditions ? (
              <View>
                <Text style={styles.bold}>Terms &amp; Conditions</Text>
                <Text style={styles.muted}>{quotation.termsAndConditions}</Text>
              </View>
            ) : null}
          </View>
        )}
      </Page>
    </Document>
  );
}

export async function renderQuotationPdfBuffer(
  data: QuotationPdfData
): Promise<Buffer> {
  return renderToBuffer(<QuotationPdfDocument data={data} />);
}
