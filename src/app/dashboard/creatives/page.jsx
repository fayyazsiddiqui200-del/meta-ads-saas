"use client";

import { useState, useEffect } from 'react';
import Card from '@/components/ui/Card';
import { useAuth } from '@/context/AuthContext';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { Image as ImageIcon, PlayCircle } from 'lucide-react';
import { getAuth } from 'firebase/auth';

export default function CreativeAnalyticsPage() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [creatives, setCreatives] = useState([]);
  const [currencySymbol, setCurrencySymbol] = useState('₹');

  useEffect(() => {
    if (user?.uid) {
      fetchData();
    }
  }, [user]);

  const fetchData = async () => {
    try {
      // Fetch Currency Preference & Meta Ad Account ID
      const userDoc = await getDoc(doc(db, 'users', user.uid));
      let adAccountId = null;

      if (userDoc.exists()) {
        const data = userDoc.data();
        const currencySetting = data.settings?.currency || 'INR';
        const symbols = { INR: '₹', USD: '$', EUR: '€', GBP: '£' };
        setCurrencySymbol(symbols[currencySetting] || '₹');
        adAccountId = data.metaAdAccountId;
      }

      if (!adAccountId) {
        console.warn('No Meta Ad Account ID found for user.');
        setLoading(false);
        return;
      }

      // Get valid ID token to authenticate with our backend route
      const auth = getAuth();
      const idToken = await auth.currentUser?.getIdToken();
      if (!idToken) throw new Error("Not authenticated");

      // Fetch live creatives from the Meta API
      const res = await fetch(`/api/meta/creatives?ad_account_id=${adAccountId}`, {
        headers: {
          'Authorization': `Bearer ${idToken}`
        }
      });
      const data = await res.json();

      if (res.ok) {
        setCreatives(data.creatives || []);
      } else {
        console.error("Failed to fetch live creatives:", data.error);
      }
    } catch (error) {
      console.error("Error fetching creatives:", error);
    }
    setLoading(false);
  };

  const getRecommendationBadge = (roas) => {
    if (roas >= 3.0) {
      return (
        <span style={{ padding: '0.25rem 0.5rem', borderRadius: '4px', fontSize: '0.75rem', fontWeight: '800', backgroundColor: 'rgba(239, 68, 68, 0.15)', color: '#ef4444' }}>
          Top Performer 🔥
        </span>
      );
    } else if (roas >= 1.5) {
      return (
        <span style={{ padding: '0.25rem 0.5rem', borderRadius: '4px', fontSize: '0.75rem', fontWeight: '800', backgroundColor: 'rgba(34, 197, 94, 0.15)', color: 'var(--success)' }}>
          Scaling Recommended 🚀
        </span>
      );
    } else {
      return (
        <span style={{ padding: '0.25rem 0.5rem', borderRadius: '4px', fontSize: '0.75rem', fontWeight: '700', backgroundColor: 'rgba(255, 255, 255, 0.1)', color: 'var(--text-secondary)' }}>
          Average / Monitor
        </span>
      );
    }
  };

  if (loading) {
    return <div style={{ padding: '2rem', textAlign: 'center' }}>Loading Live Creative Data...</div>;
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
        <h1 style={{ fontSize: '2rem', fontWeight: '800', letterSpacing: '-0.02em' }}>Creative Center</h1>
      </div>

      {creatives.length === 0 ? (
        <Card style={{ textAlign: 'center', padding: '4rem 2rem' }}>
          <h2 style={{ fontSize: '1.25rem', marginBottom: '1rem' }}>No Active Creatives Found</h2>
          <p style={{ color: 'var(--text-secondary)', marginBottom: '1.5rem' }}>
            We couldn't find any active creatives with insights in your connected Meta Ad Account for the last 90 days.
          </p>
        </Card>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '1.5rem' }}>
          {creatives.map((creative) => (
            <Card key={creative.id} style={{ padding: '0', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
              
              {/* THUMBNAIL AREA */}
              <div style={{ 
                height: '160px', 
                backgroundColor: 'rgba(255,255,255,0.03)', 
                borderBottom: '1px solid var(--glass-border)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                position: 'relative',
                overflow: 'hidden'
              }}>
                {/* Render actual image if available */}
                {creative.imageUrl ? (
                  <img 
                    src={creative.imageUrl} 
                    alt={creative.name} 
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }} 
                  />
                ) : (
                  creative.isVideo ? <PlayCircle size={48} color="rgba(255,255,255,0.2)" /> : <ImageIcon size={48} color="rgba(255,255,255,0.2)" />
                )}
                
                {/* Video Play Icon Overlay (if we have a thumbnail for a video) */}
                {creative.imageUrl && creative.isVideo && (
                  <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.3)' }}>
                    <PlayCircle size={48} color="rgba(255,255,255,0.8)" />
                  </div>
                )}

                {/* RECOMMENDATION BADGE (Absolute positioned) */}
                <div style={{ position: 'absolute', top: '1rem', right: '1rem', zIndex: 10 }}>
                  {getRecommendationBadge(creative.roas)}
                </div>
              </div>

              {/* CARD CONTENT */}
              <div style={{ padding: '1.5rem', flex: 1, display: 'flex', flexDirection: 'column' }}>
                <h3 style={{ fontSize: '1.125rem', fontWeight: '700', marginBottom: '1.5rem', lineHeight: '1.4' }}>
                  {creative.name}
                </h3>
                
                <div style={{ marginTop: 'auto', display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.5rem' }}>
                  
                  <div>
                    <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', fontWeight: '600', marginBottom: '0.25rem', textTransform: 'uppercase' }}>Spend</p>
                    <p style={{ fontSize: '1.125rem', fontWeight: '800', color: 'var(--text-primary)' }}>
                      {currencySymbol}{creative.spend.toFixed(0)}
                    </p>
                  </div>
                  
                  <div>
                    <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', fontWeight: '600', marginBottom: '0.25rem', textTransform: 'uppercase' }}>Clicks</p>
                    <p style={{ fontSize: '1.125rem', fontWeight: '800', color: 'var(--text-primary)' }}>
                      {creative.clicks.toLocaleString()}
                    </p>
                  </div>

                  <div>
                    <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', fontWeight: '600', marginBottom: '0.25rem', textTransform: 'uppercase' }}>ROAS</p>
                    <p style={{ fontSize: '1.125rem', fontWeight: '800', color: creative.roas >= 1.5 ? 'var(--success)' : 'var(--danger)' }}>
                      {creative.roas.toFixed(1)}x
                    </p>
                  </div>

                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
