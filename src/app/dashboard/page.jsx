"use client";

import { useState, useEffect } from 'react';
import Card from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';

export default function DashboardOverview() {
  const router = useRouter();
  const { user } = useAuth();
  
  const [loading, setLoading] = useState(true);
  const [token, setToken] = useState(null);
  const [adAccount, setAdAccount] = useState(null);
  const [insights, setInsights] = useState(null);
  const [datePreset, setDatePreset] = useState('last_30d');
  const [currencySymbol, setCurrencySymbol] = useState('₹');

  useEffect(() => {
    const fetchData = async () => {
      if (!user?.uid) return;

      try {
        // 1. Get Token & Settings
        const userDoc = await getDoc(doc(db, 'users', user.uid));
        if (!userDoc.exists() || !userDoc.data().meta_access_token) {
          setLoading(false);
          return;
        }
        
        const data = userDoc.data();
        const currentToken = data.meta_access_token;
        setToken(currentToken);

        // Map currency setting to symbol
        const currencySetting = data.settings?.currency || 'INR';
        const symbols = { INR: '₹', USD: '$', EUR: '€', GBP: '£' };
        setCurrencySymbol(symbols[currencySetting] || '₹');

        // 2. Get Ad Account
        const accountsRes = await fetch('/api/meta/accounts', {
          headers: { 'Authorization': `Bearer ${currentToken}` }
        });
        
        if (!accountsRes.ok) throw new Error('Failed to fetch accounts');
        const accountsData = await accountsRes.json();
        
        if (!accountsData.adAccounts || accountsData.adAccounts.length === 0) {
          setLoading(false);
          return;
        }
        
        const selectedAccount = accountsData.adAccounts[0];
        setAdAccount(selectedAccount);

        // 3. Get Insights
        const insightsRes = await fetch(`/api/meta/insights?ad_account_id=${selectedAccount.id}&date_preset=${datePreset}`, {
          headers: { 'Authorization': `Bearer ${currentToken}` }
        });
        
        if (insightsRes.ok) {
          const insightsData = await insightsRes.json();
          setInsights(insightsData);
        }
      } catch (err) {
        console.error("Dashboard error:", err);
      }
      setLoading(false);
    };

    fetchData();
  }, [user, datePreset]);

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '50vh' }}>
        <p style={{ fontSize: '1.25rem', color: 'var(--text-secondary)' }}>Loading Dashboard Data...</p>
      </div>
    );
  }

  if (!token) {
    return (
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
          <h1 style={{ fontSize: '1.875rem', fontWeight: '700' }}>Overview</h1>
        </div>
        <Card style={{ marginTop: '2rem' }}>
          <div style={{ textAlign: 'center', padding: '3rem 0' }}>
            <h2 style={{ fontSize: '1.25rem', marginBottom: '1rem' }}>No Data Available</h2>
            <p style={{ color: 'var(--text-secondary)', marginBottom: '1.5rem' }}>
              Connect your Meta Ads account to start generating reports and visualizing your campaign performance.
            </p>
            <Button onClick={() => router.push('/dashboard/connect')}>Connect Now</Button>
          </div>
        </Card>
      </div>
    );
  }

  const summary = insights?.summary || { spend: 0, impressions: 0, clicks: 0, cpc: 0, ctr: 0, roas: 0 };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '2rem', fontWeight: '800', letterSpacing: '-0.02em' }}>Dashboard</h1>
          {adAccount && (
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', marginTop: '0.25rem' }}>
              Showing data for <strong>{adAccount.name}</strong> ({adAccount.id})
            </p>
          )}
        </div>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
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
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1.5rem', marginBottom: '2rem' }}>
        <MetricCard title="Total Spend" value={`${currencySymbol}${summary.spend.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`} />
        <MetricCard title="Impressions" value={summary.impressions.toLocaleString()} />
        <MetricCard title="Clicks" value={summary.clicks.toLocaleString()} />
        <MetricCard title="CPC (Cost Per Click)" value={`${currencySymbol}${summary.cpc.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`} />
        <MetricCard title="CTR (Click-Through Rate)" value={`${summary.ctr.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`} />
        <MetricCard title="ROAS (Return on Ad Spend)" value={`${summary.roas.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}x`} highlight={true} />
      </div>

      <Card>
        <h3 style={{ fontSize: '1.25rem', fontWeight: '700', marginBottom: '1.5rem' }}>Spend vs. ROAS (Daily)</h3>
        <div style={{ height: '400px', width: '100%' }}>
          {insights?.chartData && insights.chartData.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={insights.chartData} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
                <XAxis dataKey="date" stroke="var(--text-secondary)" tick={{ fill: 'var(--text-secondary)' }} />
                <YAxis yAxisId="left" stroke="var(--text-secondary)" tick={{ fill: 'var(--text-secondary)' }} tickFormatter={(val) => `${currencySymbol}${val}`} />
                <YAxis yAxisId="right" orientation="right" stroke="var(--text-secondary)" tick={{ fill: 'var(--text-secondary)' }} tickFormatter={(val) => `${val}x`} />
                <Tooltip 
                  contentStyle={{ backgroundColor: 'var(--bg-secondary)', borderColor: 'var(--glass-border)', borderRadius: 'var(--radius-md)' }}
                  itemStyle={{ color: 'var(--text-primary)' }}
                />
                <Legend />
                <Line yAxisId="left" type="monotone" dataKey="spend" name={`Spend (${currencySymbol})`} stroke="var(--accent-primary)" strokeWidth={3} activeDot={{ r: 8 }} />
                <Line yAxisId="right" type="monotone" dataKey="roas" name="ROAS (x)" stroke="var(--success)" strokeWidth={3} />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-secondary)' }}>
              No chart data available for the selected period.
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}

function MetricCard({ title, value, highlight = false }) {
  return (
    <Card style={{ 
      border: highlight ? '1px solid var(--accent-primary)' : '1px solid var(--glass-border)',
      background: highlight ? 'linear-gradient(145deg, rgba(59, 130, 246, 0.1) 0%, rgba(30, 64, 175, 0.05) 100%)' : 'var(--bg-secondary)'
    }}>
      <h3 style={{ color: 'var(--text-secondary)', marginBottom: '0.75rem', fontSize: '0.875rem', fontWeight: '600', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
        {title}
      </h3>
      {/* EXTREMELY CLEAR, BOLD FONT FOR NUMBERS AS REQUESTED */}
      <div style={{ 
        fontSize: '2.5rem', 
        fontWeight: '800', 
        fontFamily: 'system-ui, -apple-system, sans-serif',
        lineHeight: '1.2',
        color: highlight ? 'var(--accent-primary)' : 'var(--text-primary)',
        letterSpacing: '-0.02em'
      }}>
        {value}
      </div>
    </Card>
  );
}
