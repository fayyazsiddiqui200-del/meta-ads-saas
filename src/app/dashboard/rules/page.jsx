"use client";

import { useState, useEffect } from 'react';
import Card from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import { useAuth } from '@/context/AuthContext';
import { doc, getDoc, collection, addDoc, getDocs, deleteDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useRouter } from 'next/navigation';

export default function AutomatedRulesPage() {
  const router = useRouter();
  const { user } = useAuth();
  
  const [loading, setLoading] = useState(true);
  const [campaigns, setCampaigns] = useState([]);
  const [rules, setRules] = useState([]);
  const [logs, setLogs] = useState([]);
  const [token, setToken] = useState(null);

  // Form State
  const [campaignId, setCampaignId] = useState('');
  const [metric, setMetric] = useState('ROAS');
  const [condition, setCondition] = useState('<');
  const [value, setValue] = useState('');
  const [action, setAction] = useState('PAUSE');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      if (!user?.uid) return;

      try {
        // 1. Get Token
        const userDoc = await getDoc(doc(db, 'users', user.uid));
        if (!userDoc.exists() || !userDoc.data().meta_access_token) {
          setLoading(false);
          return;
        }
        
        const currentToken = userDoc.data().meta_access_token;
        setToken(currentToken);

        // 2. Fetch active rules and logs
        await fetchRules();
        await fetchLogs();

        // 3. Get Ad Account and Campaigns
        const accountsRes = await fetch('/api/meta/accounts', {
          headers: { 'Authorization': `Bearer ${currentToken}` }
        });
        
        if (accountsRes.ok) {
          const accountsData = await accountsRes.json();
          if (accountsData.adAccounts && accountsData.adAccounts.length > 0) {
            const selectedAccountId = accountsData.adAccounts[0].id;
            
            // Fetch campaigns for the dropdown
            const campaignsRes = await fetch(`/api/meta/campaigns?ad_account_id=${selectedAccountId}&date_preset=last_30d`, {
              headers: { 'Authorization': `Bearer ${currentToken}` }
            });
            
            if (campaignsRes.ok) {
              const campaignsData = await campaignsRes.json();
              setCampaigns(campaignsData.campaigns || []);
              if (campaignsData.campaigns?.length > 0) {
                setCampaignId(campaignsData.campaigns[0].id);
              }
            }
          }
        }
      } catch (err) {
        console.error("Error loading rules page:", err);
      }
      setLoading(false);
    };

    fetchData();
  }, [user]);

  const fetchRules = async () => {
    if (!user?.uid) return;
    const rulesSnapshot = await getDocs(collection(db, 'users', user.uid, 'rules'));
    const rulesList = rulesSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    setRules(rulesList);
  };

  const fetchLogs = async () => {
    if (!user?.uid) return;
    const logsSnapshot = await getDocs(collection(db, 'users', user.uid, 'logs'));
    const logsList = logsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    logsList.sort((a, b) => {
      const timeA = a.timestamp?.seconds || 0;
      const timeB = b.timestamp?.seconds || 0;
      return timeB - timeA; // Descending
    });
    setLogs(logsList);
  };

  const handleCreateRule = async (e) => {
    e.preventDefault();
    if (!campaignId || !value) return alert("Please fill all fields.");
    
    setSaving(true);
    try {
      const selectedCampaign = campaigns.find(c => c.id === campaignId);
      
      await addDoc(collection(db, 'users', user.uid, 'rules'), {
        campaignId,
        campaignName: selectedCampaign?.name || 'Unknown',
        metric,
        condition,
        value: parseFloat(value),
        action,
        createdAt: serverTimestamp()
      });
      
      alert('Rule created successfully!');
      setValue('');
      await fetchRules(); // Refresh table
    } catch (err) {
      console.error(err);
      alert('Error saving rule');
    }
    setSaving(false);
  };

  const handleDeleteRule = async (ruleId) => {
    if (!confirm("Are you sure you want to delete this rule?")) return;
    try {
      await deleteDoc(doc(db, 'users', user.uid, 'rules', ruleId));
      setRules(rules.filter(r => r.id !== ruleId));
    } catch (err) {
      console.error(err);
      alert("Error deleting rule.");
    }
  };

  if (loading) {
    return <div style={{ padding: '2rem', textAlign: 'center' }}>Loading Rules Engine...</div>;
  }

  if (!token) {
    return (
      <Card style={{ marginTop: '2rem' }}>
        <div style={{ textAlign: 'center', padding: '3rem 0' }}>
          <h2 style={{ fontSize: '1.25rem', marginBottom: '1rem' }}>No Data Available</h2>
          <p style={{ color: 'var(--text-secondary)', marginBottom: '1.5rem' }}>
            Connect your Meta Ads account to start creating automated optimization rules.
          </p>
          <Button onClick={() => router.push('/dashboard/connect')}>Connect Now</Button>
        </div>
      </Card>
    );
  }

  const inputStyle = {
    width: '100%', 
    padding: '0.75rem', 
    borderRadius: 'var(--radius-md)', 
    background: 'var(--bg-secondary)', 
    border: '1px solid var(--glass-border)', 
    color: 'var(--text-primary)',
    fontWeight: '500',
    fontSize: '1rem',
    outline: 'none'
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
        <h1 style={{ fontSize: '2rem', fontWeight: '800', letterSpacing: '-0.02em' }}>Automated Rules</h1>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '2rem', alignItems: 'start' }}>
        {/* RULE CREATION FORM */}
        <Card>
          <h2 style={{ fontSize: '1.25rem', fontWeight: '700', marginBottom: '1.5rem' }}>Create New Rule</h2>
          
          <form onSubmit={handleCreateRule} style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
            <div>
              <label style={{ display: 'block', marginBottom: '0.5rem', color: 'var(--text-secondary)', fontWeight: '600' }}>Select Campaign</label>
              <select value={campaignId} onChange={(e) => setCampaignId(e.target.value)} style={inputStyle}>
                {campaigns.length === 0 ? <option value="">No campaigns available</option> : null}
                {campaigns.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>

            <div style={{ display: 'flex', gap: '1rem' }}>
              <div style={{ flex: 1 }}>
                <label style={{ display: 'block', marginBottom: '0.5rem', color: 'var(--text-secondary)', fontWeight: '600' }}>Metric</label>
                <select value={metric} onChange={(e) => setMetric(e.target.value)} style={inputStyle}>
                  <option value="ROAS">ROAS (Return on Ad Spend)</option>
                  <option value="CPC">CPC (Cost Per Click)</option>
                  <option value="CTR">CTR (Click-Through Rate)</option>
                </select>
              </div>
              
              <div style={{ width: '80px' }}>
                <label style={{ display: 'block', marginBottom: '0.5rem', color: 'var(--text-secondary)', fontWeight: '600' }}>Condition</label>
                <select value={condition} onChange={(e) => setCondition(e.target.value)} style={inputStyle}>
                  <option value="<">Less than (&lt;)</option>
                  <option value=">">Greater than (&gt;)</option>
                </select>
              </div>
            </div>

            <div>
              <label style={{ display: 'block', marginBottom: '0.5rem', color: 'var(--text-secondary)', fontWeight: '600' }}>Value Threshold</label>
              <input 
                type="number" 
                step="0.01" 
                value={value} 
                onChange={(e) => setValue(e.target.value)} 
                placeholder="e.g. 1.5" 
                style={inputStyle}
                required
              />
            </div>

            <div>
              <label style={{ display: 'block', marginBottom: '0.5rem', color: 'var(--text-secondary)', fontWeight: '600' }}>Action to take</label>
              <select value={action} onChange={(e) => setAction(e.target.value)} style={inputStyle}>
                <option value="PAUSE">Pause Campaign</option>
                <option value="ALERT">Send Email Alert Only</option>
              </select>
            </div>

            <Button type="submit" variant="primary" disabled={saving || campaigns.length === 0} style={{ width: '100%', marginTop: '0.5rem' }}>
              {saving ? 'Saving Rule...' : 'Create Rule'}
            </Button>
          </form>
        </Card>

        {/* RIGHT COLUMN */}
        <div>
          {/* ACTIVE RULES TABLE */}
          <Card>
            <h2 style={{ fontSize: '1.25rem', fontWeight: '700', marginBottom: '1.5rem' }}>Active Rules</h2>
            
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--glass-border)' }}>
                    <th style={{ padding: '1rem', color: 'var(--text-secondary)', fontWeight: '600' }}>Campaign</th>
                    <th style={{ padding: '1rem', color: 'var(--text-secondary)', fontWeight: '600' }}>Condition</th>
                    <th style={{ padding: '1rem', color: 'var(--text-secondary)', fontWeight: '600' }}>Action</th>
                    <th style={{ padding: '1rem', color: 'var(--text-secondary)', fontWeight: '600' }}></th>
                  </tr>
                </thead>
                <tbody>
                  {rules.length === 0 ? (
                    <tr>
                      <td colSpan="4" style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
                        No automated rules created yet.
                      </td>
                    </tr>
                  ) : (
                    rules.map(rule => (
                      <tr key={rule.id} style={{ borderBottom: '1px solid var(--glass-border)' }}>
                        <td style={{ padding: '1rem', fontWeight: '600' }}>{rule.campaignName}</td>
                        <td style={{ padding: '1rem' }}>
                          If <span style={{ color: 'var(--accent-primary)', fontWeight: '700' }}>{rule.metric}</span> {rule.condition} <span style={{ color: 'var(--accent-primary)', fontWeight: '700' }}>{rule.value}</span>
                        </td>
                        <td style={{ padding: '1rem' }}>
                          <span style={{ 
                            padding: '0.25rem 0.5rem', 
                            borderRadius: '4px', 
                            fontSize: '0.875rem', 
                            fontWeight: '600',
                            background: rule.action === 'PAUSE' ? 'rgba(239, 68, 68, 0.1)' : 'rgba(59, 130, 246, 0.1)',
                            color: rule.action === 'PAUSE' ? 'var(--danger)' : 'var(--accent-primary)'
                          }}>
                            {rule.action === 'PAUSE' ? 'PAUSE CAMPAIGN' : 'ALERT ONLY'}
                          </span>
                        </td>
                        <td style={{ padding: '1rem', textAlign: 'right' }}>
                          <button 
                            onClick={() => handleDeleteRule(rule.id)}
                            style={{ background: 'none', border: 'none', color: 'var(--danger)', cursor: 'pointer', fontWeight: '600' }}
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>

          {/* EXECUTION LOGS TABLE */}
          <Card style={{ marginTop: '2rem' }}>
            <h2 style={{ fontSize: '1.25rem', fontWeight: '700', marginBottom: '1.5rem' }}>Execution History / Logs</h2>
            
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--glass-border)' }}>
                    <th style={{ padding: '1rem', color: 'var(--text-secondary)', fontWeight: '600' }}>Timestamp</th>
                    <th style={{ padding: '1rem', color: 'var(--text-secondary)', fontWeight: '600' }}>Campaign</th>
                    <th style={{ padding: '1rem', color: 'var(--text-secondary)', fontWeight: '600' }}>Action Taken</th>
                    <th style={{ padding: '1rem', color: 'var(--text-secondary)', fontWeight: '600' }}>Reason</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.length === 0 ? (
                    <tr>
                      <td colSpan="4" style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
                        No execution logs yet.
                      </td>
                    </tr>
                  ) : (
                    logs.map(log => (
                      <tr key={log.id} style={{ borderBottom: '1px solid var(--glass-border)' }}>
                        <td style={{ padding: '1rem', fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
                          {log.timestamp?.toDate ? log.timestamp.toDate().toLocaleString() : 'Just now'}
                        </td>
                        <td style={{ padding: '1rem', fontWeight: '600' }}>{log.campaignName}</td>
                        <td style={{ padding: '1rem' }}>
                          <span style={{ 
                            padding: '0.25rem 0.5rem', 
                            borderRadius: '4px', 
                            fontSize: '0.875rem', 
                            fontWeight: '700',
                            background: log.actionTaken === 'PAUSED' ? 'rgba(239, 68, 68, 0.2)' : 'rgba(255, 255, 255, 0.1)',
                            color: log.actionTaken === 'PAUSED' ? '#ff6b6b' : 'var(--text-primary)'
                          }}>
                            {log.actionTaken === 'PAUSED' ? 'AUTOMATICALLY PAUSED' : log.actionTaken}
                          </span>
                        </td>
                        <td style={{ padding: '1rem', fontSize: '0.875rem' }}>{log.reason}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
