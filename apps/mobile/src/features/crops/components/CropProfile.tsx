import { View } from 'react-native';

import { AppText, Card, DetailRow } from '@/components/ui';
import { createStyles } from '@/theme';

import type { Crop, Range } from '../types';

const range = (value: Range, unit = '') => String(value.min ?? '?') + '–' + String(value.max ?? '?') + unit;

export function hasCropProfile(crop: Crop) {
  const legacy = crop.legacyInstructions;
  return !!(
    crop.plantingTime ||
    crop.waterRequirement ||
    legacy.soilPreparation ||
    legacy.pests.length ||
    legacy.diseases.length ||
    legacy.fertilizerApplications.length
  );
}

/** Crop profile from the legacy crop records. */
export function CropProfile({ crop }: { crop: Crop }) {
  const s = useStyles();
  const legacy = crop.legacyInstructions;
  return (
    <Card style={s.card}>
      <AppText variant="subtitle">Verified crop profile</AppText>
      {crop.suitability != null && <AppText style={s.meta}>Suitability score: {crop.suitability}%</AppText>}
      {crop.plantingTime && <DetailRow label="Planting time" value={crop.plantingTime} />}
      {crop.harvestTime && <DetailRow label="Harvest time" value={crop.harvestTime} />}
      {crop.temperatureRange && <DetailRow label="Temperature range" value={range(crop.temperatureRange, ' °C')} />}
      {crop.phRange && <DetailRow label="Soil pH range" value={range(crop.phRange)} />}
      {crop.waterRequirement && <DetailRow label="Water requirement" value={crop.waterRequirement} />}
      {legacy.soilPreparation && <DetailRow label="Soil preparation" value={legacy.soilPreparation} />}
      {legacy.nurseryManagement && <DetailRow label="Nursery management" value={legacy.nurseryManagement} />}
      {legacy.planting && <DetailRow label="Planting" value={legacy.planting} />}
      {legacy.seedRequirement && <DetailRow label="Seed requirement" value={legacy.seedRequirement} />}
      {legacy.care && <DetailRow label="Crop care" value={legacy.care} />}
      {legacy.harvest && <DetailRow label="Harvest" value={legacy.harvest} />}
      {legacy.yield && <DetailRow label="Expected yield" value={legacy.yield} />}
      {legacy.pests.length > 0 && <DetailRow label="Listed pests" value={legacy.pests.join(' · ')} />}
      {legacy.diseases.length > 0 && <DetailRow label="Listed diseases" value={legacy.diseases.join(' · ')} />}
      {legacy.releasedVarieties.length > 0 && <DetailRow label="Listed varieties" value={legacy.releasedVarieties.join(' · ')} />}
      {legacy.specialNotes.length > 0 && <DetailRow label="Notes" value={legacy.specialNotes.join(' ')} />}
      {legacy.fertilizerApplications.length > 0 && (
        <View>
          <AppText variant="label" style={s.scheduleLabel}>Fertilizer schedule</AppText>
          {legacy.fertilizerApplications.map(application => (
            <View key={application.stage} style={s.stage}>
              <AppText variant="label" style={s.stageName}>{application.stage.replace(/([A-Z])/g, ' $1')}</AppText>
              {application.entries.map(entry => (
                <AppText key={entry.name}>{entry.name}: {entry.value}</AppText>
              ))}
            </View>
          ))}
        </View>
      )}
    </Card>
  );
}

const useStyles = createStyles(t => ({
  card: { marginTop: t.spacing.lg },
  meta: { ...t.typography.caption, fontWeight: '700', color: t.colors.textMeta, marginTop: t.spacing.xs },
  scheduleLabel: { marginTop: t.spacing.md + 2, marginBottom: t.spacing.xs },
  stage: { backgroundColor: t.colors.surfaceSubtle, borderRadius: t.radius.sm + 2, padding: t.spacing.sm + 2, marginTop: t.spacing.sm - 1 },
  stageName: { textTransform: 'capitalize', marginBottom: 3 },
}));
