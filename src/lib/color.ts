import { NOTE_CARD_COLORS, type NoteCardColor, type NoteCardColorKey } from '../types/database';

const HEX6_RE = /^#([0-9a-fA-F]{6})$/;
const HEX3_RE = /^#([0-9a-fA-F]{3})$/;

/** Returns true if string is a valid 6-digit hex color like #2563EB. */
export function isValidHexColor(value: string): boolean {
  return HEX6_RE.test(value.trim());
}

/**
 * Normalizes a hex color string (#RGB or #RRGGBB, optional leading #) to uppercase #RRGGBB.
 * Returns null if the string cannot be interpreted as a valid hex color.
 */
export function normalizeHexColor(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const withHash = trimmed.startsWith('#') ? trimmed : `#${trimmed}`;

  if (HEX6_RE.test(withHash)) {
    return withHash.toUpperCase();
  }

  const shortMatch = HEX3_RE.exec(withHash);
  if (shortMatch) {
    const [r, g, b] = shortMatch[1].split('');
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }

  return null;
}

/** Returns true when the given color matches one of the presets (case-insensitive). */
export function isPresetColor(value: string, presets: readonly string[]): boolean {
  const normalized = normalizeHexColor(value);
  if (!normalized) return false;
  return presets.some((p) => normalizeHexColor(p) === normalized);
}

function hexToRgb(hex: string): [number, number, number] | null {
  const normalized = normalizeHexColor(hex);
  if (!normalized) return null;
  const r = parseInt(normalized.slice(1, 3), 16);
  const g = parseInt(normalized.slice(3, 5), 16);
  const b = parseInt(normalized.slice(5, 7), 16);
  return [r, g, b];
}

function channelToLinear(channel: number): number {
  const s = channel / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

/** Computes WCAG 2.1 relative luminance (0 = black, 1 = white) for a hex color. */
export function getRelativeLuminance(hex: string): number {
  const rgb = hexToRgb(hex);
  if (!rgb) return 1;
  const [r, g, b] = rgb;
  return 0.2126 * channelToLinear(r) + 0.7152 * channelToLinear(g) + 0.0722 * channelToLinear(b);
}

/** Computes WCAG 2.1 contrast ratio between two hex colors (1 to 21). */
export function getContrastRatio(hexA: string, hexB: string): number {
  const l1 = getRelativeLuminance(hexA);
  const l2 = getRelativeLuminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

/** Returns true when white text achieves better contrast than dark (#18181B) text on this background. */
export function isDarkColor(hex: string): boolean {
  const normalized = normalizeHexColor(hex);
  if (!normalized) return false;
  return getContrastRatio(normalized, '#FFFFFF') > getContrastRatio(normalized, '#18181B');
}

/** Blends baseHex toward targetHex by ratio (0..1). */
export function mixHexColor(baseHex: string, targetHex: string, ratio: number): string {
  const base = hexToRgb(baseHex);
  const target = hexToRgb(targetHex);
  if (!base || !target) return baseHex;
  const clamped = Math.max(0, Math.min(1, ratio));
  const mixed = [0, 1, 2].map((i) => Math.round(base[i] + (target[i] - base[i]) * clamped));
  return `#${mixed.map((c) => c.toString(16).padStart(2, '0')).join('')}`.toUpperCase();
}

export interface ResolvedNoteCardStyle {
  bg: string;
  border: string;
  isDark: boolean;
  isCustom: boolean;
}

/** Maps a preset NoteCardColorKey or custom hex color to card background, border, and contrast flag. */
export function resolveNoteCardStyle(cardColor: string | null | undefined): ResolvedNoteCardStyle {
  if (cardColor && cardColor in NOTE_CARD_COLORS) {
    const meta = NOTE_CARD_COLORS[cardColor as NoteCardColorKey];
    return {
      bg: meta.bg,
      border: meta.border,
      isDark: false,
      isCustom: false,
    };
  }

  const normalized = cardColor ? normalizeHexColor(cardColor) : null;
  if (normalized) {
    const dark = isDarkColor(normalized);
    return {
      bg: normalized,
      border: dark ? mixHexColor(normalized, '#FFFFFF', 0.18) : mixHexColor(normalized, '#18181B', 0.1),
      isDark: dark,
      isCustom: true,
    };
  }

  return {
    bg: NOTE_CARD_COLORS.default.bg,
    border: NOTE_CARD_COLORS.default.border,
    isDark: false,
    isCustom: false,
  };
}

/** Converts a stored NoteCardColor (preset key or hex) to its uppercase #RRGGBB hex representation. */
export function noteCardColorToHex(cardColor: string | null | undefined): string {
  if (cardColor && cardColor in NOTE_CARD_COLORS) {
    return NOTE_CARD_COLORS[cardColor as NoteCardColorKey].bg;
  }
  return (cardColor && normalizeHexColor(cardColor)) || NOTE_CARD_COLORS.default.bg;
}

/** Maps a hex color back to its preset NoteCardColorKey if it matches one, else returns uppercase #RRGGBB. */
export function hexToNoteCardColor(hex: string): NoteCardColor {
  const normalized = normalizeHexColor(hex);
  if (!normalized) return 'default';
  const entry = (Object.entries(NOTE_CARD_COLORS) as [NoteCardColorKey, { bg: string }][]).find(
    ([, meta]) => normalizeHexColor(meta.bg) === normalized,
  );
  return entry ? entry[0] : normalized;
}
