/** The AI services VoCus can use. Everything except Gemini is reached through the OpenAI chat format. */
export type AiProviderId = 'gemini' | 'openai' | 'anthropic' | 'ollama' | 'custom';

export interface AiSettings {
  provider: AiProviderId;
  apiKey?: string;
  /** Only for 'custom'; the others have a fixed address. */
  baseUrl?: string;
  /** Required except for Gemini, which picks a fast model by itself. */
  model?: string;
}

export interface AiProvider {
  id: AiProviderId;
  name: string;
  baseUrl?: string;
  needsKey: boolean;
  /** Where to get a key, or the program itself. */
  link?: string;
}

export const AI_PROVIDERS: AiProvider[] = [
  { id: 'gemini', name: 'Google Gemini', needsKey: true, link: 'https://aistudio.google.com/apikey' },
  { id: 'openai', name: 'OpenAI', baseUrl: 'https://api.openai.com/v1', needsKey: true, link: 'https://platform.openai.com/api-keys' },
  { id: 'anthropic', name: 'Anthropic Claude', baseUrl: 'https://api.anthropic.com/v1', needsKey: true, link: 'https://platform.claude.com/settings/keys' },
  { id: 'ollama', name: 'Ollama', baseUrl: 'http://127.0.0.1:11434/v1', needsKey: false, link: 'https://ollama.com/download' },
  { id: 'custom', name: 'OpenAI API', needsKey: false },
];

export const findProvider = (id: unknown) => AI_PROVIDERS.find((p) => p.id === id);
export const baseUrlOf = (settings: AiSettings) => (findProvider(settings.provider)?.baseUrl ?? settings.baseUrl ?? '').replace(/\/+$/, '');
