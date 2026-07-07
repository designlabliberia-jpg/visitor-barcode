import { NextRequest, NextResponse } from 'next/server';
import { store } from '@/lib/store';

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const code = searchParams.get('code');

  if (!code) {
    return NextResponse.json({ error: 'Code required' }, { status: 400 });
  }

  const office = store.findOfficeByCode(code.trim().toUpperCase());
  
  if (!office) {
    return NextResponse.json({
      valid: false,
      message: 'Invalid barcode - Office not found'
    });
  }

  const activeVisitors = office.visitors
    .filter(v => !v.checkedOut)
    .sort((a, b) => new Date(b.checkInTime).getTime() - new Date(a.checkInTime).getTime());

  let message = `Welcome to ${office.name}`;
  if (activeVisitors.length === 1) {
    message = `Welcome ${activeVisitors[0].visitorName} to ${office.name}`;
  } else if (activeVisitors.length > 1) {
    const names = activeVisitors.map(v => v.visitorName).join(', ');
    message = `${activeVisitors.length} visitors in ${office.name}: ${names}`;
  }

  return NextResponse.json({
    valid: true,
    office: { name: office.name, code: office.code },
    visitors: activeVisitors.map(v => ({
      visitorName: v.visitorName,
      checkInTime: v.checkInTime,
      checkedOut: v.checkedOut
    })),
    message
  });
}
