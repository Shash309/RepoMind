import OpenAI from 'openai';
import Groq from 'groq-sdk';
import { Response } from 'express';

const ollama = new OpenAI({
  baseURL: 'http://localhost:11434/v1',
  apiKey: 'ollama', // No key needed for local Ollama
});

const mistralClient = new OpenAI({
  baseURL: 'https://api.mistral.ai/v1',
  apiKey: process.env.MISTRAL_API_KEY,
});

// ─── Mistral startup check ────────────────────────────────────────────────────
console.log('MISTRAL_API_KEY:', process.env.MISTRAL_API_KEY ? '✅ loaded' : '❌ MISSING');
console.log('Mistral baseURL:', mistralClient.baseURL);

const testMistral = async () => {
  try {
    await mistralClient.chat.completions.create({
      model: 'mistral-small-latest',
      messages: [{ role: 'user', content: 'ping' }],
      max_tokens: 5,
    });
    console.log('✅ Mistral API connection verified');
  } catch (err: any) {
    console.error('❌ Mistral API test failed:', err.message);
  }
};
if (process.env.MISTRAL_API_KEY) {
  testMistral();
}

const ollamaSystemPrompt = `You are a JSON API endpoint.
RULES YOU MUST FOLLOW WITHOUT EXCEPTION:
1. Your ENTIRE response must be a single valid JSON object
2. Start your response with { and end with }
3. Do NOT write any code (no const, let, for, if, function)
4. Do NOT write any explanation or prose
5. Do NOT use markdown or code fences
6. Do NOT use <think> tags
7. ONLY output the JSON structure requested

If you cannot comply, output exactly: {"error": "cannot comply"}
`;

const estimateTokens = (text: string): number => Math.ceil(text.length / 4);

export const GROQ_MODEL = process.env.GROQ_MODEL || 'openai/gpt-oss-120b';

// gpt-oss spends output tokens on reasoning, which counts against the per-minute limit
const groqReasoning = () => (GROQ_MODEL.includes('gpt-oss') ? { reasoning_effort: 'low' as const } : {});

// Tokens per minute allowed for GROQ_MODEL; raise via env on a paid tier.
const GROQ_TPM_LIMIT = parseInt(process.env.GROQ_TPM_LIMIT || '8000', 10);

let groqRateLimitedUntil = 0;

const isGroqRateLimited = (): boolean => Date.now() < groqRateLimitedUntil;

const markGroqRateLimited = (retryAfterSeconds?: string) => {
  const seconds = parseInt(retryAfterSeconds || '60', 10);
  groqRateLimitedUntil = Date.now() + (seconds * 1000);
  console.warn(`Groq marked as rate limited for ${seconds}s`);
};

let groqTokensThisMinute = 0;
let groqMinuteResetTime = Date.now() + 60 * 1000;

const canUseGroq = (estimatedTokens: number): boolean => {
  // Reset minute counter if needed
  if (Date.now() > groqMinuteResetTime) {
    groqTokensThisMinute = 0;
    groqMinuteResetTime = Date.now() + 60 * 1000;
  }
  
  // Daily limits are left to Groq's 429 response (see markGroqRateLimited)
  if (groqTokensThisMinute + estimatedTokens > GROQ_TPM_LIMIT) {
    console.warn(`Groq per-minute limit approaching: ${groqTokensThisMinute}/${GROQ_TPM_LIMIT} used this minute`);
    return false;
  }
  
  return true;
};

// How long until Groq can take this request, or null if it never can or the wait is too long
const groqWaitMs = (estimatedTokens: number): number | null => {
  if (estimatedTokens > GROQ_TPM_LIMIT) return null;
  const now = Date.now();
  const budgetWait = canUseGroq(estimatedTokens) ? 0 : groqMinuteResetTime - now;
  const wait = Math.max(budgetWait, groqRateLimitedUntil - now, 0);
  return wait <= 65_000 ? wait + 500 : null;
};

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const trackGroqMinuteUsage = (tokens: number) => {
  groqTokensThisMinute += tokens;
  console.log(`Groq this minute: ${groqTokensThisMinute}/${GROQ_TPM_LIMIT}`);
};

