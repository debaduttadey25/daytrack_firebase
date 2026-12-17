import { getAI, getGenerativeModel, GoogleAIBackend, ThinkingLevel } from 'firebase/ai';
import { firebaseApp } from '../firebase';
import { formatBlockLength, formatTime12 } from './dateUtils';
import { getBlockEndTime } from './metrics';

// Firebase AI Logic model. Keep the explicit stable model name here (see
// https://firebase.google.com/docs/ai-logic/models) and override with
// VITE_GEMINI_MODEL when you want to test a different model.
const MODEL_NAME = import.meta.env.VITE_GEMINI_MODEL || 'gemini-4-hydrogen';

// Gemini 4 models default to HIGH thinking, which can take many seconds before
// the first token arrives. LOW keeps short timetable answers fast and snappy.
const THINKING_LEVELS = {
  MINIMAL: ThinkingLevel.MINIMAL,
  LOW: ThinkingLevel.LOW,
  MEDIUM: ThinkingLevel.MEDIUM,
  HIGH: ThinkingLevel.HIGH,
};
const configuredThinking = String(import.meta.env.VITE_GEMINI_THINKING_LEVEL || 'LOW').toUpperCase();
const THINKING_LEVEL = THINKING_LEVELS[configuredThinking] || ThinkingLevel.LOW;

// Fail gracefully instead of hanging up to the SDK default of 3 minutes.
export const AI_REQUEST_TIMEOUT_MS = 60_000;

let cachedModel = null;

export function getDayTrackAiModel() {
  if (!cachedModel) {
    const ai = getAI(firebaseApp, { backend: new GoogleAIBackend() });
    cachedModel = getGenerativeModel(ai, {
      model: MODEL_NAME,
      generationConfig: {
        thinkingConfig: { thinkingLevel: THINKING_LEVEL },
      },
    });
  }
  return cachedModel;
}

export function startBlockChat() {
  return getDayTrackAiModel().startChat({ history: [] });
}

export function buildBlockPrompt(block) {
  const notes = String(block?.notes || '').trim();
  const endTime = getBlockEndTime(block);

  return [
    'You are DayTrack AI, a friendly and practical productivity coach inside a daily timetable app.',
    'The user wants to understand one scheduled activity and the notes attached to it.',
    '',
    `Activity: ${block?.title || 'Untitled activity'}`,
    `Category: ${block?.category || 'Uncategorized'}`,
    `Scheduled time: ${formatTime12(block?.startTime)} – ${formatTime12(endTime)} (${formatBlockLength(block?.durationMin)})`,
    `Notes: ${notes || '(no notes were added)'}`,
    '',
    'Answer these questions clearly:',
    '1. What is this activity about?',
    '2. What is inside the notes? Summarize the key details, tasks, links, or context.',
    '',
    'Then add 2–3 short, practical suggestions to help the user prepare for or execute this activity well.',
    'Use short paragraphs or bullet points. Do not invent details that are not present in the activity or notes.',
  ].join('\n');
}

export function describeAiError(error) {
  const code = String(error?.code || '').toLowerCase();
  const message = String(error?.message || '');

  if (code.includes('permission-denied') || code.includes('unauthorized') || message.includes('403')) {
    return 'Firebase AI Logic is not enabled for this project yet. Run "npx -y firebase-tools@latest init ailogic" and enable App Check in the Firebase Console.';
  }

  if (code.includes('app-check') || message.toLowerCase().includes('app check')) {
    return 'Firebase App Check is required for AI Logic. Register your app with reCAPTCHA Enterprise and set VITE_FIREBASE_APP_CHECK_SITE_KEY.';
  }

  if (code.includes('quota') || message.includes('429')) {
    return 'The AI service is temporarily rate-limited. Please try again in a moment.';
  }

  if (code.includes('abort') || code.includes('timeout') || code.includes('deadline') || message.includes('408')) {
    return 'The AI took too long to answer. Please try again.';
  }

  if (code.includes('unavailable') || code.includes('network') || code.includes('failed-fetch')) {
    return 'Could not reach Firebase AI Logic. Check your internet connection and try again.';
  }

  return message || 'The AI could not answer right now. Please try again.';
}
