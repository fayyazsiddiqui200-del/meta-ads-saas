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
    const datePreset = searchParams.get('date_preset') || 'last_90d';

    if (!adAccountId) {
      return NextResponse.json({ error: 'Missing ad_account_id' }, { status: 400 });
    }

    const formattedAccountId = adAccountId.startsWith('act_') ? adAccountId : `act_${adAccountId}`;

    // Query the ads endpoint to fetch the creative data along with insights simultaneously
    const url = `https://graph.facebook.com/v19.0/${formattedAccountId}/ads?fields=name,creative{image_url,thumbnail_url},insights.date_preset(${datePreset}){spend,clicks,purchase_roas}&limit=50`;
    
    const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
    const data = await res.json();

    if (data.error) throw new Error(data.error.message);

    const creatives = (data.data || []).map(ad => {
      // Parse Insights
      const insight = (ad.insights && ad.insights.data && ad.insights.data.length > 0) ? ad.insights.data[0] : null;
      
      let spend = 0;
      let clicks = 0;
      let roasValue = 0;

      if (insight) {
        spend = parseFloat(insight.spend) || 0;
        clicks = parseInt(insight.clicks) || 0;

        if (insight.purchase_roas && insight.purchase_roas.length > 0) {
          const omniPurchase = insight.purchase_roas.find(r => r.action_type === 'omni_purchase');
          if (omniPurchase) roasValue = parseFloat(omniPurchase.value);
          else roasValue = parseFloat(insight.purchase_roas[0].value);
        }
      }

      // Parse Creative Asset
      let imageUrl = null;
      let isVideo = false;

      if (ad.creative) {
        // Thumbnail URL usually means it's a video
        if (ad.creative.thumbnail_url) {
          imageUrl = ad.creative.thumbnail_url;
          isVideo = true;
        } else if (ad.creative.image_url) {
          imageUrl = ad.creative.image_url;
        }
      }

      return {
        id: ad.id,
        name: ad.name || 'Unknown Creative',
        imageUrl,
        isVideo,
        spend,
        clicks,
        roas: roasValue
      };
    });

    // Sort by ROAS descending to surface the best creatives first
    creatives.sort((a, b) => b.roas - a.roas);

    return NextResponse.json({ creatives });
  } catch (error) {
    console.error('Failed to fetch Meta Ad Creatives:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
