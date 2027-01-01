import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getContrastRatio,
  getRelativeLuminance,
  hexToNoteCardColor,
  isDarkColor,
  isPresetColor,
  isValidHexColor,
  mixHexColor,
  normalizeHexColor,
  noteCardColorToHex,
  resolveNoteCardStyle,
} from './color';

test('normalizeHexColor converts 3-digit and 6-digit hex strings to uppercase #RRGGBB', () => {
  assert.equal(normalizeHexColor('#2563eb'), '#2563EB');
  assert.equal(normalizeHexColor('0f766e'), '#0F766E');
  assert.equal(normalizeHexColor('#abc'), '#AABBCC');
  assert.equal(normalizeHexColor('f0a'), '#FF00AA');
  assert.equal(normalizeHexColor('  #123456  '), '#123456');
});

test('normalizeHexColor rejects invalid strings', () => {
  assert.equal(normalizeHexColor(''), null);
  assert.equal(normalizeHexColor('#12345'), null);
  assert.equal(normalizeHexColor('#gggggg'), null);
  assert.equal(normalizeHexColor('blue'), null);
});

test('isValidHexColor and isPresetColor match case-insensitively', () => {
  assert.equal(isValidHexColor('#2563EB'), true);
  assert.equal(isValidHexColor('#abc'), false);
  assert.equal(isPresetColor('#2563eb', ['#2563EB', '#0F766E']), true);
  assert.equal(isPresetColor('#FF5733', ['#2563EB', '#0F766E']), false);
});

test('luminance, contrast ratio, and isDarkColor classify light and dark backgrounds accurately', () => {
  assert.equal(getRelativeLuminance('#000000'), 0);
  assert.equal(getRelativeLuminance('#FFFFFF'), 1);
  assert.equal(Math.round(getContrastRatio('#000000', '#FFFFFF')), 21);

  assert.equal(isDarkColor('#000000'), true);
  assert.equal(isDarkColor('#0F172A'), true);
  assert.equal(isDarkColor('#1E3A8A'), true);
  assert.equal(isDarkColor('#2563EB'), true);
  assert.equal(isDarkColor('#FFFFFF'), false);
  assert.equal(isDarkColor('#FEF3C7'), false);
  assert.equal(isDarkColor('#FBF7F0'), false);
  assert.equal(isDarkColor('#E0E7FF'), false);
});

test('mixHexColor interpolates colors cleanly', () => {
  assert.equal(mixHexColor('#000000', '#FFFFFF', 0), '#000000');
  assert.equal(mixHexColor('#000000', '#FFFFFF', 1), '#FFFFFF');
  assert.equal(mixHexColor('#000000', '#FFFFFF', 0.5), '#808080');
});

test('resolveNoteCardStyle handles presets, custom dark/light hex colors, and invalid fallback', () => {
  assert.deepEqual(resolveNoteCardStyle('sand'), {
    bg: '#FBF7F0',
    border: '#EAE0CE',
    isDark: false,
    isCustom: false,
  });

  const darkCustom = resolveNoteCardStyle('#1e293b');
  assert.equal(darkCustom.bg, '#1E293B');
  assert.equal(darkCustom.isDark, true);
  assert.equal(darkCustom.isCustom, true);
  assert.notEqual(darkCustom.border, darkCustom.bg);

  const lightCustom = resolveNoteCardStyle('#fef9c3');
  assert.equal(lightCustom.bg, '#FEF9C3');
  assert.equal(lightCustom.isDark, false);
  assert.equal(lightCustom.isCustom, true);
  assert.notEqual(lightCustom.border, lightCustom.bg);

  assert.deepEqual(resolveNoteCardStyle('not-a-color'), {
    bg: '#FFFFFF',
    border: '#E6E6E1',
    isDark: false,
    isCustom: false,
  });
});

test('noteCardColorToHex and hexToNoteCardColor round-trip presets and custom hex', () => {
  assert.equal(noteCardColorToHex('sand'), '#FBF7F0');
  assert.equal(noteCardColorToHex('#1e293b'), '#1E293B');
  assert.equal(noteCardColorToHex('unknown'), '#FFFFFF');

  assert.equal(hexToNoteCardColor('#fbf7f0'), 'sand');
  assert.equal(hexToNoteCardColor('#ffffff'), 'default');
  assert.equal(hexToNoteCardColor('#1e293b'), '#1E293B');
});
