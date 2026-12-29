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
  page: { padding: 32, fontSize: 9, fontFamily: "Helvetica", color: "#0f172a" },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    borderBottomWidth: 1,
    borderBottomColor: "#cbd5e1",
    paddingBottom: 12,
    marginBottom: 14,
  },
  logo: { height: 36, marginBottom: 4, objectFit: "contain" },
  title: { fontSize: 15, fontWeight: "bold", textAlign: "right" },
  muted: { color: "#475569", fontSize: 8 },
  bold: { fontWeight: "bold" },
  box: {
    borderWidth: 1,
    borderColor: "#e2e8f0",
    borderRadius: 4,
    padding: 8,
    marginBottom: 12,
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
  totalRow: { flexDirection: "row", justifyContent: "space-between", marginBottom: 3 },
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
});

export interface OrderPdfData {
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
  order: {
    orderNumber: string;
    status: string;
    source: string;
    orderDate: string;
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

function OrderSummaryPdfDocument({ data }: { data: OrderPdfData }) {
  const { tenant, order } = data;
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
            {tenant.gstin ? (
              <Text style={styles.muted}>GSTIN: {tenant.gstin}</Text>
            ) : null}
          </View>
          <View>
            <Text style={styles.title}>ORDER SUMMARY</Text>
            <Text style={[styles.muted, { textAlign: "right" }]}>
              (Not a Tax Invoice)
            </Text>
            <Text style={{ textAlign: "right", marginTop: 4 }}>
              #{order.orderNumber}
            </Text>
            <Text style={[styles.muted, { textAlign: "right" }]}>
              Status: {order.status} · Date: {order.orderDate}
            </Text>
          </View>
        </View>

        <View style={styles.box}>
          <Text style={[styles.bold, { marginBottom: 2 }]}>Customer:</Text>
          <Text style={styles.bold}>{order.customer.name}</Text>
          <Text style={styles.muted}>Code: {order.customer.customerCode}</Text>
        </View>

        <View style={styles.tableHeader}>
          <Text style={styles.colItem}>Item</Text>
          <Text style={styles.colNum}>Qty</Text>
          <Text style={styles.colNum}>Rate</Text>
          <Text style={styles.colNum}>Disc</Text>
          <Text style={styles.colNum}>Tax %</Text>
          <Text style={styles.colNum}>Total</Text>
        </View>
        {order.items.map((item) => (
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
            <Text>{order.subtotal}</Text>
          </View>
          <View style={styles.totalRow}>
            <Text>Line discounts</Text>
            <Text>-{order.totalLineDiscounts}</Text>
          </View>
          {Number(order.documentDiscountAmount) > 0 ? (
            <View style={styles.totalRow}>
              <Text>Document discount</Text>
              <Text>-{order.documentDiscountAmount}</Text>
            </View>
          ) : null}
          <View style={styles.totalRow}>
            <Text>Total tax</Text>
            <Text>{order.totalTax}</Text>
          </View>
          <View style={styles.grandRow}>
            <Text>Grand Total</Text>
            <Text>
              {order.currency} {order.grandTotal}
            </Text>
          </View>
        </View>
      </Page>
    </Document>
  );
}

export async function renderOrderSummaryPdfBuffer(
  data: OrderPdfData
): Promise<Buffer> {
  return renderToBuffer(<OrderSummaryPdfDocument data={data} />);
}
