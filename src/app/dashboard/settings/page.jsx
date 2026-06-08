"use client";

import { useState, useEffect } from 'react';
import Card from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import { useAuth } from '@/context/AuthContext';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';

export default function SettingsPage() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('profile');
  const [userData, setUserData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchUserData = async () => {
      if (user?.uid) {
        const docRef = doc(db, 'users', user.uid);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          setUserData(docSnap.data());
        }
      }
      setLoading(false);
    };
    fetchUserData();
  }, [user]);

  const tabs = [
    { id: 'profile', label: 'Profile' },
    { id: 'preferences', label: 'Preferences' },
    { id: 'billing', label: 'Billing' },
    { id: 'notifications', label: 'Notifications' },
  ];

  if (loading) return <div style={{ padding: '2rem', textAlign: 'center' }}>Loading Settings...</div>;

  return (
    <div style={{ maxWidth: '1000px', margin: '0 auto' }}>
      <h1 style={{ fontSize: '2rem', fontWeight: '800', letterSpacing: '-0.02em', marginBottom: '2rem' }}>Settings</h1>

      <div style={{ display: 'flex', borderBottom: '1px solid var(--glass-border)', marginBottom: '2rem', gap: '2rem', overflowX: 'auto' }}>
        {tabs.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            style={{
              padding: '0.75rem 0',
              background: 'none',
              border: 'none',
              borderBottom: activeTab === tab.id ? '2px solid var(--accent-primary)' : '2px solid transparent',
              color: activeTab === tab.id ? 'var(--text-primary)' : 'var(--text-secondary)',
              fontWeight: activeTab === tab.id ? '600' : '500',
              cursor: 'pointer',
              fontSize: '1rem',
              transition: 'all 0.2s ease',
              whiteSpace: 'nowrap'
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div>
        {activeTab === 'profile' && <ProfileTab user={user} userData={userData} />}
        {activeTab === 'preferences' && <PreferencesTab user={user} userData={userData} />}
        {activeTab === 'billing' && <BillingTab />}
        {activeTab === 'notifications' && <NotificationsTab user={user} userData={userData} />}
      </div>
    </div>
  );
}

function ProfileTab({ user, userData }) {
  const [name, setName] = useState(userData?.displayName || '');
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!user?.uid) return;
    setSaving(true);
    try {
      await setDoc(doc(db, 'users', user.uid), { displayName: name }, { merge: true });
      alert('Profile updated successfully!');
    } catch (err) {
      console.error(err);
      alert('Failed to update profile.');
    }
    setSaving(false);
  };

  return (
    <Card>
      <h2 style={{ fontSize: '1.25rem', fontWeight: '700', marginBottom: '1.5rem' }}>Personal Information</h2>
      <div style={{ display: 'grid', gap: '1.5rem', maxWidth: '600px' }}>
        <div>
          <label style={{ display: 'block', marginBottom: '0.5rem', color: 'var(--text-secondary)', fontSize: '0.875rem' }}>Email Address</label>
          <input 
            type="email" 
            defaultValue={user?.email || ''} 
            disabled 
            style={{ width: '100%', padding: '0.75rem', borderRadius: 'var(--radius-md)', background: 'rgba(255,255,255,0.05)', border: '1px solid var(--glass-border)', color: 'var(--text-secondary)' }}
          />
        </div>
        <div>
          <label style={{ display: 'block', marginBottom: '0.5rem', color: 'var(--text-secondary)', fontSize: '0.875rem' }}>Display Name</label>
          <input 
            type="text" 
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Enter your name"
            style={{ width: '100%', padding: '0.75rem', borderRadius: 'var(--radius-md)', background: 'var(--bg-secondary)', border: '1px solid var(--glass-border)', color: 'var(--text-primary)' }}
          />
        </div>
        <Button variant="primary" onClick={handleSave} disabled={saving} style={{ width: 'max-content', marginTop: '1rem' }}>
          {saving ? 'Saving...' : 'Save Changes'}
        </Button>
      </div>
    </Card>
  );
}

function PreferencesTab({ user, userData }) {
  const [currency, setCurrency] = useState(userData?.settings?.currency || 'INR');
  const [timezone, setTimezone] = useState(userData?.settings?.timezone || 'Asia/Kolkata');
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!user?.uid) return;
    setSaving(true);
    try {
      await setDoc(doc(db, 'users', user.uid), { 
        settings: { currency, timezone } 
      }, { merge: true });
      alert('Preferences updated successfully!');
      window.location.reload(); // Quick refresh to apply currency site-wide
    } catch (err) {
      console.error(err);
      alert('Failed to update preferences.');
    }
    setSaving(false);
  };

  return (
    <Card>
      <h2 style={{ fontSize: '1.25rem', fontWeight: '700', marginBottom: '1.5rem' }}>App Preferences</h2>
      <div style={{ display: 'grid', gap: '1.5rem', maxWidth: '600px' }}>
        <div>
          <label style={{ display: 'block', marginBottom: '0.5rem', color: 'var(--text-secondary)', fontSize: '0.875rem' }}>Default Currency</label>
          <select 
            value={currency}
            onChange={(e) => setCurrency(e.target.value)}
            style={{ width: '100%', padding: '0.75rem', borderRadius: 'var(--radius-md)', background: 'var(--bg-secondary)', border: '1px solid var(--glass-border)', color: 'var(--text-primary)' }}
          >
            <option value="INR">INR (₹)</option>
            <option value="USD">USD ($)</option>
            <option value="EUR">EUR (€)</option>
            <option value="GBP">GBP (£)</option>
          </select>
        </div>
        <div>
          <label style={{ display: 'block', marginBottom: '0.5rem', color: 'var(--text-secondary)', fontSize: '0.875rem' }}>Timezone</label>
          <select 
            value={timezone}
            onChange={(e) => setTimezone(e.target.value)}
            style={{ width: '100%', padding: '0.75rem', borderRadius: 'var(--radius-md)', background: 'var(--bg-secondary)', border: '1px solid var(--glass-border)', color: 'var(--text-primary)' }}
          >
            <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
            <option value="America/New_York">America/New_York (EST)</option>
            <option value="Europe/London">Europe/London (GMT)</option>
          </select>
        </div>
        <Button variant="primary" onClick={handleSave} disabled={saving} style={{ width: 'max-content', marginTop: '1rem' }}>
          {saving ? 'Updating...' : 'Update Preferences'}
        </Button>
      </div>
    </Card>
  );
}

