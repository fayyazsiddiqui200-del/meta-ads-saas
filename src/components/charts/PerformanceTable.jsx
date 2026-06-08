"use client";

import styles from './PerformanceTable.module.css';

const data = [
  { id: 1, campaign: 'Summer Sale 2026', spend: '$1,200', impressions: '150,000', clicks: '3,500', ctr: '2.33%', roas: '3.5x' },
  { id: 2, campaign: 'Retargeting - All Visitors', spend: '$450', impressions: '45,000', clicks: '1,200', ctr: '2.66%', roas: '4.2x' },
  { id: 3, campaign: 'Lookalike - Purchase 1%', spend: '$800', impressions: '90,000', clicks: '1,800', ctr: '2.00%', roas: '2.1x' },
];

export default function PerformanceTable() {
  return (
    <div className={styles.tableContainer}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th>Campaign Name</th>
            <th>Spend</th>
            <th>Impressions</th>
            <th>Clicks</th>
            <th>CTR</th>
            <th>ROAS</th>
          </tr>
        </thead>
        <tbody>
          {data.map((row) => (
            <tr key={row.id}>
              <td style={{ fontWeight: '500', color: 'var(--text-primary)' }}>{row.campaign}</td>
              <td>{row.spend}</td>
              <td>{row.impressions}</td>
              <td>{row.clicks}</td>
              <td>{row.ctr}</td>
              <td style={{ color: 'var(--success)' }}>{row.roas}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
