import React, { useEffect, useId, useState } from 'react';
import { Check, Pipette } from 'lucide-react';
import { isDarkColor, isPresetColor, normalizeHexColor } from '../../lib/color';
import { SWATCH_COLORS } from '../../types/database';

export interface ColorSwatchOption {
  value: string;
  swatch?: string;
  border?: string;
  label?: string;
}

interface ColorPickerProps {
  value: string;
  onChange: (hex: string) => void;
  presets?: readonly string[];
  swatchOptions?: readonly ColorSwatchOption[];
  size?: 'sm' | 'md';
  label?: string;
  showActiveCheck?: boolean;
}

export function ColorPicker({
  value,
  onChange,
  presets = SWATCH_COLORS,
  swatchOptions,
  size = 'md',
  label,
  showActiveCheck = false,
}: ColorPickerProps) {
  const inputId = useId();
  const options: readonly ColorSwatchOption[] =
    swatchOptions ?? presets.map((p) => ({ value: p }));
  const presetValues = options.map((o) => o.value);

  const normalizedValue = normalizeHexColor(value) ?? '#2563EB';
  const [hexDraft, setHexDraft] = useState(normalizedValue);
  const customActive = !isPresetColor(normalizedValue, presetValues);
  const customIsDark = isDarkColor(normalizedValue);

  useEffect(() => {
    setHexDraft(normalizedValue);
  }, [normalizedValue]);

  const swatchClass = size === 'sm' ? 'w-7 h-7 rounded-lg' : 'w-9 h-9 rounded-xl';
  const gapClass = size === 'sm' ? 'gap-2' : 'gap-2.5';
  const ringClass = size === 'sm' ? 'ring-2 ring-offset-1 ring-[#18181B]' : 'ring-2 ring-offset-2 ring-[#18181B] scale-105';

  const handleHexChange = (raw: string) => {
    setHexDraft(raw);
    const parsed = normalizeHexColor(raw);
    if (parsed) {
      onChange(parsed);
    }
  };

  const handleHexBlur = () => {
    const parsed = normalizeHexColor(hexDraft);
    if (parsed) {
      setHexDraft(parsed);
      onChange(parsed);
    } else {
      setHexDraft(normalizedValue);
    }
  };

  return (
    <div>
      {label && (
        <span className="block text-sm font-medium text-[#18181B] mb-2">{label}</span>
      )}
      <div className={`flex flex-wrap items-center ${gapClass}`}>
        {options.map((opt) => {
          const active = normalizeHexColor(opt.value) === normalizedValue;
          const displayColor = opt.swatch ?? opt.value;
          const checkIsDark = !isDarkColor(displayColor);
          return (
            <button
              key={opt.value}
              type="button"
              aria-label={opt.label ? `เลือกสี ${opt.label}` : `เลือกสี ${opt.value}`}
              title={opt.label}
              aria-pressed={active}
              onClick={() => onChange(opt.value.toUpperCase())}
              className={`${swatchClass} inline-flex items-center justify-center transition-transform shrink-0 ${
                opt.border ? 'border' : ''
              } ${active ? ringClass : 'opacity-85 hover:opacity-100'}`}
              style={{
                backgroundColor: displayColor,
                borderColor: opt.border,
              }}
            >
              {showActiveCheck && active && (
                <Check
                  className={`${size === 'sm' ? 'w-3.5 h-3.5' : 'w-4 h-4'} ${
                    checkIsDark ? 'text-[#18181B]' : 'text-white'
                  }`}
                  aria-hidden="true"
                />
              )}
            </button>
          );
        })}

        {/* Custom native color picker trigger */}
        <label
          htmlFor={inputId}
          title="เลือกสีเอง"
          className={`${swatchClass} relative inline-flex items-center justify-center border border-[#D4D4CE] bg-white cursor-pointer overflow-hidden shrink-0 transition-transform ${
            customActive ? ringClass : 'hover:border-[#94A3B8]'
          }`}
          style={
            customActive
              ? {
                  backgroundColor: normalizedValue,
                  borderColor: customIsDark ? normalizedValue : '#D4D4CE',
                }
              : undefined
          }
        >
          <input
            id={inputId}
            type="color"
            aria-label="เลือกสีเอง"
            value={normalizedValue}
            onChange={(e) => onChange(e.target.value.toUpperCase())}
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
          />
          <Pipette
            className={`pointer-events-none ${size === 'sm' ? 'w-3.5 h-3.5' : 'w-4 h-4'} ${
              customActive
                ? customIsDark
                  ? 'text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.45)]'
                  : 'text-[#18181B]'
                : 'text-[#64748B]'
            }`}
            aria-hidden="true"
          />
        </label>

        {/* Compact hex display/input */}
        <input
          type="text"
          value={hexDraft}
          onChange={(e) => handleHexChange(e.target.value)}
          onBlur={handleHexBlur}
          maxLength={7}
          spellCheck={false}
          aria-label="รหัสสี Hex"
          placeholder="#2563EB"
          className={`${
            size === 'sm' ? 'h-7 w-[78px] px-2 text-xs rounded-lg' : 'h-9 w-[90px] px-2.5 text-xs rounded-xl'
          } border border-[#E6E6E1] bg-white text-[#18181B] font-mono tabular-nums uppercase focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15 shrink-0`}
        />
      </div>
    </div>
  );
}
