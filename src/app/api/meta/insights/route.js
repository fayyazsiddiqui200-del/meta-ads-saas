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

    // Format the ad account ID correctly (Meta expects 'act_<ID>')
    const formattedAccountId = adAccountId.startsWith('act_') ? adAccountId : `act_${adAccountId}`;

    // 1. Fetch Aggregated Metrics
    const aggregatedUrl = `https://graph.facebook.com/v19.0/${formattedAccountId}/insights?fields=spend,impressions,clicks,cpc,ctr,purchase_roas&date_preset=${datePreset}&level=account`;
    const aggregatedRes = await fetch(aggregatedUrl, { headers: { Authorization: `Bearer ${token}` } });
    const aggregatedData = await aggregatedRes.json();

    if (aggregatedData.error) throw new Error(aggregatedData.error.message);

    // 2. Fetch Daily Data for the Chart
    const dailyUrl = `https://graph.facebook.com/v19.0/${formattedAccountId}/insights?fields=spend,purchase_roas&date_preset=${datePreset}&level=account&time_increment=1`;
    const dailyRes = await fetch(dailyUrl, { headers: { Authorization: `Bearer ${token}` } });
    const dailyData = await dailyRes.json();

    if (dailyData.error) throw new Error(dailyData.error.message);

    // Process Aggregated Data
    let summary = {
      spend: 0,
      impressions: 0,
      clicks: 0,
      cpc: 0,
      ctr: 0,
      roas: 0
    };

    if (aggregatedData.data && aggregatedData.data.length > 0) {
      const data = aggregatedData.data[0];
      
      // Calculate average ROAS if available
      let roasValue = 0;
      if (data.purchase_roas && data.purchase_roas.length > 0) {
        const omniPurchase = data.purchase_roas.find(r => r.action_type === 'omni_purchase');
        if (omniPurchase) {
          roasValue = parseFloat(omniPurchase.value);
        } else {
          // Fallback to first roas metric
          roasValue = parseFloat(data.purchase_roas[0].value);
        }
      }

      summary = {
        spend: parseFloat(data.spend) || 0,
        impressions: parseInt(data.impressions) || 0,
        clicks: parseInt(data.clicks) || 0,
        cpc: parseFloat(data.cpc) || 0,
        ctr: parseFloat(data.ctr) || 0,
        roas: roasValue
      };
    }

    // Process Daily Data for Chart
    const chartData = (dailyData.data || []).map(day => {
      let dailyRoas = 0;
      if (day.purchase_roas && day.purchase_roas.length > 0) {
        const omniPurchase = day.purchase_roas.find(r => r.action_type === 'omni_purchase');
        if (omniPurchase) dailyRoas = parseFloat(omniPurchase.value);
        else dailyRoas = parseFloat(day.purchase_roas[0].value);
      }

      return {
        date: day.date_start, // YYYY-MM-DD
        spend: parseFloat(day.spend) || 0,
        roas: dailyRoas
      };
    });

    return NextResponse.json({
      summary,
      chartData
    });
  } catch (error) {
    console.error('Failed to fetch Meta insights:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
