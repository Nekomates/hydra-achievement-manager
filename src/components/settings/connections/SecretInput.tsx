import React, { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

interface SecretInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  autoComplete?: string;
  className?: string;
  icon?: React.ReactNode;
  showLabel?: string;
  hideLabel?: string;
}

/**
 * Password/secret input with a consistent visibility toggle matching the settings design system.
 */
export const SecretInput: React.FC<SecretInputProps> = ({
  value,
  onChange,
  placeholder,
  autoComplete,
  className,
  icon,
  showLabel = 'Show',
  hideLabel = 'Hide',
}) => {
  const [visible, setVisible] = useState(false);

  return (
    <div className={cn('relative', className)}>
      {icon && (
        <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground-2">
          {icon}
        </span>
      )}
      <Input
        type={visible ? 'text' : 'password'}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoComplete={autoComplete}
        className={cn('h-8 pr-8 text-xs', icon && 'pl-8')}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        className="absolute right-1.5 top-1/2 grid h-6 w-6 -translate-y-1/2 place-items-center rounded text-muted-foreground-2 transition-colors hover:bg-secondary hover:text-foreground cursor-pointer"
        title={visible ? hideLabel : showLabel}
        aria-label={visible ? hideLabel : showLabel}
      >
        {visible ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
      </button>
    </div>
  );
};