export class CombinedProviderError extends Error {
  errors: any[];
  constructor(message: string, errors: any[]) {
    super(message);
    this.name = 'CombinedProviderError';
    this.errors = errors;
  }
}

const validateJSON = (raw: string) => {
  const cleaned = raw.replace(/<think>[\s\S]*?<\/think>/g, '').trim();
  
  // Code indicator check
  const codeIndicators = [
    /^\s*const\s+/m,
    /^\s*let\s+/m,
    /^\s*var\s+/m,
    /^\s*for\s*\(/m,
    /^\s*if\s*\(/m,
    /^\s*function\s+/m,
    /^\s*return\s+/m,
  ];
  
  const looksLikeCode = codeIndicators.some(p => p.test(cleaned)) &&
    !cleaned.includes('"locations"') &&
    !cleaned.includes('"files"') &&
    !cleaned.includes('"intent"');
  
  if (looksLikeCode) {
    throw new Error('LLM returned code instead of JSON');
  }
  
  // Simple JSON boundary check
  const firstBrace = cleaned.indexOf('{');
  const firstBracket = cleaned.indexOf('[');
  const lastBrace = cleaned.lastIndexOf('}');
  const lastBracket = cleaned.lastIndexOf(']');
  
  if ((firstBrace === -1 && firstBracket === -1) || (lastBrace === -1 && lastBracket === -1)) {
    throw new Error('No JSON object boundaries found in response');
  }
};

export async function askLLMStream(systemPrompt: string, userPrompt: string, res: Response): Promise<string> {
  const combinedPrompt = systemPrompt + '\n' + userPrompt;
  const tokens = estimateTokens(combinedPrompt);
  console.log(`Routing streaming prompt: ~${tokens} tokens`);

  interface StreamProvider {
    name: string;
    fn: () => Promise<any>;
  }

  const providers: StreamProvider[] = [];

  if (tokens > 8000) {
    // Large prompt: Mistral -> Ollama
    providers.push({
      name: 'Mistral',
      fn: () => mistralClient.chat.completions.create({
        model: 'mistral-small-latest',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ],
        temperature: 0.1,
        stream: true,
      })
    });
    providers.push({
      name: 'Ollama',
      fn: () => ollama.chat.completions.create({
        model: 'qwen3',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ],
        stream: true,
      })
    });
  } else {
    // Small/Medium prompt: Groq -> Ollama -> Mistral
    if (canUseGroq(tokens) && !isGroqRateLimited()) {
      providers.push({
        name: 'Groq',
        fn: () => {
          const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });
          return groq.chat.completions.create({
            model: GROQ_MODEL,
            messages: [
              { role: 'system', content: systemPrompt },
              { role: 'user', content: userPrompt }
            ],
            temperature: 0.1,
            stream: true,
          });
        }
      });
    }
    providers.push({
      name: 'Ollama',
      fn: () => ollama.chat.completions.create({
        model: 'qwen3',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ],
        stream: true,
      })
    });
    providers.push({
      name: 'Mistral',
      fn: () => mistralClient.chat.completions.create({
        model: 'mistral-small-latest',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ],
        temperature: 0.1,
        stream: true,
      })
    });
  }

  let responseStream;
  let activeProviderName = '';
  const errors: any[] = [];

  for (const provider of providers) {
    try {
      console.log(`[Stream] Attempting stream with ${provider.name}...`);
      responseStream = await provider.fn();
      activeProviderName = provider.name;
      if (provider.name === 'Groq') trackGroqMinuteUsage(tokens);
      console.log(`[Stream] Success initializing stream with ${provider.name}`);
      break;
    } catch (err: any) {
      console.warn(`[Stream] Provider ${provider.name} failed during initialization:`, err.message || err);
      errors.push(err);
      if (provider.name === 'Groq') {
        if (err.status === 429 || err.statusCode === 429) {
          const retryAfter = err.headers?.get?.('retry-after') || err.headers?.['retry-after'] || '60';
          markGroqRateLimited(retryAfter);
        }
      }
    }
  }

  const wait = responseStream ? null : groqWaitMs(tokens);
  if (wait !== null) {
    console.log(`[Stream] Waiting ${Math.round(wait / 1000)}s for Groq's per-minute limit...`);
    await sleep(wait);
    try {
      responseStream = await new Groq({ apiKey: process.env.GROQ_API_KEY }).chat.completions.create({
        model: GROQ_MODEL,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ],
        temperature: 0.1,
        stream: true,
      });
      activeProviderName = 'Groq';
      trackGroqMinuteUsage(tokens);
    } catch (err: any) {
      errors.push(err);
    }
  }

  if (!responseStream) {
    console.error('[Stream] All streaming providers failed:', errors);
    res.status(500).json({ error: 'All streaming providers failed', details: errors.map(e => e.message || e) });
    return '';
  }

  const preferredProvider = tokens > 8000 ? 'Mistral' : 'Groq';
  const usedFallback = activeProviderName !== preferredProvider;

  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('X-Fallback-Used', usedFallback ? 'true' : 'false');
  res.setHeader('X-Active-Provider', activeProviderName);
  res.flushHeaders();

  let buffer = '';
  let thinkingDone = false;
  let fullContent = '';

  const writeToRes = (text: string) => {
    res.write(text);
    fullContent += text;
  };

  try {
    for await (const chunk of responseStream) {
      const text = chunk.choices[0]?.delta?.content || '';
      if (!text) continue;

      if (thinkingDone) {
        writeToRes(text);
        continue;
      }

      buffer += text;

      if (buffer.includes('</think>')) {
        const afterThink = buffer.split('</think>').pop() || '';
        const cleaned = afterThink.trim();
        if (cleaned) {
          writeToRes(cleaned);
        }
        buffer = '';
        thinkingDone = true;
      } else if (!buffer.includes('<think>') && buffer.length > 20) {
        writeToRes(buffer);
        buffer = '';
        thinkingDone = true;
      }
    }

    if (buffer) {
      const cleaned = buffer.replace(/<think>[\s\S]*?<\/think>/g, '').trim();
      if (cleaned) {
        writeToRes(cleaned);
      }
    }
  } catch (e) {
    console.error('LLM Stream Error:', e);
  } finally {
    res.end();
  }
  return fullContent;
}

