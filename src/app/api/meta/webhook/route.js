import { NextResponse } from 'next/server';
import { db } from '@/lib/firebase';
import { doc, collection, addDoc, updateDoc, serverTimestamp } from 'firebase/firestore';

// Ensure this matches the verify token you set in your Facebook App Developer Dashboard
const VERIFY_TOKEN = process.env.META_WEBHOOK_VERIFY_TOKEN || 'ADS_SAAS_SECRET_TOKEN_2026';

export async function GET(request) {
  const searchParams = request.nextUrl.searchParams;
  const mode = searchParams.get('hub.mode');
  const token = searchParams.get('hub.verify_token');
  const challenge = searchParams.get('hub.challenge');

  // Verify the webhook if Meta is sending a verification request
  if (mode && token) {
    if (mode === 'subscribe' && token === VERIFY_TOKEN) {
      console.log('WEBHOOK_VERIFIED');
      return new NextResponse(challenge, { status: 200 });
    } else {
      return new NextResponse('Forbidden', { status: 403 });
    }
  }

  return new NextResponse('Bad Request', { status: 400 });
}

export async function POST(request) {
  try {
    const body = await request.json();

    // Check if it's a valid Meta Webhook payload
    if (body.object === 'page') {
      
      // Iterate over each entry. There may be multiple if batched.
      for (const entry of body.entry) {
        
        // Iterate over changes (the actual leads)
        for (const change of entry.changes) {
          
          if (change.field === 'leadgen') {
            const leadData = change.value;
            
            // To properly route this in a multi-tenant app, you would map leadData.page_id 
            // or leadData.ad_account_id to a specific user's UID in your database.
            // For now, if the UID is passed via the webhook URL query (e.g. ?uid=xyz), we use that.
            // Otherwise, we fallback to a hardcoded test UID or skip.
            const uid = request.nextUrl.searchParams.get('uid') || 'test_user_id';
            
            // 1. Process and save the lead
            const processedLead = await processAndSaveLead(uid, leadData);
            
            // 2. Trigger the automated WhatsApp message asynchronously
            if (processedLead) {
              triggerWhatsAppAutomation(uid, processedLead.docId, processedLead.data);
            }
          }
        }
      }
      return new NextResponse('EVENT_RECEIVED', { status: 200 });
    } else {
      return new NextResponse('Not Found', { status: 404 });
    }
  } catch (error) {
    console.error('Webhook Error:', error);
    return new NextResponse('Internal Server Error', { status: 500 });
  }
}

// ----------------------------------------------------------------------
// HELPER FUNCTIONS
// ----------------------------------------------------------------------

async function processAndSaveLead(uid, leadData) {
  try {
    // In a real production app, leadData only contains a 'leadgen_id'.
    // You must make a Graph API call using that ID to fetch the actual user inputs:
    // GET https://graph.facebook.com/v19.0/{leadgen_id}?access_token={page_token}
    
    // For this engine build, we will simulate the extraction of those fields 
    // assuming we fetched them, or if we pass them directly for testing.
    const customerName = leadData.fullName || 'Live Webhook Lead';
    const phoneNumber = leadData.phoneNumber || '+1 555-000-0000';
    const campaignName = leadData.campaign_name || 'Incoming Webhook Campaign';

    const newLead = {
      campaignName,
      customerName,
      phoneNumber,
      status: 'New Lead', // Initial Status
      timestamp: serverTimestamp(),
      leadgenId: leadData.leadgen_id || `mock_${Date.now()}`
    };

    // Save to Firestore
    const docRef = await addDoc(collection(db, 'users', uid, 'leads'), newLead);
    console.log(`Lead saved to Firestore with ID: ${docRef.id}`);

    return { docId: docRef.id, data: newLead };
  } catch (error) {
    console.error('Error saving lead to Firestore:', error);
    return null;
  }
}

// This function acts as our generic/mock wrapper for the WhatsApp API provider
async function triggerWhatsAppAutomation(uid, docId, leadData) {
  console.log(`[WhatsApp Engine] Initiating automation for ${leadData.phoneNumber}...`);
  
  try {
    // Simulate network delay for API call (e.g. calling Meta Cloud API or Twilio)
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    // --- MOCK API CALL SUCCESS ---
    console.log(`[WhatsApp Engine] Message successfully delivered to ${leadData.customerName}!`);
    
    // Update the Firestore document to reflect the new status
    const leadRef = doc(db, 'users', uid, 'leads', docId);
    await updateDoc(leadRef, {
      status: 'WhatsApp Sent'
    });
    console.log(`[Firestore] Lead ${docId} status updated to 'WhatsApp Sent'.`);
    
  } catch (error) {
    console.error(`[WhatsApp Engine] Failed to send message to ${leadData.phoneNumber}`, error);
    // You could update status to 'Failed' here if needed
  }
}
