import { Image } from 'expo-image';
import { View } from 'react-native';
import { useQuery } from '@apollo/client/react';
import { router } from 'expo-router';

import { ActionTile, AppText, Button, ErrorState, LoadingState, Screen, SectionHeader } from '@/components/ui';
import { createStyles } from '@/theme';

import { DiagnosisResultCard } from '../components/DiagnosisResultCard';
import { useDiagnosis } from '../use-diagnosis';
import { CROPS } from '@/features/crops/operations';
import { modelSupportedCropNames } from '../presentation';

export function ScanScreen() {
  const s = useStyles();
  const { uri, result, busy, error, select, analyze } = useDiagnosis();
  const crops = useQuery(CROPS);
  const crop = result?.crop ? crops.data?.crops.find(item => item.name.toLowerCase() === result.crop?.toLowerCase() || item.cropKey.toLowerCase() === result.crop?.toLowerCase()) : undefined;

  return (
    <Screen>
      <SectionHeader
        first
        title="Crop health scan"
        subtitle="Analysis runs locally on this device. Your image is not sent to the server."
      />
      <AppText variant="muted" style={s.supported}>Supported crops: {modelSupportedCropNames().join(', ')}. Results cover only the model’s listed leaf conditions and are not guaranteed diagnoses.</AppText>
      <View style={s.actions}>
        <ActionTile label="Take photo" icon="scan" onPress={() => void select(true)} />
        <ActionTile label="Choose photo" icon="leaf" onPress={() => void select(false)} />
      </View>

      {uri ? (
        <>
          <Image source={{ uri }} style={s.image} contentFit="cover" accessibilityLabel="Selected leaf photo" />
          <Button label={busy ? 'Analyzing…' : 'Analyze leaf'} loading={busy} onPress={() => void analyze()} />
        </>
      ) : (
        <AppText variant="muted" style={s.hint}>Take or choose a clear photo of a single leaf in good light.</AppText>
      )}

      {busy && <LoadingState label="Running on-device model" />}
      {!!error && <ErrorState text={error} />}
      {result && <DiagnosisResultCard result={result} onOpenDisease={crop && result.disease ? () => router.push(('/disease/' + crop.id + '/' + encodeURIComponent(result.disease!)) as never) : undefined} />}
    </Screen>
  );
}

const useStyles = createStyles(t => ({
  actions: { flexDirection: 'row', gap: t.spacing.sm + 2, marginTop: t.spacing.lg },
  image: { width: '100%', height: 220, borderRadius: t.radius.lg, marginVertical: t.spacing.lg, backgroundColor: t.colors.border },
  hint: { marginTop: t.spacing.lg },
  supported: { marginTop: t.spacing.sm, lineHeight: 20 },
}));
