import fs from 'fs';
import { PROJECTS_DIR } from './data-dir';
import path from 'path';
import type { ChatTopic } from './chat-topic';
import type { CustomerPersona } from './customer-personas';
import type { FocusGroupSimulationReport } from './simulation-engine';
import { getProjectById } from './storage';

/** A finished simulation together with what the user originally typed. */
export interface SavedSimulation {
  id: string;
  savedAt: string;
  ideaText: string;
  assumptions: string[];
  report: FocusGroupSimulationReport;
}

export interface SavedChatMessage {
  role: 'user' | 'assistant';
  text: string;
  at: string;
}

/** The persona is stored with the chat so it still opens after the persona list changes. */
export interface SavedChat {
  id: string;
  savedAt: string;
  persona: CustomerPersona;
  /** Set when the chat is about a tested idea. */
  topic?: ChatTopic;
  messages: SavedChatMessage[];
}

export interface LabHistory {
  simulations: SavedSimulation[];
  chats: SavedChat[];
}

function historyPath(projectId: string): string | null {
  // Only known project ids become part of a file path.
  return getProjectById(projectId) ? path.join(PROJECTS_DIR, `${projectId}_lab_history.json`) : null;
}

export function readLabHistory(projectId: string): LabHistory {
  const file = historyPath(projectId);
  if (!file || !fs.existsSync(file)) return { simulations: [], chats: [] };
  // A broken file must surface as an error: treating it as empty would overwrite the history on the next save.
  const data = JSON.parse(fs.readFileSync(file, 'utf-8')) as Partial<LabHistory>;
  return { simulations: data.simulations ?? [], chats: data.chats ?? [] };
}

function write(projectId: string, history: LabHistory): void {
  const file = historyPath(projectId);
  if (!file) return;
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(history, null, 2), 'utf-8');
  fs.renameSync(tmp, file);
}

const newId = (prefix: string) => `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

export function saveSimulation(projectId: string, entry: Omit<SavedSimulation, 'id' | 'savedAt'>): SavedSimulation {
  const saved: SavedSimulation = { id: newId('sim'), savedAt: new Date().toISOString(), ...entry };
  const history = readLabHistory(projectId);
  write(projectId, { ...history, simulations: [saved, ...history.simulations] });
  return saved;
}

/** Adds one question and its answer to a chat, starting a new chat when there is none yet. */
export function saveChatTurn(projectId: string, persona: CustomerPersona, question: string, answer: string, chatId?: string, topic?: ChatTopic | null): string {
  const history = readLabHistory(projectId);
  const now = new Date().toISOString();
  const existing = history.chats.find((c) => c.id === chatId && c.persona.id === persona.id);
  const chat: SavedChat = {
    id: existing?.id ?? newId('chat'),
    savedAt: now,
    persona,
    topic: existing?.topic ?? topic ?? undefined,
    messages: [...(existing?.messages ?? []), { role: 'user', text: question, at: now }, { role: 'assistant', text: answer, at: now }],
  };
  write(projectId, { ...history, chats: [chat, ...history.chats.filter((c) => c.id !== chat.id)] });
  return chat.id;
}

export function deleteLabEntry(projectId: string, entryId: string): boolean {
  const history = readLabHistory(projectId);
  const next: LabHistory = {
    simulations: history.simulations.filter((s) => s.id !== entryId),
    chats: history.chats.filter((c) => c.id !== entryId),
  };
  const removed = next.simulations.length + next.chats.length < history.simulations.length + history.chats.length;
  if (removed) write(projectId, next);
  return removed;
}
