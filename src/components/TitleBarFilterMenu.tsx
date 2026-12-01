import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, ListFilter } from 'lucide-react';
import TitleBarActionsPortal from './TitleBarActionsPortal';
import { cn } from '@/lib/utils';

interface TitleBarFilterMenuProps {
  title: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  leading?: React.ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export const TitleBarFilterMenu: React.FC<TitleBarFilterMenuProps> = ({
  title,
  children,
  footer,
  leading,
  open: controlledOpen,
  onOpenChange,
}) => {
  const [internalOpen, setInternalOpen] = useState(false);
  const isControlled = controlledOpen !== undefined;
  const open = isControlled ? controlledOpen : internalOpen;

  const setOpen = (next: boolean) => {
    if (!isControlled) {
      setInternalOpen(next);
    }
    onOpenChange?.(next);
  };

  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        menuRef.current &&
        !menuRef.current.contains(e.target as Node) &&
        buttonRef.current &&
        !buttonRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <TitleBarActionsPortal>
      <div
        className="relative flex items-center gap-1"
        onMouseDown={(e) => e.stopPropagation()}
        onDoubleClick={(e) => e.stopPropagation()}
      >
        {leading}
        <button
          ref={buttonRef}
          type="button"
          onClick={() => setOpen(!open)}
          className={cn(
            'relative flex size-7 items-center justify-center rounded-md transition-colors cursor-pointer',
            open
              ? 'bg-popover-hover text-foreground'
              : 'text-muted-foreground-1 hover:bg-popover-hover hover:text-foreground',
          )}
          title={title}
          aria-label={title}
          aria-expanded={open}
        >
          <ListFilter className="size-3.5" />
        </button>

        {open && (
          <div
            ref={menuRef}
            role="menu"
            className="absolute top-full right-0 z-[100] mt-1.5 flex max-h-[min(60dvh,70vh)] w-60 origin-top-right flex-col overflow-hidden rounded-(--radius-overlay) border-[0.5px] border-border-2 bg-popover p-1 text-foreground shadow-overlay outline-none animate-in fade-in-0 zoom-in-95 duration-150"
          >
            <div className="-m-1 min-h-0 flex-1 overflow-x-hidden overflow-y-auto p-1 custom-scrollbar">
              {children}
            </div>
            {footer && (
              <div className="-mx-1 mt-1 border-t border-border-1 px-2 pt-1.5 pb-1">
                {footer}
              </div>
            )}
          </div>
        )}
      </div>
    </TitleBarActionsPortal>
  );
};

export const FilterMenuSeparator: React.FC = () => (
  <div role="separator" className="-mx-1 my-1 h-px bg-border-1" />
);

export const FilterSection: React.FC<{
  label: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
}> = ({ label, defaultOpen = false, children }) => {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="relative flex h-(--h-menu-row) w-full min-w-0 cursor-pointer items-center justify-between gap-2 rounded px-2 text-left text-xs font-medium text-muted-foreground-1 outline-none select-none transition-colors hover:bg-popover-hover hover:text-foreground"
      >
        <span className="truncate">{label}</span>
        <ChevronDown
          className={cn(
            'size-(--icon-sm) shrink-0 text-muted-foreground-2 transition-transform duration-150',
            open && 'rotate-180',
          )}
        />
      </button>
      {open && <div className="pb-0.5">{children}</div>}
    </div>
  );
};

export const FilterCheckboxItem: React.FC<{
  label: string;
  checked: boolean;
  onChange: () => void;
  count?: number;
}> = ({ label, checked, onChange, count }) => (
  <label
    role="menuitemcheckbox"
    aria-checked={checked}
    className="relative flex h-(--h-menu-row) w-full min-w-0 cursor-pointer items-center gap-2 rounded px-2 text-left text-sm font-normal text-foreground outline-none select-none transition-colors hover:bg-popover-hover"
  >
    <span
      className={cn(
        'flex size-(--icon-sm) shrink-0 items-center justify-center rounded border-[0.5px] transition-colors',
        checked
          ? 'border-primary bg-primary text-primary-foreground'
          : 'border-border-2 bg-background/60 text-transparent',
      )}
    >
      <Check className="size-3" strokeWidth={2.5} />
    </span>
    <span className="min-w-0 flex-1 truncate">{label}</span>
    {count !== undefined && count > 0 && (
      <span className="ml-auto shrink-0 text-xs font-normal text-muted-foreground-1 tabular-nums">
        {count}
      </span>
    )}
    <input type="checkbox" checked={checked} onChange={onChange} className="sr-only" />
  </label>
);

export const FilterRadioItem: React.FC<{
  name: string;
  value: string;
  label: string;
  checked: boolean;
  onChange: () => void;
  icon?: React.ReactNode;
  count?: number;
}> = ({ name, value, label, checked, onChange, icon, count }) => (
  <label
    role="menuitemradio"
    aria-checked={checked}
    className={cn(
      'relative flex h-(--h-menu-row) w-full min-w-0 cursor-pointer items-center gap-2 rounded px-2 text-left text-sm font-normal outline-none select-none transition-colors hover:bg-popover-hover',
      checked ? 'text-foreground' : 'text-muted-foreground-1 hover:text-foreground',
    )}
  >
    <span className="flex size-(--icon-sm) shrink-0 items-center justify-center text-icon-muted">
      {icon ?? (
        <span
          className={cn(
            'size-1.5 rounded-full transition-colors',
            checked ? 'bg-foreground' : 'bg-transparent',
          )}
        />
      )}
    </span>
    <span className="min-w-0 flex-1 truncate">{label}</span>
    {count !== undefined && (
      <span className="ml-auto shrink-0 text-xs font-normal text-muted-foreground-1 tabular-nums">
        {count}
      </span>
    )}
    {checked && (
      <Check className="ml-1 size-(--icon-sm) shrink-0 text-foreground" strokeWidth={2} />
    )}
    <input
      type="radio"
      name={name}
      value={value}
      checked={checked}
      onChange={onChange}
      className="sr-only"
    />
  </label>
);

export const FilterSortItem: React.FC<{
  label: string;
  active: boolean;
  direction: 'asc' | 'desc';
  onClick: () => void;
}> = ({ label, active, direction, onClick }) => (
  <button
    type="button"
    role="menuitem"
    onClick={onClick}
    className={cn(
      'relative flex h-(--h-menu-row) w-full min-w-0 cursor-pointer items-center justify-between gap-2 rounded px-2 text-left text-sm font-normal outline-none select-none transition-colors hover:bg-popover-hover',
      active ? 'text-foreground' : 'text-muted-foreground-1 hover:text-foreground',
    )}
  >
    <span className="min-w-0 flex-1 truncate">{label}</span>
    {active && (
      <span className="ml-auto shrink-0 text-xs font-normal text-muted-foreground-1">
        {direction === 'asc' ? '↑' : '↓'}
      </span>
    )}
  </button>
);
