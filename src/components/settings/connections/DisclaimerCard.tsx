import React, { useState } from 'react';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { Checkbox } from '@/components/ui/checkbox';
import { Button } from '../shared';

interface DisclaimerCardProps {
  title: string;
  body: string;
  note?: string;
  acceptLabel: string;
  continueLabel: string;
  onAccept: () => Promise<void> | void;
}

/**
 * Shared confirmation gate for integrations that require explicit user acknowledgement.
 */
export const DisclaimerCard: React.FC<DisclaimerCardProps> = ({
  title,
  body,
  note,
  acceptLabel,
  continueLabel,
  onAccept,
}) => {
  const [checked, setChecked] = useState(false);

  return (
    <div className="flex flex-col gap-3 p-4">
      <div className="flex items-center gap-2">
        <AlertCircle className="h-4 w-4 shrink-0 text-muted-foreground-2" />
        <p className="text-sm font-medium text-foreground">{title}</p>
      </div>
      <p className="text-sm leading-relaxed text-muted-foreground-2">{body}</p>
      {note && <p className="text-xs leading-relaxed text-muted-foreground-2">{note}</p>}
      <label className="flex cursor-pointer items-start gap-2.5 rounded-(--radius-card) border-[0.5px] border-border bg-background/50 p-3 text-xs leading-relaxed text-foreground">
        <Checkbox
          checked={checked}
          onCheckedChange={(val) => setChecked(!!val)}
          className="mt-0.5"
        />
        <span>{acceptLabel}</span>
      </label>
      <div className="flex justify-end">
        <Button
          type="button"
          size="sm"
          onClick={() => onAccept()}
          disabled={!checked}
        >
          <CheckCircle2 className="h-3.5 w-3.5" />
          {continueLabel}
        </Button>
      </div>
    </div>
  );
};
