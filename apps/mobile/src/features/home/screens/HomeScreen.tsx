import { useQuery } from '@apollo/client/react';
import { router } from 'expo-router';
import { View } from 'react-native';

import { ActionTile, EmptyState, ErrorState, Hero, LoadingState, Screen, SectionHeader } from '@/components/ui';
import { useSession } from '@/features/auth/session';
import { CropCard } from '@/features/crops/components/CropCard';
import { CROPS } from '@/features/crops/operations';
import { createStyles } from '@/theme';

export function HomeScreen() {
  const s = useStyles();
  const { user } = useSession();
  const crops = useQuery(CROPS);
  const list = crops.data?.crops ?? [];

  return (
    <Screen>
      <Hero
        eyebrow={'Good day ' + (user ? user.name || user.username : '')}
        title="Plan, sell and learn in one place."
        body="Use verified guides, current market observations, and farmer conversations."
      />

      <View style={s.actions}>
        <ActionTile label="Market listings" icon="market" onPress={() => router.push('/market')} />
        <ActionTile label="Scan a leaf" icon="scan" onPress={() => router.push('/scan')} />
        <ActionTile label="Ask community" icon="community" onPress={() => router.push('/community')} />
      </View>

      <SectionHeader title="Crop knowledge" subtitle="Tap a crop to see its details and available reviewed guidance." />
      {crops.loading && <LoadingState />}
      {crops.error && (
        <ErrorState
          text="Crop records could not be loaded. Restart the API after updating its schema, then try again."
          onRetry={() => void crops.refetch()}
        />
      )}
      {!crops.loading && !crops.error && !list.length && <EmptyState text="No crop records are available yet." />}
      {list.slice(0, 5).map(crop => (
        <CropCard key={crop.id} crop={crop} onPress={() => router.push({ pathname: '/crop/[id]', params: { id: crop.id } })} />
      ))}
    </Screen>
  );
}

const useStyles = createStyles(t => ({
  actions: { flexDirection: 'row', gap: t.spacing.sm + 2, marginTop: t.spacing.lg },
}));
