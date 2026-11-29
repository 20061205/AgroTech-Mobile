import { AppText, Card, DetailRow } from '@/components/ui';
import { createStyles } from '@/theme';

import type { DiagnosisResult } from '../types';

const percent = (score: number) => (score * 100).toFixed(1) + '%';

export function DiagnosisResultCard({ result }: { result: DiagnosisResult }) {
  const s = useStyles();
  if (result.status === 'NON_PLANT') {
    return (
      <Card style={s.card}>
        <AppText variant="subtitle">Clear leaf image needed</AppText>
        <AppText style={s.body}>
          The model could not route this image to a supported crop. Retake a clear photo of one leaf in good light.
        </AppText>
      </Card>
    );
  }
  if (result.status !== 'CLASSIFIED') return null;
  return (
    <Card style={s.card}>
      <AppText variant="subtitle">{result.crop} · {result.disease}</AppText>
      <AppText style={s.body}>
        Model confidence: crop {percent(result.cropConfidence)}, disease {percent(result.diseaseConfidence ?? 0)}.
      </AppText>
      <AppText variant="muted" style={s.body}>
        This is a model prediction, not a guaranteed diagnosis. Do not use it alone for pesticide or fertilizer decisions; seek expert
        help for severe or uncertain symptoms.
      </AppText>
      <DetailRow
        label="Other crop candidates"
        value={result.cropCandidates.slice(0, 3).map(x => x.label + ': ' + percent(x.score)).join('\n')}
      />
    </Card>
  );
}

const useStyles = createStyles(t => ({
  card: { marginTop: t.spacing.lg },
  body: { marginTop: t.spacing.sm },
}));
