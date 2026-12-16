import { NextRequest, NextResponse } from 'next/server';
import { readProjectPersonas } from '@/lib/customer-personas';
import { parseTopic } from '@/lib/chat-topic';
import { saveChatTurn } from '@/lib/lab-history';
import { chatWithCustomerPersona } from '@/lib/simulation-engine';

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string; personaId: string }> }
) {
  try {
    const { id, personaId } = await context.params;
    const body = await request.json().catch(() => ({}));
    const { chatHistory = [], message, chatId } = body;

    if (!message) {
      return NextResponse.json(
        { success: false, error: 'Mesaj metni zorunludur.' },
        { status: 400 }
      );
    }

    const personas = readProjectPersonas(id);
    const persona = personas.find(p => p.id === personaId);

    if (!persona) {
      return NextResponse.json(
        { success: false, error: 'Karakter bulunamadı.' },
        { status: 404 }
      );
    }

    const topic = parseTopic(body.topic);
    const reply = await chatWithCustomerPersona(id, persona, chatHistory, message, topic);

    let savedChatId: string | undefined;
    try {
      savedChatId = saveChatTurn(id, persona, message, reply, typeof chatId === 'string' ? chatId : undefined, topic);
    } catch (saveErr) {
      console.error('[API Persona Chat POST] Could not save to history:', saveErr);
    }

    return NextResponse.json({
      success: true,
      reply,
      chatId: savedChatId,
      personaId,
      personaName: persona.name
    });
  } catch (error: any) {
    console.error('[API Persona Chat POST] Error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Cevap alınamadı.' },
      { status: 500 }
    );
  }
}
