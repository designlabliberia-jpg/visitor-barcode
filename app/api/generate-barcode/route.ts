import { NextRequest, NextResponse } from 'next/server';
// @ts-ignore
import bwipjs from 'bwip-js';

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const data = searchParams.get('data');
  
  if (!data) {
    return NextResponse.json({ error: 'Data parameter required' }, { status: 400 });
  }

  try {
    const pngBuffer = await bwipjs.toBuffer({
      bcid: 'code128',
      text: data,
      scale: 3,
      height: 10,
      includetext: true,
      textxalign: 'center',
    });

    // Convert buffer to Uint8Array for NextResponse
    const pngData = new Uint8Array(pngBuffer);

    return new NextResponse(pngData, {
      headers: {
        'Content-Type': 'image/png',
        'Content-Disposition': `attachment; filename="barcode-${data}.png"`,
      },
    });
  } catch (error) {
    console.error('Barcode generation error:', error);
    return NextResponse.json({ error: 'Failed to generate barcode' }, { status: 500 });
  }
}