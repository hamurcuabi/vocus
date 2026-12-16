import { NextRequest, NextResponse } from 'next/server';
import {
  readProjectPersonas,
  saveProjectPersonas,
  calibratePersonasWithReviews,
  EXTENDED_CUSTOMER_PERSONAS,
  discoverNewPersonasWithAI,
  CustomerPersona
} from '@/lib/customer-personas';
import { readProjectReviews } from '@/lib/storage';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const personas = readProjectPersonas(id);
    return NextResponse.json({
      success: true,
      personas
    });
  } catch (error: any) {
    console.error('[API Personas GET] Error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Karakterler yüklenemedi.' },
      { status: 500 }
    );
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json().catch(() => ({}));
    const action = body.action || 'recalibrate';

    if (action === 'discover') {
      const updatedPersonas = await discoverNewPersonasWithAI(id);
      return NextResponse.json({
        success: true,
        personas: updatedPersonas,
        message: 'Yorumlardan yeni karakterler bulundu.'
      });
    }

    if (action === 'create') {
      const customPersona: CustomerPersona = body.persona;
      if (!customPersona || !customPersona.name || !customPersona.segmentTitle) {
        return NextResponse.json(
          { success: false, error: 'Ad ve kullanıcı tipi gerekli.' },
          { status: 400 }
        );
      }

      const existing = readProjectPersonas(id);
      const newPersona: CustomerPersona = {
        ...customPersona,
        id: customPersona.id || `custom_${Date.now()}`,
        isCustom: true
      };

      const merged = [newPersona, ...existing];
      saveProjectPersonas(id, merged);

      return NextResponse.json({
        success: true,
        personas: merged,
        message: `"${newPersona.name}" eklendi.`
      });
    }

    if (action === 'reset') {
      const reviews = readProjectReviews(id);
      const calibrated = calibratePersonasWithReviews(EXTENDED_CUSTOMER_PERSONAS, reviews);
      saveProjectPersonas(id, calibrated);
      return NextResponse.json({
        success: true,
        personas: calibrated,
        message: 'Karakterler başlangıç kadrosuna döndü.'
      });
    }

    // Default: recalibrate
    const reviews = readProjectReviews(id);
    const existing = readProjectPersonas(id);
    const calibrated = calibratePersonasWithReviews(existing, reviews);
    saveProjectPersonas(id, calibrated);

    return NextResponse.json({
      success: true,
      personas: calibrated,
      message: `${calibrated.length} karakter son yorumlara göre güncellendi.`
    });
  } catch (error: any) {
    console.error('[API Personas POST] Error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Karakterler güncellenemedi.' },
      { status: 500 }
    );
  }
}
