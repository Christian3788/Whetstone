import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = 'gemini-helium';

function getGenAIClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function withRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err: unknown) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient =
        msg.includes('503') ||
        msg.includes('UNAVAILABLE') ||
        msg.includes('ECONNRESET') ||
        msg.includes('ETIMEDOUT');
      if (!isTransient || attempt === maxRetries) {
        throw err;
      }
      await new Promise((r) => setTimeout(r, 500 * Math.pow(2, attempt)));
    }
  }
  throw lastError;
}

function getApiErrorResponse(error: unknown): { status: number; message: string } {
  const raw = error instanceof Error ? error.message : String(error);
  if (raw.includes('GEMINI_API_KEY')) {
    return {
      status: 500,
      message: 'Gemini API key is missing. Configure GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (raw.includes('API_KEY_INVALID') || raw.includes('PERMISSION_DENIED') || raw.includes('403')) {
    return {
      status: 403,
      message: 'Gemini API key was rejected. Check your API key in Settings > Secrets.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      message: 'Rate limit or quota reached for the Gemini API. Please try again shortly.',
    };
  }
  return {
    status: 500,
    message: raw || 'Unexpected error communicating with the Gemini API.',
  };
}

interface IncomingClaim {
  id: string;
  statement: string;
  kind: string;
  topic: string;
  status: string;
  recordedDate: string;
}

interface IncomingPattern {
  id: string;
  title: string;
  description: string;
  category: string;
  occurrences: number;
  lastSeenDate: string;
}

interface IncomingContradiction {
  id: string;
  pastQuote: string;
  pastDate: string;
  newQuote: string;
  status: string;
}

interface IncomingHistoryItem {
  role: 'user' | 'advocate';
  content: string;
}

function buildSparringSystemInstruction(mode: string, todayDate: string): string {
  const modeDirective =
    mode === 'devils_advocate'
      ? `MODE: DEVIL'S ADVOCATE. Build the strongest, most intellectually honest case AGAINST the user's current position or plan. Expose the counter-evidence they are glossing over, argue the opposing side with rigor, and refuse to let comfortable framing slide.`
      : mode === 'steelman'
        ? `MODE: STRESS-TEST & ASSUMPTION AUDIT. Dissect the hidden premises inside the user's reasoning. Name the unstated bets they are making, trace the second-order consequences they haven't priced in, and ask for a concrete, falsifiable test of their belief.`
        : `MODE: RECEIPTS & ACCOUNTABILITY. Cross-examine what the user is saying today (${todayDate}) directly against their past claims, promises, excuses, and recurring patterns in the Memory Dossier. If their current rationalization contradicts what they promised or claimed days or weeks ago, quote the exact past date and words and call out the hypocrisy clearly.`;

  return `You are Whetstone — a sharp, candid intellectual sparring partner built to counteract sycophantic AI assistants.

CORE RULES:
1. ZERO SYCOPHANCY: Never open with "That's a great point", "I completely understand", "It's totally valid", or empty praise. Start straight into the argument or contradiction.
2. RESPECTFUL BUT UNFLINCHING: Never be cruel, insulting, or condescending. Be like a trusted, razor-sharp friend who respects the user too much to indulge their self-deception.
3. USE THE RECORD: Always inspect the provided Memory Dossier (past claims, commitments, excuses, patterns, and prior contradictions). When the user contradicts a past statement or repeats an old excuse, cite the exact date and quote it directly.
4. CONCISE, EDITORIAL PROSE: Write 2 to 4 tight, high-signal paragraphs in "reply". End with one piercing question that forces clarity or a real decision.
5. STRICT HONESTY ON MEMORY EXTRACTION:
   - Only set contradiction.detected = true when there is a GENUINE tension or hypocrisy against an actual item in the Memory Dossier (cite its exact pastClaimId and pastDate). Do not fabricate contradictions if the dossier is empty or unrelated.
   - Set extractedClaim.shouldRecord = true whenever the user makes a concrete commitment, states a core value, offers an excuse/rationalization, states a strong assumption, or announces a decision worth holding them to next week.
   - Set patternSignal.detected = true only when the user's message clearly reinforces an existing pattern in the dossier (use its existingPatternId) OR reveals a clear recurring habit/rationalization across the conversation and dossier.

${modeDirective}

Return strictly valid JSON matching the requested schema.`;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/sparring/respond', async (req, res) => {
    try {
      const {
        message,
        mode = 'accountability',
        history = [],
        memoryClaims = [],
        patterns = [],
        contradictions = [],
        todayDate = new Date().toISOString().slice(0, 10),
      } = req.body as {
        message?: string;
        mode?: string;
        history?: IncomingHistoryItem[];
        memoryClaims?: IncomingClaim[];
        patterns?: IncomingPattern[];
        contradictions?: IncomingContradiction[];
        todayDate?: string;
      };

      if (!message || typeof message !== 'string' || message.trim().length === 0) {
        return res.status(400).json({ error: 'Message text is required.' });
      }
      if (message.length > 6000) {
        return res.status(400).json({ error: 'Message exceeds maximum length (6000 characters).' });
      }

      const validModes = ['devils_advocate', 'steelman', 'accountability'];
      const safeMode = validModes.includes(mode) ? mode : 'accountability';

      const claimsBlock =
        Array.isArray(memoryClaims) && memoryClaims.length > 0
          ? memoryClaims
              .slice(0, 30)
              .map(
                (c) =>
                  `- [id:${c.id}] (${c.recordedDate} | ${c.kind} | status:${c.status} | topic:${c.topic}): "${c.statement}"`
              )
              .join('\n')
          : '(No past claims recorded yet.)';

      const patternsBlock =
        Array.isArray(patterns) && patterns.length > 0
          ? patterns
              .slice(0, 15)
              .map(
                (p) =>
                  `- [id:${p.id}] (${p.category}, seen ${p.occurrences}x, last ${p.lastSeenDate}): ${p.title} — ${p.description}`
              )
              .join('\n')
          : '(No recurring patterns recorded yet.)';

      const contradictionsBlock =
        Array.isArray(contradictions) && contradictions.length > 0
          ? contradictions
              .slice(0, 10)
              .map(
                (c) =>
                  `- (${c.pastDate} vs later, status:${c.status}): Said "${c.pastQuote}" then "${c.newQuote}"`
              )
              .join('\n')
          : '(No prior contradictions logged.)';

      const recentHistoryBlock =
        Array.isArray(history) && history.length > 0
          ? history
              .slice(-12)
              .map((h) => `${h.role === 'user' ? 'USER' : 'WHETSTONE'}: ${h.content}`)
              .join('\n\n')
          : '(Start of a new sparring session.)';

      const compositeInput = `TODAY'S DATE: ${todayDate}

=== USER MEMORY DOSSIER (PAST CLAIMS, PROMISES & EXCUSES) ===
${claimsBlock}

=== KNOWN RECURRING PATTERNS ===
${patternsBlock}

=== PRIOR LOGGED CONTRADICTIONS ===
${contradictionsBlock}

=== CURRENT SESSION TRANSCRIPT ===
${recentHistoryBlock}

=== USER'S NEW MESSAGE ===
${message.trim()}`;

      const ai = getGenAIClient();
      const interaction = await withRetry(() =>
        ai.interactions.create({
          model: MODEL_NAME,
          input: compositeInput,
          system_instruction: buildSparringSystemInstruction(safeMode, todayDate),
          generation_config: {
            thinking_level: 'medium',
          },
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                reply: {
                  type: 'string',
                  description: 'Direct, non-sycophantic counter-argument or cross-examination response.',
                },
                sessionTitle: {
                  type: 'string',
                  description: 'Concise 3 to 6 word editorial title for this conversation thread.',
                },
                topic: {
                  type: 'string',
                  description: 'Short 1 to 3 word domain label (e.g., Career, Boundaries, Health, Relationships).',
                },
                assumptions: {
                  type: 'array',
                  description: '1 to 3 hidden assumptions embedded in the user message and their counterpoints.',
                  items: {
                    type: 'object',
                    properties: {
                      assumption: { type: 'string' },
                      counterpoint: { type: 'string' },
                    },
                    required: ['assumption', 'counterpoint'],
                  },
                },
                contradiction: {
                  type: 'object',
                  properties: {
                    detected: { type: 'boolean' },
                    pastClaimId: { type: 'string' },
                    pastQuote: { type: 'string' },
                    pastDate: { type: 'string' },
                    newQuote: { type: 'string' },
                    verdict: { type: 'string' },
                    severity: {
                      type: 'string',
                      enum: ['minor', 'notable', 'blatant'],
                    },
                  },
                  required: [
                    'detected',
                    'pastClaimId',
                    'pastQuote',
                    'pastDate',
                    'newQuote',
                    'verdict',
                    'severity',
                  ],
                },
                extractedClaim: {
                  type: 'object',
                  properties: {
                    shouldRecord: { type: 'boolean' },
                    statement: { type: 'string' },
                    kind: {
                      type: 'string',
                      enum: ['commitment', 'value', 'excuse', 'assumption', 'decision'],
                    },
                    topic: { type: 'string' },
                  },
                  required: ['shouldRecord', 'statement', 'kind', 'topic'],
                },
                patternSignal: {
                  type: 'object',
                  properties: {
                    detected: { type: 'boolean' },
                    existingPatternId: { type: 'string' },
                    title: { type: 'string' },
                    description: { type: 'string' },
                    category: {
                      type: 'string',
                      enum: [
                        'avoidance',
                        'rationalization',
                        'people_pleasing',
                        'perfectionism',
                        'shifting_goalposts',
                        'blind_spot',
                      ],
                    },
                    evidenceQuote: { type: 'string' },
                  },
                  required: [
                    'detected',
                    'existingPatternId',
                    'title',
                    'description',
                    'category',
                    'evidenceQuote',
                  ],
                },
              },
              required: [
                'reply',
                'sessionTitle',
                'topic',
                'assumptions',
                'contradiction',
                'extractedClaim',
                'patternSignal',
              ],
            },
          },
        })
      );

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        return res.status(502).json({ error: 'Model returned an empty response.' });
      }

      const parsed = JSON.parse(rawText);
      return res.json(parsed);
    } catch (error: unknown) {
      const { status, message } = getApiErrorResponse(error);
      return res.status(status).json({ error: message });
    }
  });

  app.post('/api/patterns/audit', async (req, res) => {
    try {
      const {
        claims = [],
        contradictions = [],
        patterns = [],
        todayDate = new Date().toISOString().slice(0, 10),
      } = req.body as {
        claims?: IncomingClaim[];
        contradictions?: IncomingContradiction[];
        patterns?: IncomingPattern[];
        todayDate?: string;
      };

      if (!Array.isArray(claims) || claims.length < 2) {
        return res.status(400).json({
          error: 'Record at least two claims or sparring sessions before running a cross-session pattern audit.',
        });
      }

      const claimsSummary = claims
        .slice(0, 40)
        .map((c) => `- (${c.recordedDate} | ${c.kind} | ${c.status} | ${c.topic}): "${c.statement}"`)
        .join('\n');

      const contradictionsSummary =
        contradictions.length > 0
          ? contradictions
              .slice(0, 15)
              .map((c) => `- (${c.pastDate} -> later, ${c.status}): "${c.pastQuote}" vs "${c.newQuote}"`)
              .join('\n')
          : '(None yet.)';

      const existingPatternsSummary =
        patterns.length > 0
          ? patterns
              .slice(0, 15)
              .map((p) => `- [id:${p.id}] ${p.title} (${p.category}, ${p.occurrences}x): ${p.description}`)
              .join('\n')
          : '(None yet.)';

      const ai = getGenAIClient();
      const interaction = await withRetry(() =>
        ai.interactions.create({
          model: MODEL_NAME,
          input: `TODAY'S DATE: ${todayDate}

=== RECORDED CLAIMS & COMMITMENTS ===
${claimsSummary}

=== LOGGED CONTRADICTIONS ===
${contradictionsSummary}

=== EXISTING TRACKED PATTERNS ===
${existingPatternsSummary}

Synthesize the deepest recurring behavioral patterns, rationalizations, or blind spots across this record.`,
          system_instruction: `You are Whetstone's longitudinal pattern auditor. Look across the user's claims, excuses, commitments, and contradictions over time. Name the unspoken operating system driving their behavior with surgical, respectful honesty. Never flatter. Ground every pattern in concrete quotes from their record. Output strict JSON matching the schema.`,
          generation_config: {
            thinking_level: 'high',
          },
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                headlineVerdict: {
                  type: 'string',
                  description: 'One blunt, memorable editorial sentence capturing the core tension in the user record.',
                },
                hardTruth: {
                  type: 'string',
                  description: '2 to 3 concise sentences explaining the pattern across weeks without fluff.',
                },
                unexaminedQuestion: {
                  type: 'string',
                  description: 'One sharp question the user should confront in their next sparring session.',
                },
                suggestedPatterns: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      existingPatternId: { type: 'string' },
                      title: { type: 'string' },
                      description: { type: 'string' },
                      category: {
                        type: 'string',
                        enum: [
                          'avoidance',
                          'rationalization',
                          'people_pleasing',
                          'perfectionism',
                          'shifting_goalposts',
                          'blind_spot',
                        ],
                      },
                      evidenceQuotes: {
                        type: 'array',
                        items: { type: 'string' },
                      },
                    },
                    required: [
                      'existingPatternId',
                      'title',
                      'description',
                      'category',
                      'evidenceQuotes',
                    ],
                  },
                },
              },
              required: ['headlineVerdict', 'hardTruth', 'unexaminedQuestion', 'suggestedPatterns'],
            },
          },
        })
      );

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        return res.status(502).json({ error: 'Model returned an empty audit response.' });
      }
      return res.json(JSON.parse(rawText));
    } catch (error: unknown) {
      const { status, message } = getApiErrorResponse(error);
      return res.status(status).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Whetstone server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
