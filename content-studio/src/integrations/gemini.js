import { required } from '../config.js';

const articleSchema = {
  type: 'OBJECT',
  properties: {
    title: { type: 'STRING' },
    intro: { type: 'STRING' },
    sections: {
      type: 'ARRAY',
      minItems: 4,
      maxItems: 7,
      items: {
        type: 'OBJECT',
        properties: {
          heading: { type: 'STRING' },
          body: { type: 'STRING' },
          highlight: { type: 'STRING' },
          cardTitle: { type: 'STRING' },
          cardText: { type: 'STRING' },
          cardKind: { type: 'STRING', enum: ['steps','compare','checklist','insight'] },
          cardItems: { type: 'ARRAY', minItems: 2, maxItems: 3, items: { type: 'STRING' } },
        },
        required: [
          'heading',
          'body',
          'cardTitle',
          'cardText',
          'cardKind',
          'cardItems',
        ],
      },
    },
    tags: {
      type: 'ARRAY',
      minItems: 1,
      maxItems: 10,
      items: { type: 'STRING' },
    },
  },
  required: ['title', 'intro', 'sections', 'tags'],
};

async function call(prompt, model) {

  if (!/^[a-zA-Z0-9._-]+$/.test(model)) {
    throw new Error('Invalid model ID');
  }

  const url =
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

  const r = await fetch(url, {
    method: 'POST',
    headers: {
      'x-goog-api-key': required('GEMINI_API_KEY'),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      contents: [
        {
          parts: [{ text: prompt }],
        },
      ],
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: articleSchema,
        temperature: 0.7,
        maxOutputTokens: 8192,
      },
    }),
    signal: AbortSignal.timeout(120000),
  });

  if (!r.ok) {
    const error = await r.text();
    throw Object.assign(new Error(`Gemini HTTP ${r.status}: ${error.slice(0,500)}`), {status:r.status});
  }

  const d = await r.json();

  const raw = d.candidates?.[0]?.content?.parts
    ?.filter(p => !p.thought)
    .map(p => p.text || '')
    .join('');

  if (!raw) {
    throw new Error('Gemini returned empty content');
  }

  let data;

  try {
    data = JSON.parse(raw);
  } catch {

    throw new Error('Gemini JSON parsing failed');
  }

  console.log('Gemini model:', model);
  console.log('Article title:', data.title);
  console.log('Sections:', data.sections?.length);
  console.log('Tags:', data.tags?.length);

  return {
    data,
    tokens: d.usageMetadata?.totalTokenCount || 0,
  };
}
export async function generate(prompt) {
  const models=[...new Set([required('GEMINI_MODEL'), ...(process.env.GEMINI_FALLBACK_MODELS ?? 'gemini-3.6-flash,gemini-3.8-flash').split(',')].map(x=>x.trim().replace(/^models\//,'')).filter(Boolean))];
  let last;
  for(const model of models) for(let attempt=0;attempt<2;attempt++) {
    try { return await call(prompt,model); } catch(e) {
      last=e;
      if(e.status && ![404,429,500,502,503,504].includes(e.status)) throw e;
      console.warn(`Gemini ${model}: ${e.status || e.name}; retry/fallback`);
      if(e.status===404 || e.status===429) break;
      if(attempt===0) await new Promise(r=>setTimeout(r,2000));
    }
  }
  throw last;
}
