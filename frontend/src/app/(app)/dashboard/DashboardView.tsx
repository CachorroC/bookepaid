'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis, } from 'recharts';

import { Alert } from '#@/components/ui/Alert/Alert';
import { useCurrentUser } from '#@/lib/hooks/useCurrentUser';
import type { LineItemCategoryDisplay } from '#@/lib/line-item-category';

import styles from './DashboardView.module.css';
import { CATEGORY_SWATCH,
  type CategoryItem,
  type CategoryTotal,
  type CogsTrendPoint,
  type DashboardSummary, } from './types';

function formatMoney( value: number ): string {
  return new Intl.NumberFormat(
    'en-AU', {
      style   : 'currency',
      currency: 'AUD',
    } 
  )
    .format( value );
}

export function DashboardView() {
  const user = useCurrentUser();
  const isOwner = user?.role === 'OWNER';

  const [
    summary,
    setSummary
  ] = useState<DashboardSummary | null>( null );
  const [
    categoryTotals,
    setCategoryTotals
  ] = useState<CategoryTotal[] | null>( null );
  const [
    cogsTrend,
    setCogsTrend
  ] = useState<CogsTrendPoint[] | null>( null );
  const [
    loadError,
    setLoadError
  ] = useState<string | null>( null );

  const [
    selectedCategory,
    setSelectedCategory
  ]
    = useState<LineItemCategoryDisplay | null>( null );
  const [
    categoryItems,
    setCategoryItems
  ] = useState<CategoryItem[] | null>( null );

  useEffect(
    () => {
      let cancelled = false;
      Promise.all( [
        fetch(
          '/api/dashboard/summary', {
            cache: 'no-store' 
          } 
        )
          .then( ( r ) => {
            return r.json();
          } ),
        fetch(
          '/api/dashboard/category-totals', {
            cache: 'no-store' 
          } 
        )
          .then( ( r ) => {
            return r.json();
          }, ),
        fetch(
          '/api/dashboard/cogs-trend', {
            cache: 'no-store' 
          } 
        )
          .then( ( r ) => {
            return r.json();
          } ),
      ] )
        .then( ( [
          summaryData,
          categoryData,
          trendData
        ] ) => {
          if ( cancelled ) {
            return;
          }

          setSummary( summaryData as DashboardSummary );
          setCategoryTotals( ( categoryData as { categories: CategoryTotal[] } ).categories );
          setCogsTrend( ( trendData as { points: CogsTrendPoint[] } ).points );
        } )
        .catch( () => {
          if ( !cancelled ) {
            setLoadError( 'Couldn\'t load your dashboard.' );
          }
        } );

      return () => {
        cancelled = true;
      };
    }, [] 
  );

  // Default the item-breakdown chip to the highest-spend category once totals load.
  useEffect(
    () => {
      if ( categoryTotals && categoryTotals.length > 0 && !selectedCategory ) {
        const [
          highest
        ] = [
          ...categoryTotals
        ].sort( (
          a, b
        ) => {
          return b.total - a.total;
        } );

        if ( highest ) {
          setSelectedCategory( highest.category );
        }
      }
    }, [
      categoryTotals,
      selectedCategory
    ] 
  );

  useEffect(
    () => {
      if ( !selectedCategory ) {
        return undefined;
      }

      let cancelled = false;
      fetch(
        `/api/dashboard/category-items?category=${ selectedCategory }`, {
          cache: 'no-store',
        } 
      )
        .then( ( response ) => {
          return response.json();
        } )
        .then( ( data: { items: CategoryItem[] } ) => {
          if ( !cancelled ) {
            setCategoryItems( data.items );
          }
        } )
        .catch( () => {
        // Non-fatal — the rest of the dashboard doesn't depend on this chart.
        } );

      return () => {
        cancelled = true;
      };
    }, [
      selectedCategory
    ] 
  );

  const donutTotal = useMemo(
    () => {
      return ( categoryTotals ?? [] ).reduce(
        (
          sum, c 
        ) => {
          return sum + c.total;
        }, 0 
      );
    },
    [
      categoryTotals
    ],
  );
  const topCategory = useMemo(
    () => {
      return categoryTotals && categoryTotals.length > 0
        ? [
            ...categoryTotals
          ].sort( (
            a, b 
          ) => {
            return b.total - a.total;
          } )[ 0 ]
        : null;
    },
    [
      categoryTotals
    ],
  );

  if ( loadError ) {
    return (
      <Alert tone="negative" title="Couldn't load your dashboard">
        {loadError}
      </Alert>
    );
  }

  if ( summary === null ) {
    return null;
  }

  const hasData = summary.lineItemCount > 0;

  return (
    <div className="bp-stack">
      <div className={styles.header}>
        <h1 className={styles.title}>Dashboard</h1>
        {isOwner
          ? (
              <Link href="/plates" className={styles.marginOverviewLink}>
                View plate margins
              </Link>
            )
          : null}
      </div>

      {!hasData
        ? (
            <div className={styles.empty}>
              <span className="bp-icon bp-icon--xl" aria-hidden="true">
                receipt_long
              </span>
              <h2 className={styles.emptyTitle}>No invoices yet</h2>
              <p className={styles.emptyDescription}>
                Upload your first supplier invoice and your dashboard fills in
                within a minute.
              </p>
              <Link href="/invoices/upload" className={styles.uploadLink}>
                Upload invoice
              </Link>
            </div>
          )
        : (
            <>
              <div className={styles.statsGrid}>
                <div className={styles.statCard}>
                  <span className={styles.statLabel}>Total documented spend</span>
                  <span className={styles.statValue}>
                    {formatMoney( summary.totalSpend )}
                  </span>
                </div>
                <div className={styles.statCard}>
                  <span className={styles.statLabel}>Invoices</span>
                  <span className={styles.statValue}>{summary.invoiceCount}</span>
                </div>
                <div className={styles.statCard}>
                  <span className={styles.statLabel}>Line items audited</span>
                  <span className={styles.statValue}>{summary.lineItemCount}</span>
                </div>
              </div>

              {categoryTotals && categoryTotals.length > 0
                ? (
                    <div className={styles.card}>
                      <div className={styles.cardHeader}>
                        <h2 className={styles.cardTitle}>Spend distribution</h2>
                        <span className={styles.cardSubtitle}>By cost center</span>
                      </div>
                      <div className={styles.donutRow}>
                        <div className={styles.donutWrap}>
                          <ResponsiveContainer width={132} height={132}>
                            <PieChart>
                              <Pie
                                data={categoryTotals}
                                dataKey="total"
                                nameKey="category"
                                innerRadius={44}
                                outerRadius={64}
                                paddingAngle={2}
                                stroke="none"
                              >
                                {categoryTotals.map( ( entry ) => {
                                  return (
                                    <Cell
                                      key={entry.category}
                                      fill={CATEGORY_SWATCH[ entry.category ]}
                                    />
                                  );
                                } )}
                              </Pie>
                              <Tooltip formatter={( value ) => {
                                return formatMoney( Number( value ) );
                              }}
                              />
                            </PieChart>
                          </ResponsiveContainer>
                          <div className={styles.donutCenter}>
                            <span className={styles.donutCenterValue}>
                              {donutTotal > 0 && topCategory
                                ? `${ Math.round( ( topCategory.total / donutTotal ) * 100 ) }%`
                                : '—'}
                            </span>
                            <span className={styles.donutCenterLabel}>
                              {topCategory?.category ?? ''}
                            </span>
                          </div>
                        </div>
                        <ul className={styles.legend}>
                          {categoryTotals.map( ( entry ) => {
                            return (
                              <li key={entry.category} className={styles.legendRow}>
                                <span
                                  className={styles.legendSwatch}
                                  data-category={entry.category}
                                  aria-hidden="true"
                                />
                                <span className={styles.legendLabel}>{entry.category}</span>
                                <span className={styles.legendValue}>
                                  {formatMoney( entry.total )}
                                </span>
                              </li>
                            );
                          } )}
                        </ul>
                      </div>
                    </div>
                  )
                : null}

              {categoryTotals && categoryTotals.length > 0
                ? (
                    <div className={styles.card}>
                      <div className={styles.cardHeader}>
                        <h2 className={styles.cardTitle}>Granular item breakdown</h2>
                        <span className={styles.cardSubtitle}>Highest-spend items</span>
                      </div>
                      <div className={styles.chips}>
                        {categoryTotals.map( ( entry ) => {
                          return (
                            <button
                              key={entry.category}
                              type="button"
                              className={`${ styles.chip } ${
                                selectedCategory === entry.category
                                  ? styles.chipSelected
                                  : ''
                              }`}
                              onClick={() => {
                                setSelectedCategory( entry.category );
                                setCategoryItems( null );
                              }}
                            >
                              <span
                                className={styles.chipSwatch}
                                data-category={entry.category}
                                aria-hidden="true"
                              />
                              {entry.category}
                            </button>
                          );
                        } )}
                      </div>
                      {categoryItems && categoryItems.length > 0
                        ? (
                            <ResponsiveContainer width="100%" height={220}>
                              <BarChart data={categoryItems} layout="vertical">
                                <CartesianGrid
                                  strokeDasharray="3 3"
                                  stroke="var(--border-subtle)"
                                  horizontal={false}
                                />
                                <XAxis
                                  type="number"
                                  tickFormatter={( value: number ) => {
                                    return formatMoney( value );
                                  }}
                                  stroke="var(--text-muted)"
                                  fontSize={11}
                                />
                                <YAxis
                                  type="category"
                                  dataKey="description"
                                  width={120}
                                  stroke="var(--text-muted)"
                                  fontSize={11}
                                />
                                <Tooltip formatter={( value ) => {
                                  return formatMoney( Number( value ) );
                                }}
                                />
                                <Bar
                                  dataKey="total"
                                  fill={
                                    selectedCategory
                                      ? CATEGORY_SWATCH[ selectedCategory ]
                                      : undefined
                                  }
                                  radius={[
                                    0,
                                    4,
                                    4,
                                    0
                                  ]}
                                />
                              </BarChart>
                            </ResponsiveContainer>
                          )
                        : (
                            <p className={styles.chartEmpty}>No items in this category.</p>
                          )}
                    </div>
                  )
                : null}

              {cogsTrend && cogsTrend.length > 0
                ? (
                    <div className={styles.card}>
                      <div className={styles.cardHeader}>
                        <h2 className={styles.cardTitle}>Raw COGS trend</h2>
                        <span className={styles.cardSubtitle}>Per-day COGS spend</span>
                      </div>
                      <ResponsiveContainer width="100%" height={140}>
                        <LineChart data={cogsTrend}>
                          <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
                          <XAxis dataKey="date" stroke="var(--text-muted)" fontSize={11} />
                          <YAxis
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
                          <Line
                            type="monotone"
                            dataKey="total"
                            stroke="var(--color-primary)"
                            strokeWidth={2}
                            dot
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  )
                : null}
            </>
          )}
    </div>
  );
}

export default DashboardView;
