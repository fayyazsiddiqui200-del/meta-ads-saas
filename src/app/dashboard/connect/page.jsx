"use client";

import { useState, useEffect } from 'react';
import Card from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import { useAuth } from '@/context/AuthContext';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';

export default function ConnectMetaPage() {
  const { user } = useAuth();
  const [isConnected, setIsConnected] = useState(false);
  const [loading, setLoading] = useState(true);
  const [metaProfile, setMetaProfile] = useState(null);
  const [adAccounts, setAdAccounts] = useState([]);
  const [selectedAccount, setSelectedAccount] = useState('');
  const [disconnecting, setDisconnecting] = useState(false);

  useEffect(() => {
    const fetchMetaDetails = async () => {
      if (!user?.uid) return;
      
      try {
        let currentToken = null;
        
        // 1. Check if token was returned from OAuth redirect
        const params = new URLSearchParams(window.location.search);
        const urlToken = params.get('token');
        
        if (urlToken) {
          // Save it to Firestore directly from the client!
          await setDoc(doc(db, 'users', user.uid), {
            meta_access_token: urlToken,
            meta_connected_at: new Date().toISOString()
          }, { merge: true });
          
          currentToken = urlToken;
          // Clean up URL
          window.history.replaceState({}, document.title, window.location.pathname);
        } else {
          // 2. Or read existing token from Firestore
          const userDoc = await getDoc(doc(db, 'users', user.uid));
          if (userDoc.exists() && userDoc.data().meta_access_token) {
            currentToken = userDoc.data().meta_access_token;
          }
        }

        if (currentToken) {
          // 3. Fetch Facebook Data using the stateless backend API
          const res = await fetch(`/api/meta/accounts`, {
            headers: {
              'Authorization': `Bearer ${currentToken}`
            }
          });
          
          if (res.ok) {
            const data = await res.json();
            setIsConnected(true);
            setMetaProfile(data.profile);
            setAdAccounts(data.adAccounts);
            if (data.adAccounts?.length > 0) {
              setSelectedAccount(data.adAccounts[0].id);
            }
          }
        }
      } catch (error) {
        console.error("Error setting up Meta connection:", error);
      }
      setLoading(false);
    };
    
    fetchMetaDetails();
  }, [user]);

  const handleConnect = () => {
    const appId = process.env.NEXT_PUBLIC_META_APP_ID;
    const redirectUri = `${window.location.origin}/api/meta/auth`;
    const state = user?.uid; 
    
    if (!appId) {
      alert("Meta App ID is not configured.");
      return;
    }

    const authUrl = `https://www.facebook.com/v19.0/dialog/oauth?client_id=${appId}&redirect_uri=${encodeURIComponent(redirectUri)}&state=${state}&scope=ads_management,ads_read`;
    window.location.href = authUrl;
  };

  const handleDisconnect = async () => {
    if (!confirm("Are you sure you want to disconnect your Meta account?")) return;
    setDisconnecting(true);
    try {
      const res = await fetch('/api/meta/disconnect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ uid: user?.uid })
      });
      if (res.ok) {
        setIsConnected(false);
        setMetaProfile(null);
        setAdAccounts([]);
      } else {
        alert("Failed to disconnect.");
      }
    } catch (error) {
      console.error("Disconnection error:", error);
    } finally {
      setDisconnecting(false);
    }
  };

  return (
    <div style={{ maxWidth: '600px', margin: '0 auto' }}>
      <h1 style={{ fontSize: '2rem', fontWeight: '700', marginBottom: '2rem' }}>Connect Meta Account</h1>
      
      <Card>
        {loading ? (
          <div style={{ textAlign: 'center', padding: '2rem' }}>Loading status...</div>
        ) : isConnected ? (
          <div style={{ padding: '2rem 1rem' }}>
            <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
              <div style={{ width: '64px', height: '64px', background: 'var(--success)', borderRadius: '50%', margin: '0 auto 1.5rem', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" style={{ color: 'white' }}>
                  <polyline points="20 6 9 17 4 12"></polyline>
                </svg>
              </div>
              <h2 style={{ fontSize: '1.5rem', marginBottom: '0.5rem', color: 'var(--success)' }}>Successfully Connected!</h2>
              {metaProfile && (
                <p style={{ color: 'var(--text-secondary)' }}>
                  Connected as <strong>{metaProfile.name}</strong> (ID: {metaProfile.id})
                </p>
              )}
            </div>

            {adAccounts.length > 0 && (
              <div style={{ marginBottom: '2rem', background: 'rgba(0,0,0,0.2)', padding: '1.5rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--glass-border)' }}>
                <h3 style={{ fontSize: '1.125rem', marginBottom: '1rem', fontWeight: '600' }}>Select Ad Account to Track</h3>
                <select 
                  value={selectedAccount} 
                  onChange={(e) => setSelectedAccount(e.target.value)}
                  style={{ width: '100%', padding: '1rem', borderRadius: 'var(--radius-md)', background: 'var(--bg-secondary)', color: 'var(--text-primary)', border: '1px solid var(--glass-border)', fontSize: '1rem', outline: 'none' }}
                >
                  {adAccounts.map(acc => (
                    <option key={acc.id} value={acc.id}>
                      {acc.name} ({acc.id})
                    </option>
                  ))}
                </select>
                <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginTop: '1rem' }}>
                  This account will be used to generate your dashboard reports.
                </p>
              </div>
            )}

            <div style={{ display: 'flex', gap: '1rem' }}>
              <Button style={{ flex: 1, backgroundColor: 'var(--danger)', border: 'none' }} onClick={handleDisconnect} disabled={disconnecting}>
                {disconnecting ? 'Disconnecting...' : 'Disconnect Account'}
              </Button>
            </div>
          </div>
        ) : (
          <div style={{ textAlign: 'center', padding: '2rem 1rem' }}>
            <div style={{ width: '64px', height: '64px', background: 'var(--accent-primary)', borderRadius: '50%', margin: '0 auto 1.5rem', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ color: 'white' }}>
                <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"></path>
              </svg>
            </div>
            <h2 style={{ fontSize: '1.5rem', marginBottom: '1rem', fontWeight: '600' }}>Link your Facebook Ads Account</h2>
            <p style={{ color: 'var(--text-secondary)', marginBottom: '2rem', fontSize: '1.125rem' }}>
              By connecting your Meta account, we will be able to fetch your campaigns, ad sets, and ads performance data to generate detailed reports.
            </p>
            <Button size="lg" onClick={handleConnect} style={{ width: '100%' }}>
              Connect with Meta
            </Button>
          </div>
        )}
      </Card>
    </div>
  );
}
