import { NextResponse } from 'next/server';
import dns from 'node:dns';

dns.setDefaultResultOrder('ipv4first');

export async function GET(request) {
  try {
    const authHeader = request.headers.get('Authorization');
    const token = authHeader?.startsWith('Bearer ') ? authHeader.split('Bearer ')[1] : null;

    if (!token) {
      return NextResponse.json({ error: 'Missing Meta access token' }, { status: 401 });
    }

    // Fetch User Profile
    const profileRes = await fetch(`https://graph.facebook.com/v19.0/me?fields=id,name&access_token=${token}`);
    const profile = await profileRes.json();

    if (profile.error) throw new Error(profile.error.message);

    // Fetch Ad Accounts
    const adAccountsRes = await fetch(`https://graph.facebook.com/v19.0/me/adaccounts?fields=id,name,account_status&access_token=${token}`);
    const adAccounts = await adAccountsRes.json();

    if (adAccounts.error) throw new Error(adAccounts.error.message);

    return NextResponse.json({
      profile: { id: profile.id, name: profile.name },
      adAccounts: adAccounts.data || []
    });
  } catch (error) {
    console.error('Failed to fetch Meta accounts:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
