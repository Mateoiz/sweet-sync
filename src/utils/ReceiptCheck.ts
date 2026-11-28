import { requireOptionalNativeModule } from 'expo-modules-core';
import type { PaymentMethod } from '../types';

export type ReceiptCheckResult =
  | { status: 'matched'; message: string }
  | { status: 'mismatch'; message: string }
  | { status: 'unavailable'; message: string };

const RECIPIENT_HINTS: Record<Exclude<PaymentMethod, 'counter'>, string[]> = {
  gcash: ['2939', '0939', 'ordas', 'trisha'],
  bank: ['5854', '9199', 'alcoba', 'ria', 'bpi'],
};

/** Checks if the expected peso amount appears anywhere in the OCR text. */
function hasAmount(text: string, total: number): boolean {
  const fixed = total.toFixed(2); // e.g. "245.00"
  const withCommas = total.toLocaleString('en-PH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }); // e.g. "1,245.00"
  const whole = Number.isInteger(total) ? String(total) : null;

  // Normalize spaces around decimals/commas that OCR sometimes introduces
  const normalized = text.replace(/\s+/g, ' ');
  const compact = text.replace(/\s+/g, '');

  if (compact.includes(fixed) || compact.includes(withCommas)) return true;

  // Match whole peso amount (e.g. "PHP 245" or "₱245") if no decimals were printed
  if (whole) {
    const wholeRegex = new RegExp(`(?:₱|php|p)?\\s*${whole}(?:\\.00)?\\b`, 'i');
    if (wholeRegex.test(normalized)) return true;
  }

  return false;
}

function hasRecipient(text: string, method: Exclude<PaymentMethod, 'counter'>): boolean {
  const lower = text.toLowerCase();
  return RECIPIENT_HINTS[method].some((hint) => lower.includes(hint));
}

export async function verifyReceiptImage(
  uri: string,
  expectedTotal: number,
  method: Exclude<PaymentMethod, 'counter'>,
): Promise<ReceiptCheckResult> {
if (!requireOptionalNativeModule('ExpoTextExtractor')) {
    return { status: 'unavailable', message: 'Barista will manually verify your screenshot.' };
  }

  try {
    const TextExtractor = await import('expo-text-extractor');
    if (!TextExtractor?.extractTextFromImage) {
      return { status: 'unavailable', message: 'Auto-check unavailable in this build.' };
    }
    const lines = await TextExtractor.extractTextFromImage(uri);
    const fullText = lines.join(' ');

    if (!fullText.trim()) {
      return {
        status: 'mismatch',
        message: "Couldn't read any text from this image. Make sure it's a clear screenshot.",
      };
    }

    const amountOk = hasAmount(fullText, expectedTotal);
    const recipientOk = hasRecipient(fullText, method);

    if (amountOk && recipientOk) {
      return {
        status: 'matched',
        message: `Receipt looks good — ₱ ${expectedTotal.toFixed(2)} detected.`,
      };
    }

    if (!amountOk) {
      return {
        status: 'mismatch',
        message: `Couldn't find ₱ ${expectedTotal.toFixed(2)} on this screenshot. Double-check before ordering.`,
      };
    }

    return {
      status: 'mismatch',
      message: `Amount found, but couldn't confirm the recipient account. Double-check before ordering.`,
    };
  } catch {
    return {
      status: 'unavailable',
      message: 'Barista will manually verify your screenshot.',
    };
  }
}