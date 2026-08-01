'use client';

import { useEffect, useState } from 'react';
import { CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis, } from 'recharts';

import styles from './PlateCostTrendChart.module.css';

interface HistoryPoint {
  date: string;
  cost: number;
}

function formatMoney( value: number ): string {
  return new Intl.NumberFormat(
    'en-AU', {
      style   : 'currency',
      currency: 'AUD',
    } 
  )
    .format( value );
}

/**
 * Ports `app.py:182-222`'s "Plate Cost Trend": historical `plate_history`
 * snapshots plotted as cost vs date, with an owner-only dashed reference
 * line at the current selling price. Placed inside the plate editor (per
 * the design prototype's `isPlateEditor` layout) rather than the Python
 * app's dashboard-level plate-selector — see
 * `src/app/api/plates/[id]/history/route.ts` for why.
 */
export function PlateCostTrendChart( {
  plateId,
  isOwner,
}: {
  plateId: string;
  isOwner: boolean;
} ) {
  const [
    points,
    setPoints
  ] = useState<HistoryPoint[] | null>( null );
  const [
    sellingPrice,
    setSellingPrice
  ] = useState<number | null>( null );

  useEffect(
    () => {
      let cancelled = false;
      fetch(
        `/api/plates/${ plateId }/history`, {
          cache: 'no-store' 
        } 
      )
        .then( ( response ) => {
          return ( response.ok
            ? response.json()
            : null );
        } )
        .then( ( data: { points: HistoryPoint[]; sellingPrice: number } | null ) => {
          if ( !cancelled && data ) {
            setPoints( data.points );
            setSellingPrice( data.sellingPrice );
          }
        } )
        .catch( () => {
        // Non-fatal — the rest of the editor doesn't depend on this chart.
        } );

      return () => {
        cancelled = true;
      };
    }, [
      plateId
    ] 
  );

  if ( points === null || points.length === 0 ) {
    return null;
  }

  return (
    <div className={styles.card}>
      <div className={styles.cardHeader}>
        <h2 className={styles.cardTitle}>Plate cost trend</h2>
        <span className={styles.cardSubtitle}>From confirmed invoices</span>
      </div>
      <ResponsiveContainer width="100%" height={180}>
        <LineChart data={points}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
          <XAxis dataKey="date" stroke="var(--text-muted)" fontSize={11} />
          <YAxis
            domain={[
              0,
              // Recharts drops an out-of-domain ReferenceLine silently rather
              // than expanding the axis to fit it — extend the domain to at
              // least the selling price so the owner-only reference line
              // (often far above the cost data itself) actually renders.
              ( dataMax: number ) => {
                return isOwner && sellingPrice
                  ? Math.max(
                      dataMax, sellingPrice 
                    )
                  : dataMax;
              },
            ]}
            tickFormatter={( value: number ) => {
              return formatMoney( value );
            }}
            stroke="var(--text-muted)"
            fontSize={11}
            width={70}
          />
          <Tooltip formatter={( value ) => {
            return formatMoney( Number( value ) );
          }}
          />
          {isOwner && sellingPrice !== null && sellingPrice > 0
            ? (
                <ReferenceLine
                  y={sellingPrice}
                  stroke="var(--color-positive)"
                  strokeDasharray="4 4"
                  label={{
                    value   : `Selling price (${ formatMoney( sellingPrice ) })`,
                    fill    : 'var(--color-positive-strong)',
                    fontSize: 11,
                    position: 'insideTopRight',
                  }}
                />
              )
            : null}
          <Line
            type="monotone"
            dataKey="cost"
            stroke="var(--color-primary)"
            strokeWidth={2}
            dot
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export default PlateCostTrendChart;
