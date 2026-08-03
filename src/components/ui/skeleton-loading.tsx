import React from 'react';

export interface SkeletonProps {
  className?: string;
  style?: React.CSSProperties;
  width?: string | number;
  height?: string | number;
  borderRadius?: string | number;
}

/**
 * Base Skeleton Pulse Component
 */
export const Skeleton: React.FC<SkeletonProps> = ({
  className = '',
  style = {},
  width,
  height,
  borderRadius
}) => {
  return (
    <div
      className={`skeleton-pulse ${className}`}
      style={{
        width,
        height,
        borderRadius,
        ...style
      }}
    />
  );
};

/**
 * Skeleton Loader for Document Repository Cards
 */
export const DocumentCardSkeleton: React.FC<{ count?: number }> = ({ count = 1 }) => {
  return (
    <>
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={`doc-skeleton-${idx}`}
          className="doc-card border-soft"
          style={{
            padding: '20px',
            background: 'var(--surface-card)',
            minHeight: '160px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between'
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
              <Skeleton width="55%" height="18px" borderRadius="4px" />
              <Skeleton width="25%" height="16px" borderRadius="10px" />
            </div>
            <Skeleton width="35%" height="12px" borderRadius="4px" style={{ marginTop: '10px' }} />
          </div>
          <div style={{ display: 'flex', gap: '8px', marginTop: '20px' }}>
            <Skeleton style={{ flex: 1 }} height="32px" borderRadius="6px" />
            <Skeleton width="70px" height="32px" borderRadius="6px" />
          </div>
        </div>
      ))}
    </>
  );
};

/**
 * Skeleton Loader for Contract Template Cards
 */
export const TemplateCardSkeleton: React.FC<{ count?: number }> = ({ count = 1 }) => {
  return (
    <>
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={`tmpl-skeleton-${idx}`}
          className="doc-card border-soft"
          style={{
            padding: '20px',
            background: 'var(--surface-card)',
            minHeight: '160px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between'
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
              <Skeleton width="36px" height="36px" borderRadius="8px" />
              <div style={{ flex: 1 }}>
                <Skeleton width="40%" height="10px" borderRadius="4px" style={{ marginBottom: '6px' }} />
                <Skeleton width="70%" height="16px" borderRadius="4px" />
              </div>
            </div>
            <Skeleton width="90%" height="12px" borderRadius="4px" style={{ marginTop: '10px' }} />
          </div>
          <div style={{ display: 'flex', gap: '8px', marginTop: '16px' }}>
            <Skeleton width="110px" height="34px" borderRadius="6px" />
            <Skeleton style={{ flex: 1 }} height="34px" borderRadius="6px" />
          </div>
        </div>
      ))}
    </>
  );
};

/**
 * Skeleton Loader for Data Table Rows (Team Roster, Logs, etc.)
 */
export const TableRowsSkeleton: React.FC<{ rows?: number; cols?: number }> = ({ rows = 3, cols = 4 }) => {
  return (
    <>
      {Array.from({ length: rows }).map((_, rIdx) => (
        <tr key={`row-skeleton-${rIdx}`} style={{ borderBottom: '1px solid var(--divider-soft)' }}>
          {Array.from({ length: cols }).map((_, cIdx) => (
            <td key={`col-skeleton-${cIdx}`} style={{ padding: '16px 20px' }}>
              <Skeleton width={`${50 + ((cIdx * 15) % 40)}%`} height="14px" borderRadius="4px" />
            </td>
          ))}
        </tr>
      ))}
    </>
  );
};

/**
 * Skeleton Loader for Dashboard KPI & Analytics Grid
 */
export const DashboardAnalyticsSkeleton: React.FC = () => {
  return (
    <div className="dashboard-analytics-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '20px' }}>
      <div className="kpi-card border-soft" style={{ gridColumn: 'span 2' }}>
        <Skeleton width="40%" height="14px" borderRadius="4px" />
        <Skeleton width="30%" height="32px" borderRadius="6px" style={{ marginTop: '12px', marginBottom: '12px' }} />
        <Skeleton width="100%" height="8px" borderRadius="4px" />
      </div>
      <div className="kpi-card border-soft">
        <Skeleton width="50%" height="14px" borderRadius="4px" />
        <Skeleton width="40%" height="32px" borderRadius="6px" style={{ marginTop: '12px' }} />
      </div>
      <div className="kpi-card border-soft">
        <Skeleton width="50%" height="14px" borderRadius="4px" />
        <Skeleton width="40%" height="32px" borderRadius="6px" style={{ marginTop: '12px' }} />
      </div>
    </div>
  );
};

export default Skeleton;
