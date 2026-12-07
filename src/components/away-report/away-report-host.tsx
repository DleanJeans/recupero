import React from 'react';
import { useAwayStore } from '../../store/away-store';
import type { NeedId } from '../../types/need';
import { AwayReportDialog } from './away-report-dialog';

interface AwayReportHostProps {
  onOpenBehavior: (behaviorId: string) => void;
  onOpenNeed: (needId: NeedId) => void;
}

/** Shows the "While you were away" dialog while it is open. */
export function AwayReportHost({ onOpenBehavior, onOpenNeed }: AwayReportHostProps) {
  const open = useAwayStore(s => s.open);
  const lastReport = useAwayStore(s => s.lastReport);
  const previewReport = useAwayStore(s => s.previewReport);
  if (!open) return null;
  return (
    <AwayReportDialog
      key={`${previewReport ? 'preview' : 'real'}:${lastReport?.since ?? 0}`}
      onOpenBehavior={onOpenBehavior}
      onOpenNeed={onOpenNeed}
    />
  );
}
