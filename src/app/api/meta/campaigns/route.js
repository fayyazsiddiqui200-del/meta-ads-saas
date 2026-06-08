import { NextResponse } from 'next/server';

export async function GET(request) {
  try {
    const authHeader = request.headers.get('Authorization');
    const token = authHeader?.startsWith('Bearer ') ? authHeader.split('Bearer ')[1] : null;

    if (!token) {
      return NextResponse.json({ error: 'Missing Meta access token' }, { status: 401 });
    }

    const searchParams = request.nextUrl.searchParams;
    const adAccountId = searchParams.get('ad_account_id');
    const datePreset = searchParams.get('date_preset') || 'last_30d';

    if (!adAccountId) {
      return NextResponse.json({ error: 'Missing ad_account_id' }, { status: 400 });
    }

    const formattedAccountId = adAccountId.startsWith('act_') ? adAccountId : `act_${adAccountId}`;

    const url = `https://graph.facebook.com/v19.0/${formattedAccountId}/insights?fields=campaign_id,campaign_name,spend,impressions,clicks,cpc,ctr,purchase_roas&level=campaign&date_preset=${datePreset}`;
    const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
    const data = await res.json();

    if (data.error) throw new Error(data.error.message);

    const campaigns = (data.data || []).map(campaign => {
      let roasValue = 0;
      if (campaign.purchase_roas && campaign.purchase_roas.length > 0) {
        const omniPurchase = campaign.purchase_roas.find(r => r.action_type === 'omni_purchase');
        if (omniPurchase) roasValue = parseFloat(omniPurchase.value);
        else roasValue = parseFloat(campaign.purchase_roas[0].value);
      }

      return {
        id: campaign.campaign_id || campaign.date_start + campaign.campaign_name,
        name: campaign.campaign_name || 'Unknown Campaign',
        spend: parseFloat(campaign.spend) || 0,
        impressions: parseInt(campaign.impressions) || 0,
        clicks: parseInt(campaign.clicks) || 0,
        cpc: parseFloat(campaign.cpc) || 0,
        ctr: parseFloat(campaign.ctr) || 0,
        roas: roasValue
      };
    });

    return NextResponse.json({ campaigns });
  } catch (error) {
    console.error('Failed to fetch Meta campaigns:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
