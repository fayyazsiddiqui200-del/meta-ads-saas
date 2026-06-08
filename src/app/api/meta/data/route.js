import { NextResponse } from 'next/server';
import { adminDb } from '@/lib/firebaseAdmin';
import { FacebookAdsApi, AdAccount } from 'facebook-nodejs-business-sdk';

export async function GET(request) {
  const searchParams = request.nextUrl.searchParams;
  const uid = searchParams.get('uid');
  const adAccountId = searchParams.get('adAccountId');

  if (!uid || !adAccountId) {
    return NextResponse.json({ error: 'Missing uid or adAccountId' }, { status: 400 });
  }

  try {
    if (!adminDb) {
      return NextResponse.json({ error: 'Firebase Admin not initialized' }, { status: 500 });
    }
    
    const userDoc = await adminDb.collection('users').doc(uid).get();
    if (!userDoc.exists) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    const userData = userDoc.data();
    if (!userData.meta_access_token) {
      return NextResponse.json({ error: 'Meta account not connected' }, { status: 403 });
    }

    // Initialize Facebook Ads SDK
    FacebookAdsApi.init(userData.meta_access_token);
    
    const account = new AdAccount(`act_${adAccountId}`);
    
    // Fetch basic insights
    const insights = await account.getInsights(
      ['spend', 'impressions', 'clicks', 'ctr', 'cpc'],
      { date_preset: 'last_30d' }
    );

    return NextResponse.json({ data: insights.map(i => i._data) });
  } catch (error) {
    console.error('Error fetching Meta data:', error);
    return NextResponse.json({ error: 'Failed to fetch data' }, { status: 500 });
  }
}
