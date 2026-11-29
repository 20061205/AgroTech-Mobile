import { AppText, Card, DetailRow } from '@/components/ui';
import { createStyles } from '@/theme';

import type { Source } from '../types';

type Props = {
  title: string;
  stage?: string | null;
  region?: string | null;
  guidance?: string | null;
  /** Extra labelled section, e.g. watering or restrictions. */
  extra?: { label: string; value?: string | null };
  source?: Source | null;
  reviewedAt?: string | null;
};

/** Reviewed cultivation or fertilizer guidance with its source and review date. */
export function ReviewedGuideCard({ title, stage, region, guidance, extra, source, reviewedAt }: Props) {
  const s = useStyles();
  return (
    <Card style={s.card}>
      <AppText variant="subtitle">{title}</AppText>
      {stage && <AppText style={s.meta}>Stage: {stage}{region ? ' · ' + region : ''}</AppText>}
      {guidance && <AppText style={s.guidance}>{guidance}</AppText>}
      {extra?.value && <DetailRow label={extra.label} value={extra.value} />}
      {source && (
        <AppText variant="caption" style={s.source}>
          Source: {source.title}
          {reviewedAt ? ' · reviewed ' + new Date(reviewedAt).toLocaleDateString() : ''}
        </AppText>
      )}
    </Card>
  );
}

const useStyles = createStyles(t => ({
  card: { marginTop: t.spacing.lg },
  meta: { ...t.typography.caption, fontWeight: '700', color: t.colors.textMeta, marginTop: t.spacing.xs },
  guidance: { marginTop: t.spacing.md },
  source: { marginTop: t.spacing.md + 2 },
}));