export interface LLMOptions {
  jsonMode?: boolean;
  temperature?: number;
  expectJSON?: boolean;
}

interface AskOptions {
  jsonMode: boolean;
  expectJSON: boolean;
  temperature: number;
}

export async function askGroq(
  systemPrompt: string,
  userPrompt: string,
  options: AskOptions
): Promise<string> {
  const combinedPrompt = systemPrompt + '\n' + userPrompt;
  const estimated = estimateTokens(combinedPrompt);
  
  if (!canUseGroq(estimated)) {
    throw new Error('GROQ_LIMIT');
  }

  if (isGroqRateLimited()) {
    throw new Error('GROQ_RATE_LIMITED');
  }

  const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });
  const request = (strictJson: boolean) => groq.chat.completions.create({
    model: GROQ_MODEL,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt }
    ],
    temperature: options.temperature,
    response_format: strictJson ? { type: 'json_object' as const } : undefined,
    ...groqReasoning(),
  });

  let response;
  try {
    response = await request(options.jsonMode);
  } catch (err: any) {
    // Strict JSON mode often rejects replies that quote code; callers parse leniently anyway
    if (!options.jsonMode || !String(err.message).includes('json_validate_failed')) throw err;
    console.warn('Groq rejected its own JSON, retrying without strict mode');
    response = await request(false);
  }

  trackGroqMinuteUsage(response.usage?.total_tokens ?? estimated);

  const result = response.choices[0]?.message?.content || '';

  if (options.expectJSON) {
    validateJSON(result);
  }

  return result;
}

