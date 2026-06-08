"use client";

import { useState, useEffect } from 'react';
import Card from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import { useAuth } from '@/context/AuthContext';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useRouter } from 'next/navigation';

export default function ReportsPage() {
  const router = useRouter();
  const { user } = useAuth();
  
  const [loading, setLoading] = useState(true);
  const [campaigns, setCampaigns] = useState([]);
  const [datePreset, setDatePreset] = useState('last_30d');
  const [token, setToken] = useState(null);
  const [currencySymbol, setCurrencySymbol] = useState('₹');

  useEffect(() => {
    const fetchData = async () => {
      if (!user?.uid) return;

      try {
        const userDoc = await getDoc(doc(db, 'users', user.uid));
        if (!userDoc.exists() || !userDoc.data().meta_access_token) {
          setLoading(false);
          return;
        }
        
        const data = userDoc.data();
        const currentToken = data.meta_access_token;
        setToken(currentToken);

        const currencySetting = data.settings?.currency || 'INR';
        const symbols = { INR: '₹', USD: '$', EUR: '€', GBP: '£' };
        setCurrencySymbol(symbols[currencySetting] || '₹');

        const accountsRes = await fetch('/api/meta/accounts', {
          headers: { 'Authorization': `Bearer ${currentToken}` }
        });
        
        if (!accountsRes.ok) throw new Error('Failed to fetch accounts');
        const accountsData = await accountsRes.json();
        
        if (!accountsData.adAccounts || accountsData.adAccounts.length === 0) {
          setLoading(false);
          return;
        }
        
        const selectedAccountId = accountsData.adAccounts[0].id;

        const campaignsRes = await fetch(`/api/meta/campaigns?ad_account_id=${selectedAccountId}&date_preset=${datePreset}`, {
          headers: { 'Authorization': `Bearer ${currentToken}` }
        });
        
        if (campaignsRes.ok) {
          const campaignsData = await campaignsRes.json();
          setCampaigns(campaignsData.campaigns || []);
        }
      } catch (err) {
        console.error("Reports error:", err);
      }
      setLoading(false);
    };

    fetchData();
  }, [user, datePreset]);

  const exportToCSV = () => {
    if (campaigns.length === 0) return;

    const headers = ['Campaign Name', 'Spend', 'Impressions', 'Clicks', 'CPC', 'CTR', 'ROAS'];
    const rows = campaigns.map(c => [
      `"${c.name}"`, 
      c.spend.toFixed(2), 
      c.impressions, 
      c.clicks, 
      c.cpc.toFixed(2), 
      `${c.ctr.toFixed(2)}%`, 
      `${c.roas.toFixed(2)}x`
    ]);

    const csvContent = "data:text/csv;charset=utf-8," 
      + [headers.join(","), ...rows.map(e => e.join(","))].join("\n");

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `meta_ads_report_${datePreset}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '50vh' }}>
        <p style={{ fontSize: '1.25rem', color: 'var(--text-secondary)' }}>Loading Reports...</p>
      </div>
    );
  }

  if (!token) {
    return (
      <Card style={{ marginTop: '2rem' }}>
        <div style={{ textAlign: 'center', padding: '3rem 0' }}>
          <h2 style={{ fontSize: '1.25rem', marginBottom: '1rem' }}>No Data Available</h2>
          <p style={{ color: 'var(--text-secondary)', marginBottom: '1.5rem' }}>
            Connect your Meta Ads account to start generating reports.
          </p>
          <Button onClick={() => router.push('/dashboard/connect')}>Connect Now</Button>
        </div>
      </Card>
    );
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem', flexWrap: 'wrap', gap: '1rem' }}>
        <h1 style={{ fontSize: '2rem', fontWeight: '800', letterSpacing: '-0.02em' }}>Campaign Reports</h1>
        
        <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
          <select 
            value={datePreset}
            onChange={(e) => setDatePreset(e.target.value)}
            style={{ 
              padding: '0.75rem 1rem', 
              borderRadius: 'var(--radius-md)', 
              background: 'var(--bg-secondary)', 
              color: 'var(--text-primary)', 
              border: '1px solid var(--glass-border)',
              fontWeight: '600',
              outline: 'none'
            }}
          >
            <option value="last_7d">Last 7 Days</option>
            <option value="last_30d">Last 30 Days</option>
            <option value="last_90d">Last 90 Days</option>
            <option value="this_month">This Month</option>
          </select>
          <Button variant="primary" onClick={exportToCSV} disabled={campaigns.length === 0}>
            Export to CSV
          </Button>
        </div>
      </div>

      <Card>
        <h2 style={{ fontSize: '1.25rem', marginBottom: '1.5rem', fontWeight: '700' }}>Campaign Performance</h2>
        
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--glass-border)' }}>
                <th style={{ padding: '1rem', color: 'var(--text-secondary)', fontWeight: '600' }}>Campaign Name</th>
                <th style={{ padding: '1rem', color: 'var(--text-secondary)', fontWeight: '600' }}>Spend</th>
                <th style={{ padding: '1rem', color: 'var(--text-secondary)', fontWeight: '600' }}>Impressions</th>
                <th style={{ padding: '1rem', color: 'var(--text-secondary)', fontWeight: '600' }}>Clicks</th>
                <th style={{ padding: '1rem', color: 'var(--text-secondary)', fontWeight: '600' }}>CPC</th>
                <th style={{ padding: '1rem', color: 'var(--text-secondary)', fontWeight: '600' }}>CTR</th>
                <th style={{ padding: '1rem', color: 'var(--text-secondary)', fontWeight: '600' }}>ROAS</th>
              </tr>
            </thead>
            <tbody>
              {campaigns.length === 0 ? (
                <tr>
                  <td colSpan="7" style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
                    No campaigns found for this date range.
                  </td>
                </tr>
              ) : (
                campaigns.map(campaign => (
                  <tr key={campaign.id} style={{ borderBottom: '1px solid var(--glass-border)' }}>
                    <td style={{ padding: '1rem', fontWeight: '500' }}>{campaign.name}</td>
                    <td style={{ padding: '1rem' }}>{currencySymbol}{campaign.spend.toFixed(2)}</td>
                    <td style={{ padding: '1rem' }}>{campaign.impressions.toLocaleString()}</td>
                    <td style={{ padding: '1rem' }}>{campaign.clicks.toLocaleString()}</td>
                    <td style={{ padding: '1rem' }}>{currencySymbol}{campaign.cpc.toFixed(2)}</td>
                    <td style={{ padding: '1rem' }}>{campaign.ctr.toFixed(2)}%</td>
                    <td style={{ padding: '1rem', color: 'var(--success)', fontWeight: '600' }}>{campaign.roas.toFixed(2)}x</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
