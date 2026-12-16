'use client';

import React, { useState, useRef, useEffect } from 'react';
import { ModalLayer } from '@/components/ui/modal-layer';
import { CustomerPersona } from '@/lib/customer-personas';
import type { ChatTopic } from '@/lib/chat-topic';
import type { SavedChat } from '@/lib/lab-history';
import { PersonaFigure } from '@/components/persona/persona-figure';
import { X, Send, Loader2, Sparkles, User, Bot, HelpCircle } from 'lucide-react';
import { locale, t } from '@/lib/i18n';

interface PersonaChatModalProps {
  isOpen: boolean;
  onClose: () => void;
  persona: CustomerPersona | null;
  projectId: string;
  initialQuestion?: string;
  /** Reopens a past conversation; new messages are added to it. */
  savedChat?: SavedChat | null;
  /** The tested idea this chat is about; the persona remembers it and their reaction. */
  topic?: ChatTopic | null;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
}

export function PersonaChatModal({
  isOpen,
  onClose,
  persona,
  projectId,
  initialQuestion,
  savedChat,
  topic: openedTopic
}: PersonaChatModalProps) {
  const topic = savedChat?.topic ?? openedTopic ?? null;
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [chatId, setChatId] = useState<string | undefined>();
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (persona && isOpen) {
      const initialGreeting: ChatMessage = {
        id: 'greet_1',
        role: 'assistant',
        text: topic?.reaction || t('Selam, ben {0}. Uygulamayı düzenli kullanıyorum. Ne sormak istersin?', persona.name),
        timestamp: new Date().toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' })
      };
      const past: ChatMessage[] = (savedChat?.messages ?? []).map((m, i) => ({
        id: `past_${i}`,
        role: m.role,
        text: m.text,
        timestamp: new Date(m.at).toLocaleString(locale(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
      }));
      setChatId(savedChat?.id);
      setMessages(past.length > 0 && !topic ? past : [initialGreeting, ...past]);

      if (initialQuestion) {
        handleSendMessage(initialQuestion);
      }
    }
  }, [persona, isOpen, savedChat, openedTopic]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  if (!isOpen || !persona) return null;

  const quickQuestions = topic ? [
    t('Seni en çok ne rahatsız etti?'),
    t('Nasıl olsaydı seve seve kullanırdın?'),
    t('Bu yüzden uygulamayı bırakır mıydın?'),
    t('Çevrendekiler buna ne derdi?')
  ] : [
    t('Bu yeni özelliği kullanır mıydın, sana ne hissettiriyor?'),
    t('Uygulamayı silmene veya başka bankaya geçmene ne sebep olur?'),
    t('Arayüzde en çok hangi adımda vakit kaybediyorsun?'),
    t('Bunu kabul etmen için neyi değiştirmemiz gerekirdi?')
  ];

  const handleSendMessage = async (textToSend: string) => {
    if (!textToSend.trim() || loading) return;

    const userMsg: ChatMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      text: textToSend.trim(),
      timestamp: new Date().toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' })
    };

    const newHistory = [...messages, userMsg];
    setMessages(newHistory);
    setInput('');
    setLoading(true);

    try {
      const res = await fetch(`/api/projects/${projectId}/personas/${persona.id}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: textToSend.trim(),
          chatId,
          topic,
          chatHistory: messages.filter((m) => !m.id.startsWith('err_')).map(m => ({ role: m.role, text: m.text }))
        })
      });

      const data = await res.json();
      if (res.ok && data.success && data.reply) {
        if (data.chatId) setChatId(data.chatId);
        const botMsg: ChatMessage = {
          id: `b_${Date.now()}`,
          role: 'assistant',
          text: data.reply,
          timestamp: new Date().toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' })
        };
        setMessages([...newHistory, botMsg]);
      } else {
        const errorMsg: ChatMessage = {
          id: `err_${Date.now()}`,
          role: 'assistant',
          text: t('(Cevap alınamadı. Sorunuzu yeniden gönderin.)'),
          timestamp: new Date().toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' })
        };
        setMessages([...newHistory, errorMsg]);
      }
    } catch (err: any) {
      console.error('Chat error:', err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <ModalLayer>
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-5">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-2xl h-[85vh] flex flex-col shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        
        {/* Header */}
        <div className="p-4 border-b border-slate-800 bg-slate-950/60 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <PersonaFigure persona={persona} crop="face" animated className="w-12 h-12 rounded-xl shrink-0" />
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-white text-base">{persona.name}</h3>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${persona.badgeColor}`}>
                  {t('{0} yaş •', persona.age)} {persona.segmentTitle}
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                {persona.occupation} {t('· Kurgusal karakter')}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-white bg-slate-800/80 hover:bg-slate-700 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {topic && (
          <div className="px-4 py-3 border-b border-slate-800 bg-slate-950/40 shrink-0">
            <div className="text-xs text-slate-500">{t('Konuştuğunuz fikir')}</div>
            <div className="text-sm font-medium text-slate-100">{topic.title}</div>
            <p className="text-sm text-slate-400 mt-0.5 max-h-16 overflow-y-auto">{topic.details}</p>
          </div>
        )}

        {/* Chat Stream */}
        <div className="flex-1 p-4 overflow-y-auto space-y-3.5">
          {messages.map(msg => (
            <div
              key={msg.id}
              className={`flex items-start gap-2.5 ${
                msg.role === 'user' ? 'justify-end' : 'justify-start'
              }`}
            >
              {msg.role === 'assistant' && (
                <PersonaFigure persona={persona} crop="face" className="w-8 h-8 rounded-lg shrink-0 mt-0.5" />
              )}
              <div
                className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-xs sm:text-sm leading-relaxed ${
                  msg.role === 'user'
                    ? 'bg-amber-500 text-slate-950 font-medium rounded-tr-none'
                    : 'bg-slate-950 border border-slate-800 text-slate-200 rounded-tl-none shadow-sm'
                }`}
              >
                <p>{msg.text}</p>
                <span
                  className={`text-[9px] block mt-1 text-right ${
                    msg.role === 'user' ? 'text-slate-800/80' : 'text-slate-500'
                  }`}
                >
                  {msg.timestamp}
                </span>
              </div>
            </div>
          ))}

          {loading && (
            <div className="flex items-center gap-2 text-xs text-slate-400 bg-slate-950/60 p-3 rounded-2xl border border-slate-800 w-fit">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-400" />
              <span>{persona.name} {t('düşünüyor…')}</span>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Suggested Quick Questions */}
        <div className="p-2.5 bg-slate-950/80 border-t border-slate-800/80 flex items-center gap-1.5 overflow-x-auto scrollbar-none shrink-0">
          <span className="text-[11px] text-slate-500 font-semibold flex items-center gap-1 shrink-0 ml-1">
            <HelpCircle className="w-3 h-3 text-slate-400" /> {t('Örnek sorular')}
          </span>
          {quickQuestions.map((q, idx) => (
            <button
              key={idx}
              onClick={() => handleSendMessage(q)}
              className="px-2.5 py-1 rounded-lg text-[11px] font-medium bg-slate-900 border border-slate-800 hover:border-amber-500/40 text-slate-300 hover:text-amber-200 transition-colors whitespace-nowrap shrink-0"
            >
              {q}
            </button>
          ))}
        </div>

        {/* Input Bar */}
        <div className="p-3 border-t border-slate-800 bg-slate-950 flex items-center gap-2 shrink-0">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleSendMessage(input);
            }}
            placeholder={t('Sorunuzu yazın')}
            className="flex-1 bg-slate-900 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-1 focus:ring-amber-500"
          />
          <button
            onClick={() => handleSendMessage(input)}
            disabled={!input.trim() || loading}
            className="p-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 font-bold transition-all shadow-md cursor-pointer shrink-0"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>

      </div>
    </div>
    </ModalLayer>
  );
}
