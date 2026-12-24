export const SUBJECT_PALETTE = [
  '#0ea5e9', // sky
  '#6366f1', // indigo
  '#f59e0b', // amber
  '#f43f5e', // rose
  '#10b981', // emerald
  '#8b5cf6', // violet
] as const;

const LEGACY_TEAL_VALUES = new Set([
  '#0d9488',
  '#14b8a6',
  '#0f766e',
  '#00897b',
  'teal',
]);

export interface SubjectColorInput {
  id?: string | number | null;
  name?: string | null;
  title?: string | null;
  color?: string | null;
  colorHex?: string | null;
  color_hex?: string | null;
}

/**
 * Single source of truth for subject accent colors across DocuNest.
 * Replaces missing or legacy teal colors with a deterministic palette color
 * hashed from the subject's id/title so every module shows the exact same color.
 */
export function getSubjectColor(subject?: SubjectColorInput | null): string {
  const raw = (
    subject?.color ??
    subject?.colorHex ??
    subject?.color_hex ??
    ''
  )
    .trim()
    .toLowerCase();

  if (raw && !LEGACY_TEAL_VALUES.has(raw)) {
    return (
      subject?.color ??
      subject?.colorHex ??
      subject?.color_hex ??
      SUBJECT_PALETTE[0]
    ).trim();
  }

  const seed = String(subject?.id ?? subject?.name ?? subject?.title ?? '');
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return SUBJECT_PALETTE[hash % SUBJECT_PALETTE.length];
}
