import { useQuery } from '@apollo/client/react';
import { Stack, useLocalSearchParams } from 'expo-router';

import { AppText, Card, EmptyState, ErrorState, LoadingState, Screen, Tag } from '@/components/ui';
import { friendlyModelLabel } from '@/features/plant-diagnosis/presentation';
import { createStyles } from '@/theme';

import { DISEASE_GUIDE } from '../operations';

export function DiseaseDetailScreen() {
  const s = useStyles();
  const { cropId, key } = useLocalSearchParams<{ cropId: string; key: string }>();
  const guide = useQuery(DISEASE_GUIDE, { variables: { cropId, diseaseKey: key }, skip: !cropId || !key });
  const item = guide.data?.diseaseGuide;
  const title = item?.title || friendlyModelLabel(key);
  return <Screen>
    <Stack.Screen options={{ title }} />
    {guide.loading && <LoadingState label="Loading disease information" />}
    {guide.error && <ErrorState text="Disease information could not be loaded. Check your connection and try again." onRetry={() => void guide.refetch()} />}
    {!guide.loading && !guide.error && !item && <EmptyState text="This disease entry is not available." />}
    {item && <>
      <Tag label={item.diseaseKey === 'Healthy' ? 'Model class: healthy leaf' : 'Model-supported condition'} />
      <AppText variant="title" accessibilityRole="header">{title}</AppText>
      <AppText variant="muted" style={s.notice}>Draft educational content — pending agronomist review. A model result is not a confirmed diagnosis.</AppText>
      {item.summary && <AppText style={s.summary}>{item.summary}</AppText>}
      <Card style={s.card}><AppText variant="subtitle">What to look for</AppText><AppText style={s.body}>{item.symptoms || 'Symptoms are pending review.'}</AppText></Card>
      <Card style={s.card}><AppText variant="subtitle">Next safe step</AppText><AppText style={s.body}>{item.management || 'Seek guidance from a qualified agricultural officer.'}</AppText></Card>
    </>}
  </Screen>;
}

const useStyles = createStyles(t => ({ notice: { marginTop: t.spacing.md, color: t.colors.textMeta }, summary: { marginTop: t.spacing.md, lineHeight: 22 }, card: { marginTop: t.spacing.md }, body: { marginTop: t.spacing.sm, lineHeight: 22 } }));
