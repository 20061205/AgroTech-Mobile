import { useQuery } from '@apollo/client/react';
import { Image } from 'expo-image';
import { router, Stack } from 'expo-router';

import { AppText, Card, EmptyState, ErrorState, LoadingState, Screen, Tag } from '@/components/ui';
import { friendlyModelLabel } from '@/features/plant-diagnosis/presentation';
import { createStyles } from '@/theme';

import { ALL_DISEASE_GUIDES, CROPS } from '../operations';
import type { DiseaseGuide } from '../types';

const illustration = require('../../../../assets/diseases/model-supported-leaves.png');

/** A single model-condition library, grouped by crop rather than nested in crop details. */
export function DiseaseLibraryScreen() {
  const s = useStyles();
  const crops = useQuery(CROPS);
  const guides = useQuery(ALL_DISEASE_GUIDES);
  const cropById = new Map((crops.data?.crops ?? []).map(crop => [crop.id, crop]));
  const groups = new Map<string, DiseaseGuide[]>();
  for (const guide of guides.data?.diseaseGuides ?? []) {
    const current = groups.get(guide.cropId) ?? [];
    current.push(guide);
    groups.set(guide.cropId, current);
  }
  return <Screen>
    <Stack.Screen options={{ title: 'Disease Library' }} />
    <AppText variant="title" accessibilityRole="header">Disease Library</AppText>
    <AppText variant="muted" style={s.intro}>Browse leaf conditions supported by the bundled model. This draft educational content is awaiting agronomist review; a scan is not a diagnosis.</AppText>
    <Image source={illustration} style={s.image} contentFit="cover" accessibilityLabel="Illustration of model-supported leaf conditions" />
    {(crops.loading || guides.loading) && <LoadingState label="Loading disease library" />}
    {(crops.error || guides.error) && <ErrorState text="Disease information could not be loaded. Check your connection and try again." onRetry={() => { void crops.refetch(); void guides.refetch(); }} />}
    {!crops.loading && !guides.loading && !crops.error && !guides.error && !groups.size && <EmptyState text="No disease entries are available yet." />}
    {[...groups.entries()].sort(([left], [right]) => (cropById.get(left)?.name ?? left).localeCompare(cropById.get(right)?.name ?? right)).map(([cropId, cropGuides]) => <Card key={cropId} style={s.group}>
      <AppText variant="subtitle">{cropById.get(cropId)?.name ?? 'Supported crop'}</AppText>
      <AppText variant="muted" style={s.groupIntro}>Conditions recognized for this crop by the current model bundle.</AppText>
      {cropGuides.map(guide => <Card key={guide.id} variant="subtle" onPress={() => router.push(('/disease/' + cropId + '/' + encodeURIComponent(guide.diseaseKey)) as never)} accessibilityLabel={`Open ${guide.title || friendlyModelLabel(guide.diseaseKey)}`} style={s.condition}>
        <Tag label={guide.diseaseKey === 'Healthy' ? 'Model class: healthy leaf' : 'Model-supported condition'} />
        <AppText variant="cardTitle" style={s.name}>{guide.title || friendlyModelLabel(guide.diseaseKey)}</AppText>
        <AppText variant="muted">{guide.summary || guide.symptoms || 'Description pending review.'}</AppText>
        <AppText style={s.link}>Read condition details ›</AppText>
      </Card>)}
    </Card>)}
  </Screen>;
}

const useStyles = createStyles(t => ({ intro: { marginTop: t.spacing.sm, lineHeight: 21 }, image: { width: '100%', height: 170, borderRadius: t.radius.lg, marginVertical: t.spacing.lg }, group: { marginBottom: t.spacing.md }, groupIntro: { marginTop: t.spacing.xs, marginBottom: t.spacing.sm }, condition: { marginTop: t.spacing.sm }, name: { marginTop: t.spacing.sm }, link: { color: t.colors.primary, fontWeight: '800', marginTop: t.spacing.sm } }));
