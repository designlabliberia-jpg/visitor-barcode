import { NextRequest, NextResponse } from 'next/server';
import { store } from '@/lib/store';

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const { id } = params;
  
  // Find office index
  const offices = store.getOffices();
  const index = offices.findIndex(office => office.id === id);
  
  if (index === -1) {
    return NextResponse.json({ error: 'Office not found' }, { status: 404 });
  }
  
  // Remove office
  offices.splice(index, 1);
  
  return NextResponse.json({ success: true });
}