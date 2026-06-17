import OpenAI from 'openai';
import Groq from 'groq-sdk';
import { Response } from 'express';

const ollama = new OpenAI({
  baseURL: 'http://localhost:11434/v1',
  apiKey: 'ollama', // No key needed for local Ollama
});

const mistralClient = new OpenAI({
  baseURL: 'https://api.mistral.ai/v1',
  apiKey: process.env.MISTRAL_API_KEY || '',
});

// ─── Mistral startup check ────────────────────────────────────────────────────
console.log('MISTRAL_API_KEY:', process.env.MISTRAL_API_KEY ? '✅ loaded' : '❌ MISSING');
if (process.env.MISTRAL_API_KEY) {
  console.log('Mistral configured with baseURL:', mistralClient.baseURL);
}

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

let groqTokensUsedToday = 0;
let groqTokenResetTime = Date.now() + 24 * 60 * 60 * 1000;

const trackGroqUsage = (tokensUsed: number): boolean => {
  if (Date.now() > groqTokenResetTime) {
    groqTokensUsedToday = 0;
    groqTokenResetTime = Date.now() + 24 * 60 * 60 * 1000;
  }
  groqTokensUsedToday += tokensUsed;
  
  if (groqTokensUsedToday > 85000) {
    console.warn(`⚠️ Groq token usage: ${groqTokensUsedToday}/100000 — approaching daily limit, switching to Ollama proactively`);
    return true; // signal to skip Groq
  }
  return false;
};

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
  
  // Check both limits
  if (groqTokensUsedToday > 90000) return false;
  if (groqTokensThisMinute + estimatedTokens > 10000) {
    console.warn(`Groq per-minute limit approaching: ${groqTokensThisMinute}/12000 used this minute`);
    return false;
  }
  
  return true;
};

const trackGroqMinuteUsage = (tokens: number) => {
  groqTokensThisMinute += tokens;
  console.log(`Groq this minute: ${groqTokensThisMinute}/12000`);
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

export async function askLLMStream(systemPrompt: string, userPrompt: string, res: Response) {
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
            model: 'llama-3.3-70b-versatile',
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

  if (!responseStream) {
    console.error('[Stream] All streaming providers failed:', errors);
    res.status(500).json({ error: 'All streaming providers failed', details: errors.map(e => e.message || e) });
    return;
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

  try {
    for await (const chunk of responseStream) {
      const text = chunk.choices[0]?.delta?.content || '';
      if (!text) continue;

      if (thinkingDone) {
        res.write(text);
        continue;
      }

      buffer += text;

      if (buffer.includes('</think>')) {
        const afterThink = buffer.split('</think>').pop() || '';
        const cleaned = afterThink.trim();
        if (cleaned) {
          res.write(cleaned);
        }
        buffer = '';
        thinkingDone = true;
      } else if (!buffer.includes('<think>') && buffer.length > 20) {
        res.write(buffer);
        buffer = '';
        thinkingDone = true;
      }
    }

    if (buffer) {
      const cleaned = buffer.replace(/<think>[\s\S]*?<\/think>/g, '').trim();
      if (cleaned) {
        res.write(cleaned);
      }
    }
  } catch (e) {
    console.error('LLM Stream Error:', e);
  } finally {
    res.end();
  }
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
  const rawResponse = await groq.chat.completions.create({
    model: 'llama-3.3-70b-versatile',
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt }
    ],
    temperature: options.temperature,
    response_format: options.jsonMode ? { type: 'json_object' } : undefined,
  }).asResponse();

  const remainingHeader = rawResponse.headers.get('x-ratelimit-remaining-tokens');
  const remaining = parseInt(remainingHeader || '99999');
  const used = 100000 - remaining; // approximate

  trackGroqUsage(used);
  trackGroqMinuteUsage(estimated);

  const response = await rawResponse.json() as any;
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

  const errors: any[] = [];

  if (tokens > 8000) {
    console.log('Large prompt → Mistral directly');
    try {
      return await askMistral(systemPrompt, userPrompt, opts);
    } catch (err: any) {
      errors.push(err);
      console.warn('Mistral failed, trying Ollama', err.message || err);
      try {
        return await askOllama(systemPrompt, userPrompt, opts);
      } catch (ollamaErr: any) {
        errors.push(ollamaErr);
        console.error('All LLM providers failed for large prompt', errors);
        throw new CombinedProviderError('All LLM providers unavailable', errors);
      }
    }
  }

  if (tokens > 3000 || !canUseGroq(tokens)) {
    console.log('Medium prompt or Groq busy → Ollama → Mistral');
    try {
      return await askOllama(systemPrompt, userPrompt, opts);
    } catch (ollamaErr: any) {
      errors.push(ollamaErr);
      try {
        return await askMistral(systemPrompt, userPrompt, opts);
      } catch (mistralErr: any) {
        errors.push(mistralErr);
        throw new CombinedProviderError('All LLM providers unavailable', errors);
      }
    }
  }

  console.log('Small prompt → Groq');
  try {
    return await askGroq(systemPrompt, userPrompt, opts);
  } catch (err: any) {
    errors.push(err);
    if (err.status === 413 || err.status === 429 || err.message === 'GROQ_LIMIT' || err.message === 'GROQ_RATE_LIMITED' || err.statusCode === 429) {
      if (err.status === 429 || err.statusCode === 429) {
        const retryAfter = err.headers?.get?.('retry-after') || err.headers?.['retry-after'] || '60';
        markGroqRateLimited(retryAfter);
      }
      try {
        return await askOllama(systemPrompt, userPrompt, opts);
      } catch (ollamaErr: any) {
        errors.push(ollamaErr);
        try {
          return await askMistral(systemPrompt, userPrompt, opts);
        } catch (mistralErr: any) {
          errors.push(mistralErr);
          throw new CombinedProviderError('All LLM providers unavailable', errors);
        }
      }
    }
    throw err;
  }
}
