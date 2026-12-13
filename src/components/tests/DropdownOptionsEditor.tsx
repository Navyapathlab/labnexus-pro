/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Plus, X, Sparkles, Tag, AlertCircle, Trash2 } from 'lucide-react';
import { CLINICAL_DROPDOWN_PRESETS, cleanDropdownOptions } from '../../utils/dropdownPresets';

interface DropdownOptionsEditorProps {
  options: string[];
  onChange: (options: string[]) => void;
  label?: string;
  helperText?: string;
  compact?: boolean;
}

export const DropdownOptionsEditor: React.FC<DropdownOptionsEditorProps> = ({
  options,
  onChange,
  label = 'Dropdown Options / Choices',
  helperText = 'These choices will appear in the result entry dropdown when entering reports.',
  compact = false,
}) => {
  const [inputValue, setInputValue] = useState('');
  const [showPresets, setShowPresets] = useState(false);

  const handleAdd = () => {
    if (!inputValue.trim()) return;
    // Support adding comma-separated or newline-separated values
    const parts = inputValue.split(/[,;\n]/).map((s) => s.trim()).filter(Boolean);
    if (parts.length === 0) return;

    const merged = cleanDropdownOptions([...options, ...parts]);
    onChange(merged);
    setInputValue('');
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleAdd();
    }
  };

  const handleRemoveOption = (indexToRemove: number) => {
    const next = options.filter((_, idx) => idx !== indexToRemove);
    onChange(next);
  };

  const handleClearAll = () => {
    onChange([]);
  };

  const handleApplyPreset = (presetOptions: string[]) => {
    onChange(cleanDropdownOptions(presetOptions));
  };

  return (
    <div className={`rounded-lg border border-teal-200 bg-teal-50/50 p-2.5 sm:p-3 ${compact ? 'text-xs' : 'text-sm'}`}>
      {/* Header */}
      <div className="flex items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-1.5">
          <Tag className="w-3.5 h-3.5 text-teal-700" />
          <span className="font-bold text-teal-950 text-xs">{label}</span>
          <span className="bg-teal-200/70 text-teal-900 text-[10px] font-bold px-1.5 py-0.5 rounded-full">
            {options.length} {options.length === 1 ? 'option' : 'options'}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowPresets(!showPresets)}
            className="flex items-center gap-1 text-[11px] font-semibold text-teal-800 hover:text-teal-950 bg-teal-100/80 hover:bg-teal-200/70 px-2 py-0.5 rounded transition-colors"
          >
            <Sparkles className="w-3 h-3 text-amber-600" />
            <span>{showPresets ? 'Hide Presets' : 'Quick Presets'}</span>
          </button>
          {options.length > 0 && (
            <button
              type="button"
              onClick={handleClearAll}
              className="text-[10px] text-rose-700 hover:text-rose-900 hover:bg-rose-100/60 p-1 rounded transition-colors"
              title="Clear all options"
            >
              <Trash2 className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>

      {helperText && (
        <p className="text-[11px] text-teal-800/80 mb-2">{helperText}</p>
      )}

      {/* Quick Presets Panel */}
      {showPresets && (
        <div className="mb-2.5 p-2 bg-white/90 rounded border border-teal-200 shadow-2xs animate-in fade-in duration-100">
          <div className="text-[10px] font-bold text-slate-600 uppercase tracking-wider mb-1.5">
            Click a preset to populate options:
          </div>
          <div className="flex flex-wrap gap-1">
            {CLINICAL_DROPDOWN_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => handleApplyPreset(preset.options)}
                className="text-[11px] font-medium px-2 py-0.5 rounded bg-teal-50 hover:bg-teal-600 hover:text-white text-teal-800 border border-teal-200 transition-all active:scale-95 text-left"
                title={preset.options.join(', ')}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Current Options Badges / Pills */}
      <div className="flex flex-wrap gap-1.5 min-h-[32px] p-1.5 bg-white border border-teal-200 rounded-md mb-2">
        {options.length === 0 ? (
          <div className="flex items-center gap-1.5 text-slate-400 text-xs italic px-1 py-0.5">
            <AlertCircle className="w-3.5 h-3.5 text-amber-500 shrink-0" />
            <span>No options added yet. Type options below or pick a preset.</span>
          </div>
        ) : (
          options.map((opt, idx) => (
            <span
              key={`${opt}-${idx}`}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-teal-100/80 text-teal-900 border border-teal-300 font-semibold text-xs animate-in zoom-in-95 duration-75"
            >
              <span>{opt}</span>
              <button
                type="button"
                onClick={() => handleRemoveOption(idx)}
                className="w-3.5 h-3.5 rounded-full flex items-center justify-center hover:bg-teal-300 text-teal-700 hover:text-teal-950 transition-colors"
                title={`Remove "${opt}"`}
              >
                <X className="w-2.5 h-2.5" />
              </button>
            </span>
          ))
        )}
      </div>

      {/* Input to add new option */}
      <div className="flex items-center gap-1.5">
        <input
          type="text"
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Type option name (e.g. Normal, or comma-separated) and click Add"
          className="flex-1 px-2.5 py-1.5 bg-white border border-teal-300 rounded text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-teal-600 font-medium"
        />
        <button
          type="button"
          onClick={handleAdd}
          disabled={!inputValue.trim()}
          className="flex items-center gap-1 px-2.5 py-1.5 bg-teal-700 hover:bg-teal-800 disabled:bg-slate-300 text-white rounded text-xs font-semibold shadow-2xs transition-all active:scale-95 disabled:active:scale-100"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add Option</span>
        </button>
      </div>
    </div>
  );
};
