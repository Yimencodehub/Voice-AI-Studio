import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, ThinkingLevel, Type, type Content } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

type ChatMode = 'assistant' | 'script-writer' | 'translator' | 'lyrics';

interface IncomingHistoryMessage {
  role: 'user' | 'model';
  text: string;
}

interface ChatRequestBody {
  message?: string;
  history?: IncomingHistoryMessage[];
  mode?: ChatMode;
  preferredLanguage?: string;
  stream?: boolean;
}

interface TtsRequestBody {
  text?: string;
  language?: string;
  voiceName?: string;
  style?: string;
  emotion?: string;
  emotionIntensity?: number;
  metadata?: {
    emotion?: string;
    emotionIntensity?: number;
    speed?: number;
    pitch?: number;
  };
}

interface DictionaryRequestBody {
  text?: string;
  sourceLanguage?: string;
  targetLanguage?: string;
}

function getApiKey(): string | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return apiKey;
}

const cachedKey = getApiKey();

const sharedAi = cachedKey
  ? new GoogleGenAI({
      apiKey: cachedKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

const ttsAi = cachedKey
  ? new GoogleGenAI({
      apiKey: cachedKey,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

function getAiClients() {
  if (sharedAi && ttsAi) {
    return { ai: sharedAi, tts: ttsAi };
  }
  const key = getApiKey();
  if (!key) return null;
  return {
    ai: new GoogleGenAI({
      apiKey: key,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    }),
    tts: new GoogleGenAI({
      apiKey: key,
      apiVersion: 'v1beta',
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    }),
  };
}

function buildSystemInstruction(mode: ChatMode, preferredLanguage: string): string {
  const isAuto =
    !preferredLanguage ||
    preferredLanguage === 'Auto' ||
    preferredLanguage === 'Auto-Detect';

  const langNote = isAuto
    ? 'Reply in the same language the user writes in (fluently supporting Amharic, Afaan Oromo, Tigrinya, Somali, Swahili, English, Arabic, French, Spanish, and all world languages).'
    : `IMPORTANT: You MUST explain and write your entire response strictly in ${preferredLanguage}, even if the user asked their question in English or another language. Explain clearly, naturally, and directly in ${preferredLanguage}.`;

  const base =
    'You are the built-in AI Chat assistant inside Professional Multilingual Voice AI Studio. Give clear, helpful, well-structured explanations that are easy both to read and to listen to aloud.';

  if (mode === 'script-writer') {
    return `${base} ${langNote} Specialize in writing clean, natural-sounding voiceover, podcast, commercial, and YouTube narration scripts ready for Text-to-Speech synthesis.`;
  }
  if (mode === 'translator') {
    return `${base} ${langNote} Specialize in accurate multilingual translation, clear explanations of meaning, pronunciation tips, and localization.`;
  }
  if (mode === 'lyrics') {
    return `${base} ${langNote} Specialize in crafting rhythmic song cover lyrics, hooks, verses, and vocal arrangement notes.`;
  }
  return `${base} ${langNote} Answer questions clearly and concisely so the user understands quickly by both reading text and listening by voice.`;
}

function stripMarkdownForSpeech(raw: string): string {
  return raw
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/#{1,6}\s+/g, '')
    .replace(/^\s*[-*+]\s+/gm, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanNestedErrorText(raw: string): string {
  let current = raw.trim();
  for (let i = 0; i < 3; i++) {
    if (current.startsWith('{')) {
      try {
        const parsed = JSON.parse(current) as {
          error?: { message?: string } | string;
          message?: string;
        };
        if (typeof parsed.error === 'string') {
          current = parsed.error.trim();
          continue;
        }
        if (parsed.error && typeof parsed.error.message === 'string') {
          current = parsed.error.message.trim();
          continue;
        }
        if (typeof parsed.message === 'string') {
          current = parsed.message.trim();
          continue;
        }
      } catch {
        break;
      }
    }
    break;
  }
  return current;
}

function extractErrorMessage(err: unknown): { status: number; message: string } {
  if (err && typeof err === 'object') {
    const maybeErr = err as { status?: number; message?: string };
    const cleanedMsg = cleanNestedErrorText(
      maybeErr.message ?? 'Failed to generate AI response.'
    );
    const status =
      typeof maybeErr.status === 'number' && maybeErr.status >= 400
        ? maybeErr.status
        : 500;
    if (cleanedMsg.includes('API_KEY_INVALID') || status === 400) {
      return {
        status: 400,
        message:
          'Gemini API request error. Please check your GEMINI_API_KEY in Settings > Secrets.',
      };
    }
    if (cleanedMsg.includes('PERMISSION_DENIED') || status === 403) {
      return {
        status: 403,
        message:
          'Permission denied by Gemini API. Please verify your API key in Settings > Secrets.',
      };
    }
    if (cleanedMsg.includes('RESOURCE_EXHAUSTED') || status === 429) {
      return {
        status: 429,
        message: 'Rate limit reached on Gemini API. Please wait a moment and try again.',
      };
    }
    if (
      status === 503 ||
      status === 504 ||
      cleanedMsg.includes('high demand') ||
      cleanedMsg.includes('UNAVAILABLE') ||
      cleanedMsg.includes('timed out')
    ) {
      return {
        status: 503,
        message: 'AI model is temporarily busy. Please click Retry in a second.',
      };
    }
    return { status, message: cleanedMsg };
  }
  return { status: 500, message: 'Unexpected server error while calling Gemini AI.' };
}

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(Object.assign(new Error(`${label} timed out after ${ms}ms`), { status: 504 }));
    }, ms);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

function normalizeHistory(rawHistory: unknown): Content[] {
  if (!Array.isArray(rawHistory)) return [];
  const filtered = rawHistory
    .filter(
      (item): item is IncomingHistoryMessage =>
        Boolean(item) &&
        (item.role === 'user' || item.role === 'model') &&
        typeof item.text === 'string' &&
        item.text.trim().length > 0
    )
    .slice(-20);

  // Merge consecutive turns of the same role and ensure history ends on a model turn if possible
  const normalized: Content[] = [];
  for (const item of filtered) {
    const text = item.text.trim();
    const last = normalized[normalized.length - 1];
    if (last && last.role === item.role) {
      last.parts = [...(last.parts ?? []), { text }];
    } else {
      normalized.push({ role: item.role, parts: [{ text }] });
    }
  }
  if (normalized.length > 0 && normalized[normalized.length - 1].role === 'user') {
    normalized.pop();
  }
  return normalized;
}

async function createApp() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      configured: Boolean(getApiKey()),
      model: 'gemini-3.1-flash-lite',
      fallbackModel: 'gemini-4-hydrogen',
      ttsModel: 'gemini-3.8-flash-lite-tts',
    });
  });

  app.post('/api/chat', async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as ChatRequestBody;
    const message = typeof body.message === 'string' ? body.message.trim() : '';
    const mode: ChatMode =
      body.mode === 'script-writer' || body.mode === 'translator' || body.mode === 'lyrics'
        ? body.mode
        : 'assistant';
    const preferredLanguage =
      typeof body.preferredLanguage === 'string' ? body.preferredLanguage.trim() : 'Auto';
    const wantStream = body.stream === true;

    if (!message) {
      res.status(400).json({ error: 'Please enter a message before sending.' });
      return;
    }

    const clients = getAiClients();
    if (!clients) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets to enable live AI Chat.',
      });
      return;
    }

    const formattedHistory = normalizeHistory(body.history);
    const systemInstruction = buildSystemInstruction(mode, preferredLanguage);

    const attempts: Array<{ model: string; thinkingLevel: ThinkingLevel; timeoutMs: number }> = [
      { model: 'gemini-3.1-flash-lite', thinkingLevel: ThinkingLevel.MINIMAL, timeoutMs: 10000 },
      { model: 'gemini-4-hydrogen', thinkingLevel: ThinkingLevel.LOW, timeoutMs: 15000 },
    ];

    if (wantStream) {
      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.setHeader('X-Accel-Buffering', 'no');
      res.flushHeaders?.();
      res.write(': stream-open\n\n');

      let lastErr: unknown;
      for (const attempt of attempts) {
        try {
          const chat = clients.ai.chats.create({
            model: attempt.model,
            config: {
              systemInstruction,
              thinkingConfig: { thinkingLevel: attempt.thinkingLevel },
            },
            history: formattedHistory,
          });
          const streamResponse = await withTimeout(
            chat.sendMessageStream({ message }),
            attempt.timeoutMs,
            attempt.model
          );
          let sentAny = false;
          for await (const chunk of streamResponse) {
            const chunkText = chunk.text ?? '';
            if (chunkText) {
              sentAny = true;
              res.write(`data: ${JSON.stringify({ text: chunkText })}\n\n`);
            }
          }
          if (!sentAny) {
            throw new Error('Model returned an empty stream.');
          }
          res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
          res.end();
          return;
        } catch (err) {
          lastErr = err;
          const info = extractErrorMessage(err);
          if (info.status !== 503 && info.status !== 429 && info.status !== 504) {
            break;
          }
        }
      }

      const { message: errMsg } = extractErrorMessage(lastErr);
      res.write(`data: ${JSON.stringify({ error: errMsg })}\n\n`);
      res.end();
      return;
    }

    let lastErr: unknown;
    for (const attempt of attempts) {
      try {
        const contents: Content[] = [
          ...formattedHistory,
          { role: 'user', parts: [{ text: message }] },
        ];
        const response = await withTimeout(
          clients.ai.models.generateContent({
            model: attempt.model,
            contents,
            config: {
              systemInstruction,
              thinkingConfig: { thinkingLevel: attempt.thinkingLevel },
            },
          }),
          attempt.timeoutMs,
          attempt.model
        );

        const replyText = response.text?.trim() ?? '';
        if (!replyText) {
          throw new Error('AI returned an empty response. Please try again.');
        }

        res.json({
          text: replyText,
          model: attempt.model,
        });
        return;
      } catch (err) {
        lastErr = err;
        console.error(`[api/chat] ${attempt.model} failed:`, err);
        const info = extractErrorMessage(err);
        if (info.status !== 503 && info.status !== 429 && info.status !== 504) {
          res.status(info.status).json({ error: info.message });
          return;
        }
      }
    }

    const { status, message: errMsg } = extractErrorMessage(lastErr);
    res.status(status).json({ error: errMsg });
  });

  app.post('/api/tts', async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as TtsRequestBody;
    const rawText = typeof body.text === 'string' ? body.text.trim() : '';
    const language = typeof body.language === 'string' ? body.language.trim() : 'Auto-Detect';
    const voiceName =
      body.voiceName === 'Puck' ||
      body.voiceName === 'Charon' ||
      body.voiceName === 'Kore' ||
      body.voiceName === 'Fenrir' ||
      body.voiceName === 'Zephyr'
        ? body.voiceName
        : 'Kore';

    if (!rawText) {
      res.status(400).json({ error: 'Text is required for speech generation.' });
      return;
    }

    const clients = getAiClients();
    if (!clients) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured on the server.',
      });
      return;
    }

    const customStyle = typeof body.style === 'string' ? body.style.trim() : '';
    const metaEmotion =
      typeof body.metadata?.emotion === 'string'
        ? body.metadata.emotion.trim()
        : typeof body.emotion === 'string'
        ? body.emotion.trim()
        : '';
    const rawIntensity = body.metadata?.emotionIntensity ?? body.emotionIntensity;
    const intensityPct =
      typeof rawIntensity === 'number' && Number.isFinite(rawIntensity)
        ? Math.max(0, Math.min(100, Math.round(rawIntensity)))
        : null;
    const speedMeta =
      typeof body.metadata?.speed === 'number' && Number.isFinite(body.metadata.speed)
        ? body.metadata.speed.toFixed(2)
        : null;
    const pitchMeta =
      typeof body.metadata?.pitch === 'number' && Number.isFinite(body.metadata.pitch)
        ? `${body.metadata.pitch >= 0 ? '+' : ''}${body.metadata.pitch}`
        : null;

    // Keep spoken clip focused and fast for interactive chat playback
    const cleaned = stripMarkdownForSpeech(rawText).slice(0, 2000);
    const prosodyDetail = [
      metaEmotion
        ? `${metaEmotion} emotion${intensityPct !== null ? ` at ${intensityPct}% intensity` : ''}`
        : '',
      speedMeta ? `tempo ${speedMeta}x` : '',
      pitchMeta ? `pitch shift ${pitchMeta} semitones` : '',
    ]
      .filter(Boolean)
      .join(', ');

    const styleInstruction = customStyle
      ? `${customStyle}${prosodyDetail ? ` (${prosodyDetail})` : ''}${
          language && language !== 'Auto' && language !== 'Auto-Detect' ? ` in ${language}` : ''
        }`
      : prosodyDetail
      ? `Speak with ${prosodyDetail}${
          language && language !== 'Auto' && language !== 'Auto-Detect' ? ` in ${language}` : ''
        }`
      : language && language !== 'Auto' && language !== 'Auto-Detect'
      ? `Clear, natural, expressive speaker in ${language}`
      : 'Clear, natural, helpful multilingual speaker';

    try {
      const response = await clients.tts.models.generateContent({
        model: 'gemini-3.8-flash-lite-tts',
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: cleaned,
                speechMetadata: {
                  style: styleInstruction,
                },
              },
            ],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName },
            },
          },
        },
      });

      const base64Audio =
        response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;

      if (!base64Audio) {
        res.status(502).json({ error: 'No audio returned by Gemini TTS.' });
        return;
      }

      res.json({
        audioBase64: base64Audio,
        mimeType: 'audio/wav',
      });
    } catch (err) {
      const { status, message: errMsg } = extractErrorMessage(err);
      res.status(status).json({ error: errMsg });
    }
  });

  app.post('/api/dictionary', async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as DictionaryRequestBody;
    const text = typeof body.text === 'string' ? body.text.trim() : '';
    const sourceLanguage =
      typeof body.sourceLanguage === 'string' && body.sourceLanguage.trim()
        ? body.sourceLanguage.trim()
        : 'Auto-Detect';
    const targetLanguage =
      typeof body.targetLanguage === 'string' && body.targetLanguage.trim()
        ? body.targetLanguage.trim()
        : 'English';

    if (!text) {
      res.status(400).json({ error: 'Please enter a word or phrase to translate and define.' });
      return;
    }

    const clients = getAiClients();
    if (!clients) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured on the server.',
      });
      return;
    }

    const prompt = `Translate and provide a rich dictionary entry for the following input.
Source language: ${sourceLanguage}
Target language: ${targetLanguage}
Input word or phrase: "${text.slice(0, 800)}"

Requirements:
- "translation": Accurate, natural translation strictly written in ${targetLanguage}.
- "phonetic": Clear pronunciation / phonetic guide for the translated output in ${targetLanguage} (using readable Latin transliteration or IPA so anyone can pronounce it).
- "sourcePhonetic": Brief pronunciation guide for the input text.
- "partOfSpeech": Grammatical category (e.g., Noun, Verb, Greeting, Phrase, Adjective).
- "definition": Clear, concise explanation of the meaning in ${targetLanguage} (plus helpful context if needed).
- "exampleSource": A natural example sentence using the input in ${sourceLanguage}.
- "exampleTarget": The natural translation of that example sentence in ${targetLanguage}.
- "synonyms": 3 to 5 related words or synonyms in ${targetLanguage}.
- "usageNotes": One short practical tip on tone, formality, or everyday usage.`;

    const attempts: Array<{ model: string; thinkingLevel: ThinkingLevel; timeoutMs: number }> = [
      { model: 'gemini-4-hydrogen', thinkingLevel: ThinkingLevel.LOW, timeoutMs: 14000 },
      { model: 'gemini-3.1-flash-lite', thinkingLevel: ThinkingLevel.MINIMAL, timeoutMs: 10000 },
    ];

    let lastErr: unknown;
    for (const attempt of attempts) {
      try {
        const response = await withTimeout(
          clients.ai.models.generateContent({
            model: attempt.model,
            contents: prompt,
            config: {
              systemInstruction:
                'You are an authoritative multilingual dictionary and translator supporting Amharic, Afaan Oromo, Tigrinya, Somali, Swahili, English, Arabic, French, Spanish, and all world languages. Always return valid JSON matching the schema.',
              thinkingConfig: { thinkingLevel: attempt.thinkingLevel },
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  translation: { type: Type.STRING },
                  phonetic: { type: Type.STRING },
                  sourcePhonetic: { type: Type.STRING },
                  partOfSpeech: { type: Type.STRING },
                  definition: { type: Type.STRING },
                  exampleSource: { type: Type.STRING },
                  exampleTarget: { type: Type.STRING },
                  synonyms: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                  usageNotes: { type: Type.STRING },
                },
                required: [
                  'translation',
                  'phonetic',
                  'partOfSpeech',
                  'definition',
                  'exampleSource',
                  'exampleTarget',
                  'synonyms',
                ],
              },
            },
          }),
          attempt.timeoutMs,
          attempt.model
        );

        const rawJson = response.text?.trim();
        if (!rawJson) {
          throw new Error('Dictionary model returned an empty response.');
        }

        const parsed = JSON.parse(rawJson) as Record<string, unknown>;
        res.json({
          word: text,
          sourceLang: sourceLanguage,
          targetLang: targetLanguage,
          translation: String(parsed.translation ?? ''),
          phonetic: String(parsed.phonetic ?? ''),
          sourcePhonetic: String(parsed.sourcePhonetic ?? ''),
          partOfSpeech: String(parsed.partOfSpeech ?? 'Word / Phrase'),
          definition: String(parsed.definition ?? ''),
          exampleSource: String(parsed.exampleSource ?? ''),
          exampleTarget: String(parsed.exampleTarget ?? ''),
          synonyms: Array.isArray(parsed.synonyms)
            ? parsed.synonyms.map((s) => String(s)).slice(0, 6)
            : [],
          usageNotes: String(parsed.usageNotes ?? ''),
          model: attempt.model,
        });
        return;
      } catch (err) {
        lastErr = err;
        console.error(`[api/dictionary] ${attempt.model} failed:`, err);
        const info = extractErrorMessage(err);
        if (info.status !== 503 && info.status !== 429 && info.status !== 504) {
          res.status(info.status).json({ error: info.message });
          return;
        }
      }
    }

    const { status, message: errMsg } = extractErrorMessage(lastErr);
    res.status(status).json({ error: errMsg });
  });

  app.post('/api/batch-translate', async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as {
      items?: Array<{ id?: string; text?: string }>;
      sourceLanguage?: string;
      targetLanguage?: string;
    };
    const rawItems = Array.isArray(body.items) ? body.items.slice(0, 30) : [];
    const items = rawItems
      .map((item, idx) => ({
        id: typeof item?.id === 'string' ? item.id : `item-${idx}`,
        text: typeof item?.text === 'string' ? item.text.trim().slice(0, 1500) : '',
      }))
      .filter((item) => item.text.length > 0);

    const sourceLanguage =
      typeof body.sourceLanguage === 'string' && body.sourceLanguage.trim()
        ? body.sourceLanguage.trim()
        : 'Auto-Detect';
    const targetLanguage =
      typeof body.targetLanguage === 'string' && body.targetLanguage.trim()
        ? body.targetLanguage.trim()
        : 'English';

    if (items.length === 0) {
      res.status(400).json({ error: 'Provide at least one non-empty text item to translate.' });
      return;
    }

    const clients = getAiClients();
    if (!clients) {
      res.status(503).json({ error: 'GEMINI_API_KEY is not configured on the server.' });
      return;
    }

    const prompt = `Translate each item accurately from ${sourceLanguage} to ${targetLanguage}. Preserve meaning, punctuation, and tone.
Return a JSON object with a "translations" array matching each input "id" with its "translatedText".

Items:
${JSON.stringify(items)}`;

    const attempts: Array<{ model: string; thinkingLevel: ThinkingLevel; timeoutMs: number }> = [
      { model: 'gemini-4-hydrogen', thinkingLevel: ThinkingLevel.LOW, timeoutMs: 18000 },
      { model: 'gemini-3.1-flash-lite', thinkingLevel: ThinkingLevel.MINIMAL, timeoutMs: 12000 },
    ];

    let lastErr: unknown;
    for (const attempt of attempts) {
      try {
        const response = await withTimeout(
          clients.ai.models.generateContent({
            model: attempt.model,
            contents: prompt,
            config: {
              systemInstruction:
                'You are an accurate multilingual batch translator. Return valid JSON matching the schema.',
              thinkingConfig: { thinkingLevel: attempt.thinkingLevel },
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  translations: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        id: { type: Type.STRING },
                        translatedText: { type: Type.STRING },
                      },
                      required: ['id', 'translatedText'],
                    },
                  },
                },
                required: ['translations'],
              },
            },
          }),
          attempt.timeoutMs,
          attempt.model
        );

        const rawJson = response.text?.trim();
        if (!rawJson) {
          throw new Error('Batch translation returned an empty response.');
        }

        const parsed = JSON.parse(rawJson) as {
          translations?: Array<{ id?: string; translatedText?: string }>;
        };
        const translations = Array.isArray(parsed.translations)
          ? parsed.translations.map((t) => ({
              id: String(t.id ?? ''),
              translatedText: String(t.translatedText ?? ''),
            }))
          : [];

        res.json({ translations, model: attempt.model });
        return;
      } catch (err) {
        lastErr = err;
        console.error(`[api/batch-translate] ${attempt.model} failed:`, err);
        const info = extractErrorMessage(err);
        if (info.status !== 503 && info.status !== 429 && info.status !== 504) {
          res.status(info.status).json({ error: info.message });
          return;
        }
      }
    }

    const { status, message: errMsg } = extractErrorMessage(lastErr);
    res.status(status).json({ error: errMsg });
  });

  app.post('/api/summarize-script', async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as {
      script?: string;
      targetWpm?: number;
      style?: string;
    };
    const rawScript = typeof body.script === 'string' ? body.script.trim() : '';
    const targetWpm =
      typeof body.targetWpm === 'number' && Number.isFinite(body.targetWpm)
        ? Math.max(85, Math.min(240, Math.round(body.targetWpm)))
        : 145;
    const deliveryStyle =
      typeof body.style === 'string' && body.style.trim() ? body.style.trim() : 'Natural';

    if (!rawScript) {
      res.status(400).json({ error: 'Please paste or import a script to summarize.' });
      return;
    }

    const clients = getAiClients();
    if (!clients) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets to use AI Script Summarizer.',
      });
      return;
    }

    const boundedScript = rawScript.slice(0, 24000);
    const words = boundedScript.split(/\s+/).filter(Boolean);
    const totalWords = words.length;
    const estTotalSec = Math.max(4, Math.round((totalWords / targetWpm) * 60));

    const prompt = `Analyze the following voiceover script for pacing, structure, and vocal performance.
Target speaking rate: ${targetWpm} words per minute (${deliveryStyle} style).
Word count: ${totalWords} words (~${estTotalSec}s total read time).

Extract:
1. "overview": A crisp 1-2 sentence pacing & narrative summary for the voice actor.
2. "talkingPoints": 3 to 7 key talking points distilled from the script. Each has:
   - "point": Clear actionable talking point summary.
   - "emphasis": The 1-3 key emphasis words or vocal focus phrase.
   - "recommendedWpm": Suggested WPM for that talking point (between ${Math.max(90, targetWpm - 25)} and ${Math.min(220, targetWpm + 25)}).
3. "sceneMarkers": 2 to 8 chronological scene/section markers breaking up the script for voiceover pacing. Each has:
   - "markerLabel": Short scene title (e.g. "Scene 1: Hook & Opening", "Scene 2: Problem Setup").
   - "startTimestamp": Cumulative timestamp formatted as "M:SS" starting at "0:00".
   - "estimatedSec": Estimated duration in whole seconds for that scene (sum should roughly match ~${estTotalSec}s).
   - "toneCue": Concise vocal delivery cue (e.g. "Warm & upbeat", "Measured, crisp", "Urgent & punchy").
   - "pauseBeforeSec": Suggested breath/beat pause in seconds before this scene (0 to 2.5, e.g. 0.5, 1.0).
   - "excerpt": First 12-20 words of that section from the script verbatim.

Script:
"""
${boundedScript}
"""`;

    const attempts: Array<{ model: string; thinkingLevel: ThinkingLevel; timeoutMs: number }> = [
      { model: 'gemini-4-hydrogen', thinkingLevel: ThinkingLevel.LOW, timeoutMs: 18000 },
      { model: 'gemini-3.1-flash-lite', thinkingLevel: ThinkingLevel.MINIMAL, timeoutMs: 12000 },
    ];

    let lastErr: unknown;
    for (const attempt of attempts) {
      try {
        const response = await withTimeout(
          clients.ai.models.generateContent({
            model: attempt.model,
            contents: prompt,
            config: {
              systemInstruction:
                'You are an expert voiceover director and script pacing editor. Return valid JSON matching the schema.',
              thinkingConfig: { thinkingLevel: attempt.thinkingLevel },
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  overview: { type: Type.STRING },
                  talkingPoints: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        point: { type: Type.STRING },
                        emphasis: { type: Type.STRING },
                        recommendedWpm: { type: Type.INTEGER },
                      },
                      required: ['point', 'emphasis', 'recommendedWpm'],
                    },
                  },
                  sceneMarkers: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        markerLabel: { type: Type.STRING },
                        startTimestamp: { type: Type.STRING },
                        estimatedSec: { type: Type.INTEGER },
                        toneCue: { type: Type.STRING },
                        pauseBeforeSec: { type: Type.NUMBER },
                        excerpt: { type: Type.STRING },
                      },
                      required: [
                        'markerLabel',
                        'startTimestamp',
                        'estimatedSec',
                        'toneCue',
                        'pauseBeforeSec',
                        'excerpt',
                      ],
                    },
                  },
                },
                required: ['overview', 'talkingPoints', 'sceneMarkers'],
              },
            },
          }),
          attempt.timeoutMs,
          attempt.model
        );

        const rawJson = response.text?.trim();
        if (!rawJson) {
          throw new Error('Script summarizer returned an empty response.');
        }

        const parsed = JSON.parse(rawJson) as {
          overview?: string;
          talkingPoints?: Array<{
            point?: string;
            emphasis?: string;
            recommendedWpm?: number;
          }>;
          sceneMarkers?: Array<{
            markerLabel?: string;
            startTimestamp?: string;
            estimatedSec?: number;
            toneCue?: string;
            pauseBeforeSec?: number;
            excerpt?: string;
          }>;
        };

        const talkingPoints = Array.isArray(parsed.talkingPoints)
          ? parsed.talkingPoints.slice(0, 10).map((tp, idx) => ({
              id: `tp-${idx + 1}`,
              point: String(tp.point ?? ''),
              emphasis: String(tp.emphasis ?? ''),
              recommendedWpm: Number.isFinite(tp.recommendedWpm)
                ? Number(tp.recommendedWpm)
                : targetWpm,
            }))
          : [];

        const sceneMarkers = Array.isArray(parsed.sceneMarkers)
          ? parsed.sceneMarkers.slice(0, 12).map((sm, idx) => ({
              id: `scene-${idx + 1}`,
              markerLabel: String(sm.markerLabel ?? `Scene ${idx + 1}`),
              startTimestamp: String(sm.startTimestamp ?? '0:00'),
              estimatedSec: Math.max(1, Math.round(Number(sm.estimatedSec) || 5)),
              toneCue: String(sm.toneCue ?? deliveryStyle),
              pauseBeforeSec: Math.max(0, Math.min(3, Number(sm.pauseBeforeSec) || 0.5)),
              excerpt: String(sm.excerpt ?? ''),
            }))
          : [];

        res.json({
          overview: String(parsed.overview ?? ''),
          totalWords,
          estimatedDurationSec: estTotalSec,
          targetWpm,
          talkingPoints,
          sceneMarkers,
          engineLabel: attempt.model,
        });
        return;
      } catch (err) {
        lastErr = err;
        console.error(`[api/summarize-script] ${attempt.model} failed:`, err);
        const info = extractErrorMessage(err);
        if (info.status !== 503 && info.status !== 429 && info.status !== 504) {
          res.status(info.status).json({ error: info.message });
          return;
        }
      }
    }

    const { status, message: errMsg } = extractErrorMessage(lastErr);
    res.status(status).json({ error: errMsg });
  });

  const httpServer = http.createServer(app);
  const disableHmr = process.env.DISABLE_HMR === 'true';

  if (!isProduction) {
    if (disableHmr) {
      const noOpViteClient = `
const sheetsMap = new Map();
if (typeof document !== 'undefined') {
  document.querySelectorAll('style[data-vite-dev-id]').forEach((el) => {
    sheetsMap.set(el.getAttribute('data-vite-dev-id'), el);
  });
}
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    style.remove();
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url, queryToInject) {
  if (url[0] !== '.' && url[0] !== '/') return url;
  const pathname = url.replace(/[?#].*$/, '');
  const { search, hash } = new URL(url, 'http://vite.dev');
  return pathname + '?' + queryToInject + (search ? '&' + search.slice(1) : '') + (hash || '');
}
export class ErrorOverlay {}
`;
      app.get('/@vite/client', (_req: Request, res: Response) => {
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.send(noOpViteClient);
      });
    }

    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: !disableHmr,
        ws: disableHmr ? false : { server: httpServer },
        watch: disableHmr ? null : {},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Production build not found. Run npm run build first.');
      }
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Voice AI Studio server running on http://0.0.0.0:${PORT}`);
  });
}

createApp().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
