import { NextRequest, NextResponse } from 'next/server';
import { store } from '@/lib/store';

export async function GET() {
  return NextResponse.json(store.getOffices());
}

export async function POST(request: NextRequest) {
  const body = await request.json();
  const { name } = body;
  
  if (!name) {
    return NextResponse.json({ error: 'Office name required' }, { status: 400 });
  }

  const office = store.createOffice(name);
  return NextResponse.json(office, { status: 201 });
}