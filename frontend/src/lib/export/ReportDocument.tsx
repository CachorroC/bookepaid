import 'server-only';

import { Document, Page, StyleSheet, Text, View } from '@react-pdf/renderer';

import type { ExportRow, ExportSummary } from './build-export-rows';

const styles = StyleSheet.create( {
  page: {
    padding   : 32,
    fontSize  : 9,
    fontFamily: 'Helvetica'
  },
  title: {
    fontSize    : 16,
    fontWeight  : 700,
    marginBottom: 2
  },
  subtitle: {
    fontSize    : 10,
    color       : '#666666',
    marginBottom: 16
  },
  sectionTitle: {
    fontSize    : 12,
    fontWeight  : 700,
    marginTop   : 16,
    marginBottom: 6
  },
  summaryRow: {
    flexDirection: 'row',
    gap          : 16,
    marginBottom : 4
  },
  summaryLabel: {
    color: '#666666'
  },
  summaryValue: {
    fontWeight: 700
  },
  table: {
    display: 'flex',
    width  : 'auto'
  },
  tableRow: {
    flexDirection    : 'row',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e5e5'
  },
  tableHeaderRow: {
    flexDirection    : 'row',
    borderBottomWidth: 1,
    borderBottomColor: '#333333',
    paddingBottom    : 4,
    marginBottom     : 2,
  },
  tableCell: {
    padding: 4
  },
  tableHeaderCell: {
    padding   : 4,
    fontWeight: 700
  },
} );

const CATEGORY_COL = {
  width: '14%'
};
const DESCRIPTION_COL = {
  width: '26%'
};
const NUM_COL = {
  width    : '10%',
  textAlign: 'right' as const
};
const DATE_COL = {
  width: '12%'
};
const INVOICE_COL = {
  width: '14%'
};

interface CategoryTotal {
  category: string;
  total   : number;
}

export interface ReportDocumentProps {
  businessName  : string;
  rangeLabel    : string;
  rows          : ExportRow[];
  summary       : ExportSummary;
  invoiceCount  : number;
  categoryTotals: CategoryTotal[];
}

function formatMoney( value: number ): string {
  return `$${ value.toFixed( 2 ) }`;
}

/**
 * Ports `backend/pdf_export.py`'s sections (title/date header, Executive
 * Summary, Allocation by Cost Center, Line Item Detail) using
 * `@react-pdf/renderer`'s declarative tree instead of `fpdf2`'s imperative
 * cell-by-cell layout (the master plan's explicit library choice — "maps
 * cleanly from the existing FPDF cell layout"). Deliberately does NOT
 * embed the Python version's Spend Distribution pie chart image (rendered
 * there via `plotly` + `kaleido` writing a PNG, `pdf_export.py:58-66`) —
 * that's a meaningfully separate chart-to-image pipeline with no direct
 * equivalent in this stack, out of scope for this stage; the same category
 * totals are still shown as a table instead. Executive Summary's invoice
 * count uses the real `COUNT(DISTINCT invoiceId)` (see
 * `buildExportData`), not `pdf_export.py`'s broken `df['invoice']`
 * reference.
 */
export function ReportDocument( {
  businessName,
  rangeLabel,
  rows,
  summary,
  invoiceCount,
  categoryTotals,
}: ReportDocumentProps ) {
  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <Text style={styles.title}>{businessName} — GST summary</Text>
        <Text style={styles.subtitle}>{rangeLabel}</Text>

        <Text style={styles.sectionTitle}>Executive summary</Text>
        <View style={styles.summaryRow}>
          <Text>
            <Text style={styles.summaryLabel}>Invoices: </Text>
            <Text style={styles.summaryValue}>{invoiceCount}</Text>
          </Text>
          <Text>
            <Text style={styles.summaryLabel}>Line items: </Text>
            <Text style={styles.summaryValue}>{rows.length}</Text>
          </Text>
        </View>
        <View style={styles.summaryRow}>
          <Text>
            <Text style={styles.summaryLabel}>Ex-GST spend: </Text>
            <Text style={styles.summaryValue}>{formatMoney( summary.totalExGst )}</Text>
          </Text>
          <Text>
            <Text style={styles.summaryLabel}>GST: </Text>
            <Text style={styles.summaryValue}>{formatMoney( summary.gstAmount )}</Text>
          </Text>
          <Text>
            <Text style={styles.summaryLabel}>Inc-GST total: </Text>
            <Text style={styles.summaryValue}>{formatMoney( summary.totalIncGst )}</Text>
          </Text>
        </View>

        <Text style={styles.sectionTitle}>Allocation by cost center</Text>
        <View style={styles.table}>
          <View style={styles.tableHeaderRow}>
            <Text style={[
              styles.tableHeaderCell,
              CATEGORY_COL
            ]}
            >Category</Text>
            <Text style={[
              styles.tableHeaderCell,
              NUM_COL
            ]}
            >Total (inc GST)</Text>
          </View>
          { categoryTotals.map( ( entry ) => {
            return (
              <View style={styles.tableRow} key={entry.category}>
                <Text style={[
                  styles.tableCell,
                  CATEGORY_COL
                ]}
                >{entry.category}</Text>
                <Text style={[
                  styles.tableCell,
                  NUM_COL
                ]}
                >{formatMoney( entry.total )}</Text>
              </View>
            );
          } )}
        </View>

        <Text style={styles.sectionTitle}>Line item detail</Text>
        <View style={styles.table}>
          <View style={styles.tableHeaderRow}>
            <Text style={[
              styles.tableHeaderCell,
              DATE_COL
            ]}
            >Date</Text>
            <Text style={[
              styles.tableHeaderCell,
              DESCRIPTION_COL
            ]}
            >Description</Text>
            <Text style={[
              styles.tableHeaderCell,
              NUM_COL
            ]}
            >Qty</Text>
            <Text style={[
              styles.tableHeaderCell,
              NUM_COL
            ]}
            >Unit price</Text>
            <Text style={[
              styles.tableHeaderCell,
              NUM_COL
            ]}
            >Total (inc GST)</Text>
            <Text style={[
              styles.tableHeaderCell,
              CATEGORY_COL
            ]}
            >Category</Text>
            <Text style={[
              styles.tableHeaderCell,
              INVOICE_COL
            ]}
            >Invoice</Text>
          </View>
          {rows.map( (
            row, index
          ) => {
            return (
              <View style={styles.tableRow} key={`${ row.date }-${ index }`}>
                <Text style={[
                  styles.tableCell,
                  DATE_COL
                ]}
                >{row.date}</Text>
                <Text style={[
                  styles.tableCell,
                  DESCRIPTION_COL
                ]}
                >{row.description}</Text>
                <Text style={[
                  styles.tableCell,
                  NUM_COL
                ]}
                >{row.quantity}</Text>
                <Text style={[
                  styles.tableCell,
                  NUM_COL
                ]}
                >
                  {formatMoney( row.unitPrice )}
                </Text>
                <Text style={[
                  styles.tableCell,
                  NUM_COL
                ]}
                >
                  {formatMoney( row.totalIncGst )}
                </Text>
                <Text style={[
                  styles.tableCell,
                  CATEGORY_COL
                ]}
                >{row.category}</Text>
                <Text style={[
                  styles.tableCell,
                  INVOICE_COL
                ]}
                >
                  {row.invoiceNumber.slice(
                    0, 20
                  )}
                </Text>
              </View>
            );
          } )}
        </View>
      </Page>
    </Document>
  );
}

export default ReportDocument;