function BillingTab() {
  return (
    <Card>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '2rem' }}>
        <div>
          <h2 style={{ fontSize: '1.25rem', fontWeight: '700', marginBottom: '0.5rem' }}>Current Plan</h2>
          <p style={{ color: 'var(--text-secondary)' }}>You are currently on the <strong>Pro Plan</strong>.</p>
        </div>
        <div style={{ background: 'var(--accent-primary)', color: 'white', padding: '0.25rem 0.75rem', borderRadius: '999px', fontSize: '0.875rem', fontWeight: '600' }}>Active</div>
      </div>
      
      <div style={{ background: 'rgba(255,255,255,0.05)', padding: '1.5rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--glass-border)', marginBottom: '2rem' }}>
        <div style={{ fontSize: '2rem', fontWeight: '800', marginBottom: '0.5rem' }}>₹2,499<span style={{ fontSize: '1rem', color: 'var(--text-secondary)', fontWeight: '400' }}>/month</span></div>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem' }}>Next billing date is July 8, 2026.</p>
      </div>

      <div style={{ display: 'flex', gap: '1rem' }}>
        <Button variant="primary">Manage Subscription</Button>
        <Button variant="secondary" style={{ border: '1px solid var(--danger)', color: 'var(--danger)', background: 'transparent' }}>Cancel Plan</Button>
      </div>
    </Card>
  );
}

function NotificationsTab({ user, userData }) {
  const [alerts, setAlerts] = useState(userData?.notifications || {
    dailyReport: true,
    disconnectAlert: true,
    newFeatures: false
  });

  const toggleAlert = async (key) => {
    const newValue = !alerts[key];
    const newAlerts = { ...alerts, [key]: newValue };
    setAlerts(newAlerts);
    
    if (user?.uid) {
      await setDoc(doc(db, 'users', user.uid), { notifications: newAlerts }, { merge: true });
    }
  };

  return (
    <Card>
      <h2 style={{ fontSize: '1.25rem', fontWeight: '700', marginBottom: '1.5rem' }}>Notification Settings</h2>
      
      <div style={{ display: 'grid', gap: '1.5rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '1.5rem', borderBottom: '1px solid var(--glass-border)' }}>
          <div>
            <h4 style={{ fontWeight: '600', marginBottom: '0.25rem' }}>Daily Performance Report</h4>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem' }}>Receive a daily summary of your ad spend and ROAS via email.</p>
          </div>
          <ToggleSwitch checked={alerts.dailyReport} onChange={() => toggleAlert('dailyReport')} />
        </div>
        
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '1.5rem', borderBottom: '1px solid var(--glass-border)' }}>
          <div>
            <h4 style={{ fontWeight: '600', marginBottom: '0.25rem' }}>Ad Account Disconnected</h4>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem' }}>Get instantly alerted if your Meta API token expires.</p>
          </div>
          <ToggleSwitch checked={alerts.disconnectAlert} onChange={() => toggleAlert('disconnectAlert')} />
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h4 style={{ fontWeight: '600', marginBottom: '0.25rem' }}>New Feature Announcements</h4>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem' }}>Updates about new features and improvements to the dashboard.</p>
          </div>
          <ToggleSwitch checked={alerts.newFeatures} onChange={() => toggleAlert('newFeatures')} />
        </div>
      </div>
    </Card>
  );
}

function ToggleSwitch({ checked, onChange }) {
  return (
    <div 
      onClick={onChange}
      style={{
        width: '44px',
        height: '24px',
        backgroundColor: checked ? 'var(--accent-primary)' : 'rgba(255,255,255,0.2)',
        borderRadius: '12px',
        position: 'relative',
        cursor: 'pointer',
        transition: 'background-color 0.2s'
      }}
    >
      <div style={{
        width: '20px',
        height: '20px',
        backgroundColor: 'white',
        borderRadius: '50%',
        position: 'absolute',
        top: '2px',
        left: checked ? '22px' : '2px',
        transition: 'left 0.2s',
        boxShadow: '0 2px 4px rgba(0,0,0,0.2)'
      }} />
    </div>
  );
}
