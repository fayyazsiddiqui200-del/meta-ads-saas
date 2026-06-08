import { NextResponse } from 'next/server';
import { adminDb } from '@/lib/firebaseAdmin';
import { FieldValue } from 'firebase-admin/firestore';

export async function POST(request) {
  try {
    const body = await request.json();
    const { uid } = body;

    if (!uid) {
      return NextResponse.json({ error: 'User ID is required' }, { status: 400 });
    }

    if (!adminDb) {
      return NextResponse.json({ error: 'Firebase Admin not configured' }, { status: 500 });
    }

    const userRef = adminDb.collection('users').doc(uid);
    
    // Remove the Meta fields
    await userRef.update({
      meta_access_token: FieldValue.delete(),
      meta_connected_at: FieldValue.delete(),
      selected_ad_account: FieldValue.delete()
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Failed to disconnect Meta account:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
