import {
  Document,
  Page,
  StyleSheet,
  Text,
  View,
} from "@react-pdf/renderer";
import type { BillSnapshot } from "@/types/bill";
import { resolveBillCreatorDisplay } from "@/lib/payments/bill-creator";
import { formatDisplayDate } from "@/lib/utils/format";

const styles = StyleSheet.create({
  page: {
    padding: 36,
    fontSize: 10,
    fontFamily: "Helvetica",
    color: "#111111",
    backgroundColor: "#FFFFFF",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    borderBottomWidth: 2,
    borderBottomColor: "#FF6B00",
    paddingBottom: 14,
    marginBottom: 18,
  },
  brandTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#111111",
  },
  brandAccent: {
    color: "#FF6B00",
  },
  muted: {
    fontSize: 9,
    color: "#555555",
    marginTop: 2,
  },
  receiptBadge: {
    textAlign: "right",
  },
  receiptTitle: {
    fontSize: 14,
    fontWeight: "bold",
    color: "#FF6B00",
    textTransform: "uppercase",
  },
  billNumber: {
    fontSize: 12,
    fontWeight: "bold",
    marginTop: 4,
  },
  grid: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 18,
    gap: 16,
  },
  box: {
    flex: 1,
    padding: 10,
    backgroundColor: "#F8F8F8",
    borderRadius: 4,
    borderWidth: 1,
    borderColor: "#E5E5E5",
  },
  boxTitle: {
    fontSize: 8,
    fontWeight: "bold",
    color: "#666666",
    textTransform: "uppercase",
    marginBottom: 6,
  },
  rowText: {
    fontSize: 10,
    marginBottom: 3,
  },
  table: {
    borderWidth: 1,
    borderColor: "#E5E5E5",
    borderRadius: 4,
    marginBottom: 18,
  },
  tableHeader: {
    flexDirection: "row",
    backgroundColor: "#111111",
    color: "#FFFFFF",
    padding: 8,
    fontWeight: "bold",
    fontSize: 9,
  },
  tableRow: {
    flexDirection: "row",
    padding: 8,
    borderTopWidth: 1,
    borderTopColor: "#E5E5E5",
  },
  colLabel: { flex: 2 },
  colValue: { flex: 1, textAlign: "right", fontWeight: "bold" },
  highlightRow: {
    flexDirection: "row",
    padding: 10,
    backgroundColor: "#FFF3EB",
    borderTopWidth: 1,
    borderTopColor: "#FF6B00",
  },
  footer: {
    marginTop: 24,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#E5E5E5",
    flexDirection: "row",
    justifyContent: "space-between",
    fontSize: 9,
    color: "#555555",
  },
});

function pdfINR(val: number): string {
  return `Rs. ${Number(val).toLocaleString("en-IN", {
    minimumFractionDigits: val % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export function ReceiptPdfDocument({ data }: { data: BillSnapshot }) {
  const creatorInfo = resolveBillCreatorDisplay({ snapshot: data });
  return (
    <Document title={`Receipt-${data.bill_number}`}>
      <Page size="A5" style={styles.page}>
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.brandTitle}>{data.gym_name}</Text>
            <Text style={styles.muted}>{data.gym_address}</Text>
            {data.gym_phone ? (
              <Text style={styles.muted}>Phone: {data.gym_phone}</Text>
            ) : null}
            {data.gym_email ? (
              <Text style={styles.muted}>Email: {data.gym_email}</Text>
            ) : null}
          </View>
          <View style={styles.receiptBadge}>
            <Text style={styles.receiptTitle}>Payment Receipt</Text>
            <Text style={styles.billNumber}>{data.bill_number}</Text>
            <Text style={styles.muted}>
              Date: {formatDisplayDate(data.payment_date)}
            </Text>
          </View>
        </View>

        {/* Member & Plan Details */}
        <View style={styles.grid}>
          <View style={styles.box}>
            <Text style={styles.boxTitle}>Billed To</Text>
            <Text style={[styles.rowText, { fontWeight: "bold" }]}>
              {data.member_name}
            </Text>
            <Text style={styles.rowText}>Phone: {data.member_phone}</Text>
          </View>

          <View style={styles.box}>
            <Text style={styles.boxTitle}>Membership Details</Text>
            <Text style={[styles.rowText, { fontWeight: "bold" }]}>
              {data.plan_name}
            </Text>
            <Text style={styles.rowText}>
              {formatDisplayDate(data.start_date)} to{" "}
              {formatDisplayDate(data.end_date)}
            </Text>
          </View>
        </View>

        {/* Financial Breakdown Table */}
        <View style={styles.table}>
          <View style={styles.tableHeader}>
            <Text style={styles.colLabel}>Description</Text>
            <Text style={styles.colValue}>Amount</Text>
          </View>
          <View style={styles.tableRow}>
            <Text style={styles.colLabel}>Total Membership Fee</Text>
            <Text style={styles.colValue}>{pdfINR(data.total_fee)}</Text>
          </View>
          <View style={styles.tableRow}>
            <Text style={styles.colLabel}>Previously Paid</Text>
            <Text style={styles.colValue}>{pdfINR(data.previously_paid)}</Text>
          </View>
          <View style={styles.highlightRow}>
            <Text style={[styles.colLabel, { fontWeight: "bold" }]}>
              Current Payment ({data.payment_method.toUpperCase()}
              {data.transaction_ref ? ` - ${data.transaction_ref}` : ""})
            </Text>
            <Text
              style={[
                styles.colValue,
                { color: "#FF6B00", fontWeight: "bold" },
              ]}
            >
              {pdfINR(data.current_payment)}
            </Text>
          </View>
          <View style={styles.tableRow}>
            <Text style={styles.colLabel}>Total Amount Paid</Text>
            <Text style={styles.colValue}>{pdfINR(data.total_paid)}</Text>
          </View>
          <View style={styles.tableRow}>
            <Text style={styles.colLabel}>Outstanding Balance</Text>
            <Text
              style={[
                styles.colValue,
                {
                  color:
                    data.outstanding_balance > 0 ? "#DC2626" : "#16A34A",
                },
              ]}
            >
              {pdfINR(data.outstanding_balance)}
            </Text>
          </View>
        </View>

        {/* Footer */}
        <View style={styles.footer}>
          <View>
            {creatorInfo.category !== "legacy" ? (
              <>
                <Text>Generated By: {creatorInfo.creatorName}</Text>
                <Text>Role: {creatorInfo.roleLabel}</Text>
              </>
            ) : (
              <Text>Collected By: {data.collected_by}</Text>
            )}
          </View>
          <Text>Thank you for training with MC FIT TRICHY!</Text>
        </View>
      </Page>
    </Document>
  );
}
