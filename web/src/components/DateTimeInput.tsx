import React, { useRef } from 'react';
import { Calendar, Clock } from 'lucide-react';

interface PickerProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
  kind?: 'date' | 'time' | 'datetime-local';
}

function BasePickerInput({ kind = 'date', className = '', ...props }: PickerProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  const openPicker = () => {
    const el = inputRef.current;
    if (!el) return;
    try {
      if (typeof (el as any).showPicker === 'function') {
        (el as any).showPicker();
      } else {
        el.focus();
      }
    } catch {
      el.focus();
    }
  };

  const Icon = kind === 'time' ? Clock : Calendar;

  return (
    <div className="picker-wrap">
      <input
        ref={inputRef}
        type={kind}
        className={`form-input picker-input ${className}`.trim()}
        {...props}
      />
      <button
        type="button"
        className="picker-trigger-btn"
        onClick={openPicker}
        title={kind === 'time' ? 'Choose time' : 'Open calendar'}
        aria-label={kind === 'time' ? 'Choose time' : 'Open calendar'}
      >
        <Icon size={17} />
      </button>
    </div>
  );
}

export function DatePickerField(props: Omit<PickerProps, 'kind'>) {
  return <BasePickerInput kind="date" {...props} />;
}

export function TimePickerField(props: Omit<PickerProps, 'kind'>) {
  return <BasePickerInput kind="time" {...props} />;
}

export function DateTimePickerField(props: Omit<PickerProps, 'kind'>) {
  return <BasePickerInput kind="datetime-local" {...props} />;
}

export function isoToDatetimeLocal(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function datetimeLocalToIso(localVal: string): string {
  if (!localVal) return '';
  const d = new Date(localVal);
  return Number.isFinite(d.getTime()) ? d.toISOString() : localVal;
}
