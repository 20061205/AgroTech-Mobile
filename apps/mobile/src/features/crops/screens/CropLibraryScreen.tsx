import { useQuery } from '@apollo/client/react';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { AppText, Chip, EmptyState, ErrorState, LoadingState, Screen, SectionHeader, TextField } from '@/components/ui';
import { createStyles } from '@/theme';

import { CropCard } from '../components/CropCard';
import { CROPS } from '../operations';

const ALL = 'All';

/** Browsable list of crop records with search and crop-type filters. */
export function CropLibraryScreen() {
  const s = useStyles();
  const crops = useQuery(CROPS);
  const [search, setSearch] = useState('');
  const [type, setType] = useState(ALL);
  const list = useMemo(() => crops.data?.crops ?? [], [crops.data]);

  const types = useMemo(
    () => [ALL, ...Array.from(new Set(list.map(c => c.type).filter((x): x is string => !!x))).sort()],
    [list],
  );

  const visible = useMemo(() => {
    const query = search.trim().toLowerCase();
    return list.filter(crop => {
      if (type !== ALL && crop.type !== type) return false;
      if (!query) return true;
      return [crop.name, crop.cropKey, crop.scientificName, crop.type].some(value => value?.toLowerCase().includes(query));
    });
  }, [list, search, type]);

  return (
    <Screen keyboard>
      <SectionHeader
        first
        title="Crop Library"
        subtitle="Growing profiles, fertilizer schedules and reviewed guidance for each crop."
      />
      <TextField
        placeholder="Search crops by name"
        value={search}
        onChangeText={setSearch}
        autoCorrect={false}
        returnKeyType="search"
        accessibilityLabel="Search crops"
        clearButtonMode="while-editing"
      />
      {types.length > 1 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.chipScroll} contentContainerStyle={s.chips}>
          {types.map(value => (
            <Chip key={value} label={value} selected={type === value} onPress={() => setType(value)} />
          ))}
        </ScrollView>
      )}

      {crops.loading && <LoadingState label="Loading crops" />}
      {crops.error && (
        <ErrorState
          text="Crop records could not be loaded. Check your connection and try again."
          onRetry={() => void crops.refetch()}
        />
      )}
      {!crops.loading && !crops.error && !list.length && <EmptyState text="No crop records are available yet." />}
      {!!list.length && (
        <View style={s.count}>
          <AppText variant="caption">
            {visible.length} of {list.length} crop{list.length === 1 ? '' : 's'}
          </AppText>
        </View>
      )}
      {!!list.length && !visible.length && <EmptyState text="No crops match your search." />}
      {visible.map(crop => (
        <CropCard key={crop.id} crop={crop} onPress={() => router.push({ pathname: '/crop/[id]', params: { id: crop.id } })} />
      ))}
    </Screen>
  );
}

const useStyles = createStyles(t => ({
  chipScroll: { marginTop: t.spacing.md, marginHorizontal: -t.spacing.xl },
  chips: { gap: t.spacing.sm, paddingHorizontal: t.spacing.xl },
  count: { marginTop: t.spacing.md },
}));