export async function askOllama(
  systemPrompt: string,
  userPrompt: string,
  options: AskOptions
): Promise<string> {
  const messages = [
    { role: 'system' as const, content: systemPrompt },
    { role: 'user' as const, content: userPrompt }
  ];

  const ollamaMessages = options.jsonMode ? [
    {
      role: 'system' as const,
      content: ollamaSystemPrompt
    },
    ...messages
  ] : messages;

  const response = await ollama.chat.completions.create({
    model: 'qwen3',
    messages: ollamaMessages,
    temperature: 0.1,
    response_format: options.jsonMode ? { type: 'json_object' } : undefined,
  });
  const result = response.choices[0]?.message?.content || '';

  if (options.expectJSON) {
    validateJSON(result);
  }

  return result;
}

export async function askMistral(
  systemPrompt: string,
  userPrompt: string,
  options: AskOptions
): Promise<string> {
  const response = await mistralClient.chat.completions.create({
    model: 'mistral-small-latest',
    messages: [
      { role: 'system' as const, content: systemPrompt },
      { role: 'user' as const, content: userPrompt }
    ],
    temperature: options.temperature,
    response_format: options.jsonMode ? { type: 'json_object' } : undefined,
  });
  const content = response.choices?.[0]?.message?.content;
  const result = typeof content === 'string' ? content : '';

  if (options.expectJSON) {
    validateJSON(result);
  }

  return result;
}

export async function askLLM(
  systemPrompt: string,
  userPrompt: string,
  options: LLMOptions | boolean = false,
  temperature = 0.1
): Promise<string> {
  let jsonMode = false;
  let expectJSON = false;
  let temp = temperature;

  if (typeof options === 'boolean') {
    jsonMode = options;
    expectJSON = options;
  } else if (options && typeof options === 'object') {
    jsonMode = !!options.jsonMode;
    expectJSON = !!options.expectJSON;
    if (options.temperature !== undefined) {
      temp = options.temperature;
    }
  }

  const opts = { jsonMode, expectJSON, temperature: temp };
  const combinedPrompt = systemPrompt + '\n' + userPrompt;
  const tokens = estimateTokens(combinedPrompt);
  console.log(`Routing prompt: ~${tokens} tokens`);

  type Provider = { name: string; ask: typeof askGroq };
  const groq: Provider = { name: 'Groq', ask: askGroq };
  const ollamaProvider: Provider = { name: 'Ollama', ask: askOllama };
  const mistral: Provider = { name: 'Mistral', ask: askMistral };

  // Preference order by prompt size. Large prompts exceed Groq's per-minute limit.
  // askGroq itself throws when Groq is rate limited or out of budget.
  const providers =
    tokens > 8000 ? [mistral, ollamaProvider]
    : tokens > 3000 ? [ollamaProvider, mistral, groq]
    : [groq, ollamaProvider, mistral];

  const errors: any[] = [];

  for (const provider of providers) {
    try {
      console.log(`Trying ${provider.name}...`);
      return await provider.ask(systemPrompt, userPrompt, opts);
    } catch (err: any) {
      errors.push(err);
      console.warn(`${provider.name} failed:`, err.message || err);
      if (provider.name === 'Groq' && (err.status === 429 || err.statusCode === 429)) {
        const retryAfter = err.headers?.get?.('retry-after') || err.headers?.['retry-after'] || '60';
        markGroqRateLimited(retryAfter);
      }
    }
  }

  const wait = groqWaitMs(tokens);
  if (wait !== null) {
    console.log(`Waiting ${Math.round(wait / 1000)}s for Groq's per-minute limit...`);
    await sleep(wait);
    try {
      return await askGroq(systemPrompt, userPrompt, opts);
    } catch (err: any) {
      errors.push(err);
      console.warn('Groq failed after waiting:', err.message || err);
    }
  }

  throw new CombinedProviderError('All LLM providers unavailable', errors);
}
