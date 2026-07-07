import { NextRequest, NextResponse } from 'next/server';
import { store } from '@/lib/store';

export async function POST(request: NextRequest) {
  const body = await request.json();
  const { visitorName, officeId } = body;

  if (!visitorName || !officeId) {
    return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
  }

  const visitor = store.createVisitor(visitorName, officeId);
  return NextResponse.json(visitor, { status: 201 });
}

export async function PUT(request: NextRequest) {
  const body = await request.json();
  const { visitorId } = body;

  if (!visitorId) {
    return NextResponse.json({ error: 'Visitor ID required' }, { status: 400 });
  }

  const checkedOut = store.checkOutVisitor(visitorId);
  return NextResponse.json({ checkedOut });
}