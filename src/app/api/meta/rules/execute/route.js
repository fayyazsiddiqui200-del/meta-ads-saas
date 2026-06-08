import { NextResponse } from 'next/server';
import { db } from '@/lib/firebase';
import { doc, getDoc, collection, getDocs, addDoc, serverTimestamp } from 'firebase/firestore';

export async function GET(request) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const uid = searchParams.get('uid');

    if (!uid) {
      return NextResponse.json({ error: 'Missing uid parameter. Cron job must provide uid.' }, { status: 400 });
    }

    // 1. Fetch User Data to get the Meta Token
    const userDocRef = doc(db, 'users', uid);
    const userDoc = await getDoc(userDocRef);
    
    if (!userDoc.exists() || !userDoc.data().meta_access_token) {
      return NextResponse.json({ error: 'User does not exist or has no Meta token' }, { status: 404 });
    }
    
    const token = userDoc.data().meta_access_token;

    // 2. Fetch User's Active Rules
    const rulesSnapshot = await getDocs(collection(db, 'users', uid, 'rules'));
    if (rulesSnapshot.empty) {
      return NextResponse.json({ message: 'No active rules found for this user.' });
    }

    const rules = rulesSnapshot.docs.map(d => ({ id: d.id, ...d.data() }));
    const executionLogs = [];

    // 3. Evaluate Each Rule
    for (const rule of rules) {
      try {
        // Fetch live metrics for the specific campaign (today's data for immediate optimization)
        const insightsUrl = `https://graph.facebook.com/v19.0/${rule.campaignId}/insights?fields=spend,cpc,ctr,purchase_roas&date_preset=today`;
        const res = await fetch(insightsUrl, { headers: { Authorization: `Bearer ${token}` } });
        const data = await res.json();

        if (data.error) {
          console.error(`Error fetching insights for campaign ${rule.campaignId}:`, data.error);
          continue;
        }

        // If no data today, skip
        if (!data.data || data.data.length === 0) continue;

        const metrics = data.data[0];
        
        let roasValue = 0;
        if (metrics.purchase_roas && metrics.purchase_roas.length > 0) {
          const omniPurchase = metrics.purchase_roas.find(r => r.action_type === 'omni_purchase');
          if (omniPurchase) roasValue = parseFloat(omniPurchase.value);
          else roasValue = parseFloat(metrics.purchase_roas[0].value);
        }

        const liveMetrics = {
          ROAS: roasValue,
          CPC: parseFloat(metrics.cpc) || 0,
          CTR: parseFloat(metrics.ctr) || 0,
          SPEND: parseFloat(metrics.spend) || 0
        };

        const targetValue = parseFloat(rule.value);
        const liveValue = liveMetrics[rule.metric];
        
        let conditionMet = false;
        if (rule.condition === '<' && liveValue < targetValue) conditionMet = true;
        if (rule.condition === '>' && liveValue > targetValue) conditionMet = true;

        if (conditionMet) {
          let actionTaken = 'ALERTED';
          
          // Execute Action
          if (rule.action === 'PAUSE') {
            const pauseUrl = `https://graph.facebook.com/v19.0/${rule.campaignId}`;
            // Form URL Encoded body
            const formData = new URLSearchParams();
            formData.append('status', 'PAUSED');
            formData.append('access_token', token);

            const pauseRes = await fetch(pauseUrl, {
              method: 'POST',
              headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
              body: formData.toString()
            });
            
            const pauseData = await pauseRes.json();
            if (!pauseData.error) {
              actionTaken = 'PAUSED';
            } else {
              actionTaken = 'FAILED_TO_PAUSE';
              console.error(pauseData.error);
            }
          }

          const reason = `${rule.metric} was ${liveValue} (Condition: ${rule.condition} ${targetValue})`;

          // Save Execution Log to Firestore
          await addDoc(collection(db, 'users', uid, 'logs'), {
            ruleId: rule.id,
            campaignId: rule.campaignId,
            campaignName: rule.campaignName,
            metric: rule.metric,
            liveValue: liveValue,
            targetValue: targetValue,
            condition: rule.condition,
            actionTaken: actionTaken,
            reason: reason,
            timestamp: serverTimestamp()
          });

          executionLogs.push({ campaign: rule.campaignName, action: actionTaken, reason });
        }
      } catch (err) {
        console.error(`Rule execution failed for ${rule.id}`, err);
      }
    }

    return NextResponse.json({ 
      success: true, 
      message: 'Rules execution completed.', 
      rulesEvaluated: rules.length,
      actionsTaken: executionLogs.length,
      logs: executionLogs 
    });

  } catch (error) {
    console.error('Execution Engine Error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
