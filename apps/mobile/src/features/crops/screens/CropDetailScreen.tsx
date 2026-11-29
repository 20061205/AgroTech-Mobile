import { useQuery } from '@apollo/client/react';
import { Image } from 'expo-image';
import { Stack, useLocalSearchParams } from 'expo-router';

import { AppText, EmptyState, ErrorState, LoadingState, Screen, Tag } from '@/components/ui';
import { createStyles } from '@/theme';

import { CropProfile, hasCropProfile } from '../components/CropProfile';
import { ReviewedGuideCard } from '../components/ReviewedGuideCard';
import { CROP_DETAILS, CROPS } from '../operations';

export function CropDetailScreen() {
  const s = useStyles();
  const { id } = useLocalSearchParams<{ id: string }>();
  // Served from the cache when opened from the crop list; fetched when deep-linked.
  const crops = useQuery(CROPS);
  const details = useQuery(CROP_DETAILS, { variables: { cropId: id } });
  const crop = crops.data?.crops.find(c => c.id === id);

  if (!crop) {
    return (
      <Screen>
        {crops.loading && <LoadingState label="Loading crop" />}
        {crops.error && <ErrorState text="The crop could not be loaded. Check your connection and try again." onRetry={() => void crops.refetch()} />}
        {!crops.loading && !crops.error && <EmptyState text="This crop record is no longer available." />}
      </Screen>
    );
  }

  const guide = details.data?.cropGuide;
  const fertilizer = details.data?.fertilizerGuide;
  return (
    <Screen>
      <Stack.Screen options={{ title: crop.name }} />
      <Tag label={(crop.type || 'Crop') + ' · ' + crop.cropKey} />
      <AppText variant="title" accessibilityRole="header">{crop.name}</AppText>
      {crop.image && <Image accessibilityLabel={crop.name} source={{ uri: crop.image }} style={s.image} contentFit="cover" />}
      {crop.scientificName && <AppText style={s.scientific}>{crop.scientificName}</AppText>}
      {crop.description && <AppText variant="muted">{crop.description}</AppText>}
      {hasCropProfile(crop) && <CropProfile crop={crop} />}

      {details.loading && <LoadingState />}
      {details.error && <ErrorState text="Reviewed crop guides could not be loaded. Check your connection and try again." onRetry={() => void details.refetch()} />}
      {!details.loading && !details.error && !guide && !fertilizer && (
        <EmptyState text="No additional reviewed guidance has been published for this crop yet." />
      )}
      {guide && (
        <ReviewedGuideCard
          title="Reviewed cultivation and watering"
          stage={guide.stage}
          region={guide.region}
          guidance={guide.guidance}
          extra={{ label: 'Watering', value: guide.watering }}
          source={guide.source}
          reviewedAt={guide.reviewedAt}
        />
      )}
      {fertilizer && (
        <ReviewedGuideCard
          title="Reviewed fertilizer guidance"
          stage={fertilizer.stage}
          region={fertilizer.region}
          guidance={fertilizer.guidance}
          extra={{ label: 'Restrictions', value: fertilizer.restrictions }}
          source={fertilizer.source}
          reviewedAt={fertilizer.reviewedAt}
        />
      )}
    </Screen>
  );
}

const useStyles = createStyles(t => ({
  image: { width: '100%', height: 190, borderRadius: t.radius.lg, marginVertical: t.spacing.md, backgroundColor: t.colors.border },
  scientific: { fontStyle: 'italic', color: t.colors.textMeta, marginBottom: t.spacing.sm },
}));
