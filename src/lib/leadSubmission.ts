const FALLBACK_SCRIPT_URL =
  'https://script.google.com/macros/s/AKfycbyK6A37fdqOSsnQ7k-Pb1Qfy3rSHAsFPufdxz7U_wlYNL9LhRx4YuRH_Yd22Cc5jLhuZw/exec';
const DEDUPE_WINDOW_MS = 3000;

export interface LeadSubmissionInput {
  name: string;
  phone: string;
  cta: string;
  timestamp?: string | Date;
  city?: string;
  flatType?: string;
  flattype?: string;
  budget?: string;
}

interface RecentSubmission {
  startedAt: number;
  settled: boolean;
  request: Promise<void>;
}

const recentSubmissions = new Map<string, RecentSubmission>();

function normalizeLead(input: LeadSubmissionInput) {
  const flatType = (input.flatType ?? input.flattype ?? '').trim();
  return {
    name: input.name.trim(),
    phone: input.phone.replace(/\D/g, '').slice(-10) || input.phone.trim(),
    timestamp: input.timestamp
      ? new Date(input.timestamp).toISOString()
      : new Date().toISOString(),
    cta: input.cta || 'unknown',
    city: (input.city ?? '').trim(),
    flattype: flatType,
    flatType,
    budget: (input.budget ?? '').trim(),
  };
}

export function submitLead(input: LeadSubmissionInput): Promise<void> {
  const payload = normalizeLead(input);
  const dedupeKey = JSON.stringify({
    name: payload.name,
    phone: payload.phone,
    cta: payload.cta,
    city: payload.city,
    flattype: payload.flattype,
    budget: payload.budget,
  });
  const now = Date.now();

  for (const [key, submission] of recentSubmissions) {
    if (now - submission.startedAt >= DEDUPE_WINDOW_MS && submission.settled) {
      recentSubmissions.delete(key);
    }
  }

  const recent = recentSubmissions.get(dedupeKey);
  if (recent && (!recent.settled || now - recent.startedAt < DEDUPE_WINDOW_MS)) {
    return recent.request;
  }

  const scriptUrl = import.meta.env.VITE_GOOGLE_SCRIPT_URL || FALLBACK_SCRIPT_URL;
  const submission: RecentSubmission = {
    startedAt: now,
    settled: false,
    request: Promise.resolve(),
  };

  submission.request = Promise.resolve()
    .then(() => fetch(scriptUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload),
      keepalive: true,
    }))
    .then((response) => {
      if (!response.ok) throw new Error(`Lead submission failed with status ${response.status}`);
    })
    .catch((error: unknown) => {
      console.error('Lead submission failed', error);
    })
    .finally(() => {
      submission.settled = true;
    });

  recentSubmissions.set(dedupeKey, submission);
  return submission.request;
}