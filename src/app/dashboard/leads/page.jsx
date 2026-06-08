"use client";

import { useState, useEffect } from 'react';
import Card from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import { useAuth } from '@/context/AuthContext';
import { collection, getDocs, addDoc, serverTimestamp, orderBy, query } from 'firebase/firestore';
import { db } from '@/lib/firebase';

export default function LeadCenterPage() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [leads, setLeads] = useState([]);
  const [injecting, setInjecting] = useState(false);

  useEffect(() => {
    if (user?.uid) {
      fetchLeads();
    }
  }, [user]);

  const fetchLeads = async () => {
    try {
      const q = query(collection(db, 'users', user.uid, 'leads'));
      const querySnapshot = await getDocs(q);
      const leadsData = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      
      // Sort client-side by timestamp descending to avoid needing a Firestore composite index immediately
      leadsData.sort((a, b) => {
        const timeA = a.timestamp?.seconds || 0;
        const timeB = b.timestamp?.seconds || 0;
        return timeB - timeA;
      });

      setLeads(leadsData);
    } catch (error) {
      console.error("Error fetching leads:", error);
    }
    setLoading(false);
  };

  const injectMockData = async () => {
    setInjecting(true);
    try {
      const mockLeads = [
        { campaignName: 'Summer Promo 2026', customerName: 'John Doe', phoneNumber: '+91 9876543210', status: 'New Lead', timestamp: new Date() },
        { campaignName: 'Summer Promo 2026', customerName: 'Jane Smith', phoneNumber: '+91 9123456789', status: 'WhatsApp Sent', timestamp: new Date(Date.now() - 3600000) },
        { campaignName: 'Lead Gen Retargeting', customerName: 'Rahul Kumar', phoneNumber: '+91 9988776655', status: 'Contacted', timestamp: new Date(Date.now() - 7200000) },
        { campaignName: 'Lead Gen Retargeting', customerName: 'Emily Davis', phoneNumber: '+1 555-0198', status: 'New Lead', timestamp: new Date(Date.now() - 10800000) },
        { campaignName: 'Brand Awareness', customerName: 'Chris Wilson', phoneNumber: '+44 7700 900077', status: 'WhatsApp Sent', timestamp: new Date(Date.now() - 86400000) },
      ];

      for (const lead of mockLeads) {
        await addDoc(collection(db, 'users', user.uid, 'leads'), lead);
      }
      await fetchLeads();
      alert("Mock leads injected successfully!");
    } catch (error) {
      console.error("Error injecting mock data:", error);
      alert("Failed to inject mock data.");
    }
    setInjecting(false);
  };

  const getStatusBadge = (status) => {
    let bgColor = 'rgba(255, 255, 255, 0.1)';
    let color = 'var(--text-primary)';

    if (status === 'New Lead') {
      bgColor = 'rgba(234, 179, 8, 0.15)'; // Yellow
      color = '#eab308';
    } else if (status === 'WhatsApp Sent') {
      bgColor = 'rgba(34, 197, 94, 0.15)'; // Green
      color = 'var(--success)';
    } else if (status === 'Contacted') {
      bgColor = 'rgba(59, 130, 246, 0.15)'; // Blue
      color = 'var(--accent-primary)';
    }

    return (
      <span style={{
        padding: '0.35rem 0.75rem',
        borderRadius: '999px',
        fontSize: '0.875rem',
        fontWeight: '700',
        backgroundColor: bgColor,
        color: color,
        display: 'inline-block'
      }}>
        {status}
      </span>
    );
  };

  if (loading) {
    return <div style={{ padding: '2rem', textAlign: 'center' }}>Loading Lead Center...</div>;
  }

  const totalLeads = leads.length;
  const whatsappSent = leads.filter(l => l.status === 'WhatsApp Sent').length;
  const pendingFollowUps = leads.filter(l => l.status === 'New Lead').length;

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
        <h1 style={{ fontSize: '2rem', fontWeight: '800', letterSpacing: '-0.02em' }}>Lead Center</h1>
        {leads.length === 0 && (
          <Button onClick={injectMockData} disabled={injecting} variant="primary">
            {injecting ? 'Generating...' : 'Generate Mock Data'}
          </Button>
        )}
      </div>

      {/* TOP METRICS CARDS */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1.5rem', marginBottom: '2rem' }}>
        <Card style={{ textAlign: 'center', padding: '2rem' }}>
          <h3 style={{ color: 'var(--text-secondary)', fontSize: '1rem', fontWeight: '600', marginBottom: '0.5rem' }}>Total Leads Caught</h3>
          <div style={{ fontSize: '3rem', fontWeight: '800', color: 'var(--text-primary)' }}>{totalLeads}</div>
        </Card>
        
        <Card style={{ textAlign: 'center', padding: '2rem' }}>
          <h3 style={{ color: 'var(--text-secondary)', fontSize: '1rem', fontWeight: '600', marginBottom: '0.5rem' }}>Synced to WhatsApp</h3>
          <div style={{ fontSize: '3rem', fontWeight: '800', color: 'var(--success)' }}>{whatsappSent}</div>
        </Card>

        <Card style={{ textAlign: 'center', padding: '2rem' }}>
          <h3 style={{ color: 'var(--text-secondary)', fontSize: '1rem', fontWeight: '600', marginBottom: '0.5rem' }}>Pending Follow-ups</h3>
          <div style={{ fontSize: '3rem', fontWeight: '800', color: '#eab308' }}>{pendingFollowUps}</div>
        </Card>
      </div>

      {/* LIVE LEADS TABLE */}
      <Card>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
          <h2 style={{ fontSize: '1.25rem', fontWeight: '700' }}>Live Incoming Leads</h2>
        </div>
        
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--glass-border)' }}>
                <th style={{ padding: '1rem', color: 'var(--text-secondary)', fontWeight: '600' }}>Timestamp</th>
                <th style={{ padding: '1rem', color: 'var(--text-secondary)', fontWeight: '600' }}>Campaign Name</th>
                <th style={{ padding: '1rem', color: 'var(--text-secondary)', fontWeight: '600' }}>Customer Name</th>
                <th style={{ padding: '1rem', color: 'var(--text-secondary)', fontWeight: '600' }}>Phone Number</th>
                <th style={{ padding: '1rem', color: 'var(--text-secondary)', fontWeight: '600' }}>Status</th>
              </tr>
            </thead>
            <tbody>
              {leads.length === 0 ? (
                <tr>
                  <td colSpan="5" style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
                    No leads found. Click "Generate Mock Data" to populate the table.
                  </td>
                </tr>
              ) : (
                leads.map(lead => (
                  <tr key={lead.id} style={{ borderBottom: '1px solid var(--glass-border)', transition: 'background-color 0.2s' }}>
                    <td style={{ padding: '1rem', fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
                      {lead.timestamp?.toDate ? lead.timestamp.toDate().toLocaleString() : new Date(lead.timestamp).toLocaleString()}
                    </td>
                    <td style={{ padding: '1rem', fontWeight: '600', color: 'var(--text-primary)' }}>{lead.campaignName}</td>
                    <td style={{ padding: '1rem', fontWeight: '500' }}>{lead.customerName}</td>
                    <td style={{ padding: '1rem', fontFamily: 'monospace', fontSize: '1rem' }}>{lead.phoneNumber}</td>
                    <td style={{ padding: '1rem' }}>
                      {getStatusBadge(lead.status)}
                    </td>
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
