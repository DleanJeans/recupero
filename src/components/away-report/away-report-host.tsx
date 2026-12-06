import React from 'react';
import { useAwayStore } from '../../store/away-store';
import type { NeedId } from '../../types/need';
import { AwayReportDialog } from './away-report-dialog';

interface AwayReportHostProps {
  onOpenBehavior: (behaviorId: string) => void;
  onOpenNeed: (needId: NeedId) => void;
}

/** Shows the "While you were away" dialog whenever a report is waiting. */
export function AwayReportHost({ onOpenBehavior, onOpenNeed }: AwayReportHostProps) {
  const report = useAwayStore(s => s.report);
  const preview = useAwayStore(s => s.preview);
  if (!report) return null;
  return (
    <AwayReportDialog
      key={report.since}
      report={report}
      preview={preview}
      onOpenBehavior={onOpenBehavior}
      onOpenNeed={onOpenNeed}
    />
  );
}
