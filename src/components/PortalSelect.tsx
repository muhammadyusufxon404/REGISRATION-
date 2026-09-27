import React, { useState, useRef } from 'react';
import { ChevronDown, Check } from 'lucide-react';
import PortalDropdown from './PortalDropdown';

export interface SelectOption {
  value: string;
  label: string;
  icon?: React.ReactNode;
  badge?: string | number;
  sublabel?: string;
}

interface PortalSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  icon?: React.ReactNode;
  className?: string;
  buttonClassName?: string;
  size?: 'xs' | 'sm' | 'md';
  disabled?: boolean;
  minMenuWidth?: number;
}

export default function PortalSelect({
  value,
  onChange,
  options,
  placeholder = 'Tanlang...',
  icon,
  className = '',
  buttonClassName = '',
  size = 'sm',
  disabled = false,
  minMenuWidth = 200
}: PortalSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const selectedOption = options.find(o => o.value === value);

  const sizeClasses = {
    xs: 'px-2 py-1 text-xs gap-1',
    sm: 'px-2.5 py-1.5 text-xs gap-1.5',
    md: 'px-3 py-2 text-sm gap-2'
  }[size];

  return (
    <div className={`relative inline-block ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        onClick={() => setIsOpen(!isOpen)}
        className={`flex items-center justify-between font-bold rounded-xl border transition cursor-pointer select-none ${sizeClasses} ${
          isOpen
            ? 'bg-white border-indigo-600 text-indigo-700 ring-2 ring-indigo-500/20 shadow-xs'
            : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700'
        } ${disabled ? 'opacity-50 cursor-not-allowed' : ''} ${buttonClassName}`}
      >
        <div className="flex items-center gap-1.5 truncate">
          {icon && <span className="shrink-0 text-slate-500">{icon}</span>}
          {selectedOption?.icon && <span className="shrink-0">{selectedOption.icon}</span>}
          <span className="truncate">
            {selectedOption ? selectedOption.label : placeholder}
          </span>
          {selectedOption?.badge !== undefined && (
            <span className="ml-1 px-1.5 py-0.2 rounded-full bg-slate-200/80 text-[10px] font-mono text-slate-700">
              {selectedOption.badge}
            </span>
          )}
        </div>
        <ChevronDown 
          className={`w-3.5 h-3.5 shrink-0 text-slate-400 transition-transform duration-200 ml-1.5 ${
            isOpen ? 'rotate-180 text-indigo-600' : ''
          }`} 
        />
      </button>

      <PortalDropdown
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        triggerRef={triggerRef}
        minWidth={minMenuWidth}
      >
        <div className="p-1 divide-y divide-slate-100">
          <div className="py-0.5 space-y-0.5">
            {options.map((option) => {
              const isSelected = option.value === value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => {
                    onChange(option.value);
                    setIsOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2 text-xs rounded-xl font-bold transition text-left cursor-pointer ${
                    isSelected
                      ? 'bg-indigo-50 text-indigo-700 font-extrabold'
                      : 'text-slate-700 hover:bg-slate-50 hover:text-slate-900'
                  }`}
                >
                  <div className="flex items-center gap-2 truncate">
                    {option.icon && <span className="shrink-0">{option.icon}</span>}
                    <div className="truncate">
                      <div className="truncate">{option.label}</div>
                      {option.sublabel && (
                        <div className="text-[10px] text-slate-400 font-normal truncate">
                          {option.sublabel}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0 ml-2">
                    {option.badge !== undefined && (
                      <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono ${
                        isSelected ? 'bg-indigo-200 text-indigo-800' : 'bg-slate-100 text-slate-600'
                      }`}>
                        {option.badge}
                      </span>
                    )}
                    {isSelected && <Check className="w-3.5 h-3.5 text-indigo-600 shrink-0" />}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </PortalDropdown>
    </div>
  );
}
