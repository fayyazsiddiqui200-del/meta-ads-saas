import { NextResponse } from 'next/server';
import { adminDb } from '@/lib/firebaseAdmin';
import dns from 'node:dns';

dns.setDefaultResultOrder('ipv4first');

export async function GET(request) {
  const searchParams = request.nextUrl.searchParams;
  const code = searchParams.get('code');
  const state = searchParams.get('state'); // User UID
  const error = searchParams.get('error');

  if (error) {
    return NextResponse.redirect(new URL('/dashboard/connect?error=access_denied', request.url));
  }

  if (!code || !state) {
    return NextResponse.redirect(new URL('/dashboard/connect?error=invalid_request', request.url));
  }

  try {
    const appId = process.env.NEXT_PUBLIC_META_APP_ID;
    const appSecret = process.env.META_APP_SECRET;
    const redirectUri = `${request.nextUrl.origin}/api/meta/auth`;

    // 1. Exchange code for short-lived token
    const tokenResponse = await fetch(`https://graph.facebook.com/v19.0/oauth/access_token?client_id=${appId}&redirect_uri=${encodeURIComponent(redirectUri)}&client_secret=${appSecret}&code=${code}`);
    const tokenData = await tokenResponse.json();

    if (tokenData.error) {
      console.error('Meta OAuth Error:', tokenData.error);
      throw new Error(tokenData.error.message);
    }

    const shortLivedToken = tokenData.access_token;

    // 2. Exchange short-lived token for long-lived token
    const longLivedResponse = await fetch(`https://graph.facebook.com/v19.0/oauth/access_token?grant_type=fb_exchange_token&client_id=${appId}&client_secret=${appSecret}&fb_exchange_token=${shortLivedToken}`);
    const longLivedData = await longLivedResponse.json();
    
    const accessToken = longLivedData.access_token || shortLivedToken;

    // 3. Return the token to the client to save it using Client SDK
    // This bypasses any Firebase Admin SDK private key corruption issues
    return NextResponse.redirect(new URL(`/dashboard/connect?success=meta_connected&token=${accessToken}`, request.url));
  } catch (err) {
    console.error('Error in Meta Auth callback:', err);
    return NextResponse.redirect(new URL('/dashboard/connect?error=server_error', request.url));
  }
}
