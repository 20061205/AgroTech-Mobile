import { useLanguage } from '../../i18n/LanguageProvider';
import type { MessageKey } from '../../i18n/messages';
import type { Language } from '../../i18n/locale';
import { gql } from '@apollo/client';
import { useMutation, useQuery } from '@apollo/client/react';
import * as Clipboard from 'expo-clipboard';
import Constants from 'expo-constants';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, Image, Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { DiagnosisResult } from '../plant-diagnosis/types';

const MODEL_BUNDLE_ID = 'sha256:2706edbe2cf49f41ba2a95d7b367754bbcb6d5fd292992eee2d098b9c460f1c6';
const ME = gql`query AssistantUser { me { id username } }`;
const CROPS = gql`query AssistantCrops { crops(limit: 100) { id name cropKey } }`;
const HISTORY = gql`query AssistantHistory { assistantHistory { id question answer usedSearchFallback sources { title url observedAt } createdAt } }`;
const SEND = gql`mutation SendAssistantMessage($input: AssistantMessageInput!) { sendAssistantMessage(input: $input) { id question answer usedSearchFallback sources { title url observedAt } createdAt } }`;
const DELETE_MESSAGE = gql`mutation DeleteAssistantMessage($id: ID!) { deleteAssistantMessage(id: $id) }`;
const CLEAR_HISTORY = gql`mutation ClearAssistantHistory { clearAssistantHistory }`;

type Intent = 'CROP_GUIDE' | 'MARKET_PRICE' | 'WEATHER' | 'DISEASE' | 'APP_HELP';
type Source = { title: string; url?: string | null; observedAt?: string | null };
type Message = { id: string; question: string; answer: string; sources: Source[]; usedSearchFallback: boolean; createdAt: string };
type Crop = { id: string; name: string; cropKey: string };
type DiagnosisPayload = { status: 'CLASSIFIED' | 'NON_PLANT'; crop: string | null; disease: string | null; cropConfidence: number; diseaseConfidence: number | null; jointConfidence: number; modelBundleId: string };
type Pending = { language?: Language; intent: Intent; question: string; cropId: string | null; location: string | null; diagnosis: DiagnosisPayload | null; clientMutationId: string };

const choices: { label: MessageKey; value: Intent }[] = [
  { label: 'Crop guide', value: 'CROP_GUIDE' }, { label: 'Market price', value: 'MARKET_PRICE' },
  { label: 'Weather', value: 'WEATHER' }, { label: 'Leaf disease', value: 'DISEASE' }, { label: 'App help', value: 'APP_HELP' },
];
const normalize = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, '');
const cropAliases: Record<string, string[]> = { Corn: ['corn', 'maize'], Brinjal: ['brinjal', 'eggplant'], Grape: ['grape', 'grapes'] };
function weatherLocationFromQuestion(value: string) {
  const match = value.trim().match(/\b(?:weather|forecast)(?:\s+(?:conditions?|prediction))?(?:\s+be)?\s+(?:in|for|at|of)\s+([^?!.]+)/i);
  if (!match) return '';
  const place = match[1]
    .replace(/\s+(?:today|tomorrow|tonight|now|this\s+(?:morning|afternoon|evening|week))\b.*$/i, '')
    .replace(/[,;:]\s*$/, '')
    .trim();
  return place.length <= 120 ? place : '';
}

export function AssistantScreen() {
  const { t, language } = useLanguage();

  const [intent, setIntent] = useState<Intent>('CROP_GUIDE');
  const [cropId, setCropId] = useState<string | null>(null);
  const [location, setLocation] = useState('');
  const [question, setQuestion] = useState('');
  const [pending, setPending] = useState<Pending | null>(null);
  const [error, setError] = useState('');
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [diagnosis, setDiagnosis] = useState<DiagnosisResult | null>(null);
  const [scanBusy, setScanBusy] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const account = useQuery<{ me: { id: string; username: string } | null }>(ME, { fetchPolicy: 'network-only' });
  const loggedIn = Boolean(account.data?.me);
  const needsCropList = ['CROP_GUIDE', 'MARKET_PRICE', 'DISEASE'].includes(intent);
  const crops = useQuery<{ crops: Crop[] }>(CROPS, { skip: !loggedIn || !needsCropList });
  const history = useQuery<{ assistantHistory: Message[] }>(HISTORY, { skip: !loggedIn, fetchPolicy: 'network-only' });
  const [send, sendState] = useMutation(SEND);
  const [removeMessage] = useMutation<{ deleteAssistantMessage: boolean }, { id: string }>(DELETE_MESSAGE);
  const [clearHistory, clearState] = useMutation<{ clearAssistantHistory: number }>(CLEAR_HISTORY);

  function changeIntent(value: Intent) {
    setIntent(value); setError(''); setPending(null); setCropId(null); setDiagnosis(null); setImageUri(null);
  }

  function diagnosisCropId(result: DiagnosisResult) {
    if (!result.crop) return null;
    const names = cropAliases[result.crop] || [result.crop];
    return crops.data?.crops.find(crop => names.some(name => [crop.name, crop.cropKey].some(value => normalize(value).includes(normalize(name)))))?.id || null;
  }

  async function selectImage(camera: boolean) {
    setError(''); setDiagnosis(null); setPending(null);
    const permission = camera ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) return setError(camera ? t('Camera permission was not granted.') : t('Photo-library permission was not granted.'));
    const result = camera
      ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 1 })
      : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
    if (!result.canceled) setImageUri(result.assets[0].uri);
  }

  async function analyzeLeaf() {
    if (!imageUri) return setError(t('Choose a leaf photo first.'));
    if (Constants.appOwnership === 'expo') return setError(t('Leaf diagnosis needs the AgroTech Android development build; Expo Go does not include ONNX Runtime.'));
    setScanBusy(true); setError(''); setDiagnosis(null); setPending(null);
    try {
      const [{ metadata }, { decodeRgb }, { plantInference }] = await Promise.all([
        import('../plant-diagnosis/metadata'), import('../plant-diagnosis/preprocessing'), import('../plant-diagnosis/inference'),
      ]);
      const meta = metadata();
      const result = await plantInference.predict(await decodeRgb(imageUri, meta.image_size));
      setDiagnosis(result);
      setCropId(diagnosisCropId(result));
    } catch (problem) {
      setError(language === 'en' && problem instanceof Error ? problem.message : t('The leaf could not be analyzed.'));
    } finally { setScanBusy(false); }
  }

  function request(): Pending {
    const diagnosisPayload: DiagnosisPayload | null = diagnosis && diagnosis.status !== 'ERROR' ? {
      status: diagnosis.status === 'NON_PLANT' ? 'NON_PLANT' : 'CLASSIFIED', crop: diagnosis.crop, disease: diagnosis.disease,
      cropConfidence: diagnosis.cropConfidence, diseaseConfidence: diagnosis.diseaseConfidence,
      jointConfidence: diagnosis.jointConfidence, modelBundleId: MODEL_BUNDLE_ID,
    } : null;
    return {
      ...(language !== 'en' ? { language } : {}),
      intent, question: question.trim(), cropId: ['CROP_GUIDE', 'MARKET_PRICE'].includes(intent) ? cropId : intent === 'DISEASE' && diagnosis ? diagnosisCropId(diagnosis) : null,
      location: intent === 'WEATHER' ? location.trim() || weatherLocationFromQuestion(question) : null, diagnosis: intent === 'DISEASE' ? diagnosisPayload : null,
      clientMutationId: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
    };
  }

  async function submit(retry?: Pending) {
    const next = retry || request();
    if (!next.question) return setError(t('Enter a question.'));
    if (['CROP_GUIDE', 'MARKET_PRICE'].includes(next.intent) && !next.cropId) return setError(t('Select a crop first.'));
    if (next.intent === 'WEATHER' && !next.location) return setError(t('Enter a town or district, or include it in your question.'));
    if (next.intent === 'DISEASE' && !next.diagnosis) return setError(t('Choose and analyze a leaf photo first.'));
    setError(''); setPending(next);
    try {
      await send({ variables: { input: next } });
      setQuestion(''); setPending(null);
      try { await history.refetch(); } catch { setError(t('The answer was saved, but history could not be refreshed. Reopen this screen to see it.')); }
    } catch { setError(t('Could not send your question. Check your connection and try again.')); }
  }

  async function deleteMessage(id: string) {
    setDeletingId(id); setError('');
    try {
      const result = await removeMessage({ variables: { id } });
      if (!result.data?.deleteAssistantMessage) throw new Error('Message was not found');
      await history.refetch();
    } catch {
      setError(t('Could not delete the message. Check your connection and try again.'));
    } finally {
      setDeletingId(null);
    }
  }

  function confirmDelete(message: Message) {
    Alert.alert(t('Delete this message?'), t('This removes the question and answer from your assistant history. This cannot be undone.'), [
      { text: t('Cancel'), style: 'cancel' },
      { text: t('Delete'), style: 'destructive', onPress: () => { void deleteMessage(message.id); } },
    ]);
  }

  function confirmClearHistory() {
    Alert.alert(t('Clear all chats?'), t('Every assistant question and answer in your account will be permanently deleted.'), [
      { text: t('Cancel'), style: 'cancel' },
      { text: t('Clear all'), style: 'destructive', onPress: () => {
        void (async () => {
          setError('');
          try {
            await clearHistory();
            await history.refetch();
          } catch {
            setError(t('Could not clear your chats. Check your connection and try again.'));
          }
        })();
      } },
    ]);
  }

  return <SafeAreaView style={styles.screen}><ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
    <Pressable accessibilityRole="button" onPress={() => router.back()}><Text style={styles.back}>{t("‹ Back")}</Text></Pressable>
    <View style={styles.hero}><Text style={styles.eyebrow}>{t("AGROTECH ASSISTANT")}</Text><Text style={styles.title}>{t("Field information, with sources.")}</Text><Text style={styles.heroText}>{t("MongoDB guides and prices are checked first. Weather comes from OpenWeather, leaf diagnosis runs privately on your phone, and Tavily search is used only when a primary source has no answer.")}</Text></View>
    {account.loading && <ActivityIndicator color="#195e46" />}
    {account.error && <Text style={styles.error}>{t("Could not check your account. Check your connection and reopen this screen.")}</Text>}
    {!account.loading && !account.error && !loggedIn && <Text style={styles.note}>{t("Sign in from the Account tab to use your private assistant history.")}</Text>}
    {loggedIn && <>
      <Text style={styles.heading}>{t("Choose a topic")}</Text><View style={styles.row}>{choices.map(choice => <Pressable key={choice.value} onPress={() => changeIntent(choice.value)} style={[styles.chip, intent === choice.value && styles.selected]} accessibilityRole="button"><Text style={intent === choice.value ? styles.selectedText : styles.chipText}>{t(choice.label)}</Text></Pressable>)}</View>
      {['CROP_GUIDE', 'MARKET_PRICE'].includes(intent) && <CropPicker crops={crops} cropId={cropId} select={value => { setCropId(value); setPending(null); }} />}
      {intent === 'WEATHER' && <TextInput style={styles.singleInput} maxLength={120} placeholder={t('Town or district')} accessibilityLabel={t("Weather location")} value={location} onChangeText={value => { setLocation(value); setPending(null); }} />}
      {intent === 'DISEASE' && <View style={styles.scanCard}><Text style={styles.heading}>{t("Analyze a leaf on this device")}</Text><Text style={styles.note}>{t("The photo stays on your phone. Only labels and model confidence are sent after you ask the assistant.")}</Text><View style={styles.row}><SmallButton label={t("Take photo")} onPress={() => selectImage(true)} /><SmallButton label={t("Choose photo")} onPress={() => selectImage(false)} /></View>{imageUri && <Image source={{ uri: imageUri }} style={styles.preview} />}{imageUri && <Pressable style={styles.button} onPress={analyzeLeaf} disabled={scanBusy}><Text style={styles.buttonText}>{scanBusy ? t('Analyzing…') : t('Analyze leaf')}</Text></Pressable>}{diagnosis && <Text style={styles.diagnosis}>{diagnosis.status === 'NON_PLANT' ? t('No supported plant detected.') : t('{crop} / {disease} · {confidence}% joint model confidence', { crop: diagnosis.crop ?? '', disease: diagnosis.disease ?? '', confidence: (diagnosis.jointConfidence * 100).toFixed(1) })}</Text>}</View>}
      <TextInput style={styles.input} multiline maxLength={1000} placeholder={t("Write your question")} accessibilityLabel={t("Your question")} value={question} onChangeText={value => { setQuestion(value); setPending(null); }} />
      {!!error && <Text style={styles.error}>{error}</Text>}
      <Pressable style={styles.button} disabled={sendState.loading || scanBusy} onPress={() => submit(pending || undefined)} accessibilityRole="button"><Text style={styles.buttonText}>{sendState.loading ? t('Sending…') : pending ? t('Retry question') : t('Ask assistant')}</Text></Pressable>
      <View style={styles.historyHeader}><Text style={styles.heading}>{t("Your conversation")}</Text>{Boolean(history.data?.assistantHistory.length) && <Pressable accessibilityRole="button" accessibilityLabel={t("Clear all assistant chats")} disabled={clearState.loading || Boolean(deletingId)} onPress={confirmClearHistory} style={styles.clearButton}><Text style={styles.deleteText}>{clearState.loading ? t('Clearing...') : t('Clear all')}</Text></Pressable>}</View>{history.loading && <ActivityIndicator color="#195e46" />}{history.error && <Text style={styles.error}>{t("History could not be loaded.")}</Text>}{history.data?.assistantHistory.map(message => <MessageCard key={message.id} message={message} deleting={deletingId === message.id} onDelete={() => confirmDelete(message)} />)}
    </>}
  </ScrollView></SafeAreaView>;
}

function CropPicker({ crops, cropId, select }: { crops: ReturnType<typeof useQuery<{ crops: Crop[] }>>; cropId: string | null; select: (id: string) => void }) {
  const { t } = useLanguage();

  return <><Text style={styles.heading}>{t("Select a crop")}</Text>{crops.loading && <ActivityIndicator color="#195e46" />}{crops.error && <Text style={styles.error}>{t("Crop list unavailable.")}</Text>}<View style={styles.row}>{crops.data?.crops.map(crop => <Pressable key={crop.id} onPress={() => select(crop.id)} style={[styles.chip, crop.id === cropId && styles.selected]} accessibilityRole="button"><Text style={crop.id === cropId ? styles.selectedText : styles.chipText}>{crop.name}</Text></Pressable>)}</View>{!crops.loading && !crops.error && !crops.data?.crops.length && <Text style={styles.note}>{t("No crops are available yet.")}</Text>}</>;
}

function MessageCard({ message, deleting, onDelete }: { message: Message; deleting: boolean; onDelete: () => void }) {
  const { t } = useLanguage();

  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'error'>('idle');
  async function copyAnswer() {
    try {
      const copied = await Clipboard.setStringAsync(message.answer);
      setCopyStatus(copied ? 'copied' : 'error');
    } catch {
      setCopyStatus('error');
    }
  }
  const copyLabel = copyStatus === 'copied' ? t('Copied') : copyStatus === 'error' ? t('Copy failed') : t('Copy answer');
  return <View style={styles.conversation}><Text style={styles.question}>{message.question}</Text><Text style={styles.answer}>{message.answer}</Text><View style={styles.messageActions}><Pressable accessibilityRole="button" accessibilityLabel={t("Copy assistant answer")} onPress={copyAnswer} style={styles.copyButton}><Text style={styles.copyText}>{copyLabel}</Text></Pressable><Pressable accessibilityRole="button" accessibilityLabel={t("Delete assistant message")} disabled={deleting} onPress={onDelete} style={styles.deleteButton}><Text style={styles.deleteText}>{deleting ? t('Deleting...') : t('Delete')}</Text></Pressable></View>{message.usedSearchFallback && <Text style={styles.fallback}>{t("External Tavily search fallback · not reviewed")}</Text>}{message.sources.map((source, index) => <Pressable key={`${message.id}-${index}`} disabled={!source.url} onPress={() => source.url && Linking.openURL(source.url)}><Text style={styles.source}>{t("Source:")} {source.title}{source.observedAt ? ` · ${source.observedAt.slice(0, 10)}` : ''}{source.url ? ' ↗' : ''}</Text></Pressable>)}</View>;
}

function SmallButton({ label, onPress }: { label: string; onPress: () => void }) { return <Pressable style={styles.smallButton} onPress={onPress}><Text style={styles.chipText}>{label}</Text></Pressable>; }

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f5f8f2' }, content: { padding: 20, paddingBottom: 50 }, back: { color: '#195e46', fontWeight: '800', fontSize: 16, marginBottom: 16 }, hero: { backgroundColor: '#195e46', padding: 22, borderRadius: 20, marginBottom: 16 }, eyebrow: { color: '#b5dd9e', fontSize: 11, fontWeight: '800', letterSpacing: 1 }, title: { color: '#fff', fontSize: 27, fontWeight: '800', marginTop: 8 }, heroText: { color: '#d8eadc', lineHeight: 21, marginTop: 8 }, heading: { color: '#193e2e', fontSize: 17, fontWeight: '800', marginTop: 20, marginBottom: 10 }, row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, chip: { borderColor: '#b8d0bd', borderWidth: 1, paddingVertical: 9, paddingHorizontal: 12, borderRadius: 20, backgroundColor: '#fff' }, selected: { backgroundColor: '#195e46', borderColor: '#195e46' }, chipText: { color: '#195e46' }, selectedText: { color: '#fff', fontWeight: '700' }, input: { backgroundColor: '#fff', borderColor: '#d9e5d9', borderWidth: 1, borderRadius: 12, padding: 14, minHeight: 86, textAlignVertical: 'top', marginTop: 18, color: '#193e2e' }, singleInput: { backgroundColor: '#fff', borderColor: '#d9e5d9', borderWidth: 1, borderRadius: 12, padding: 14, marginTop: 18, color: '#193e2e' }, button: { backgroundColor: '#195e46', padding: 15, borderRadius: 12, alignItems: 'center', marginTop: 12 }, buttonText: { color: '#fff', fontWeight: '800' }, smallButton: { borderColor: '#195e46', borderWidth: 1, paddingVertical: 10, paddingHorizontal: 14, borderRadius: 12, backgroundColor: '#fff' }, messageActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }, copyButton: { borderColor: '#b8d0bd', borderWidth: 1, borderRadius: 16, paddingVertical: 7, paddingHorizontal: 11, backgroundColor: '#f5f8f2' }, copyText: { color: '#195e46', fontSize: 12, fontWeight: '800' }, deleteButton: { borderColor: '#d9a29e', borderWidth: 1, borderRadius: 16, paddingVertical: 7, paddingHorizontal: 11, backgroundColor: '#fff5f4' }, deleteText: { color: '#a63b37', fontSize: 12, fontWeight: '800' }, historyHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 }, clearButton: { borderColor: '#d9a29e', borderWidth: 1, borderRadius: 16, paddingVertical: 7, paddingHorizontal: 11, marginTop: 10, backgroundColor: '#fff5f4' }, error: { color: '#a63b37', marginTop: 10 }, note: { color: '#708276', lineHeight: 21 }, conversation: { backgroundColor: '#fff', padding: 16, borderRadius: 16, marginBottom: 10, borderColor: '#e4ebe1', borderWidth: 1 }, question: { color: '#195e46', fontWeight: '800', marginBottom: 8 }, answer: { color: '#345244', lineHeight: 22 }, source: { color: '#39745b', fontSize: 12, marginTop: 10 }, fallback: { color: '#9a5d10', fontWeight: '700', fontSize: 12, marginTop: 10 }, scanCard: { marginTop: 16, backgroundColor: '#eaf2e7', borderRadius: 16, padding: 16 }, preview: { width: '100%', height: 220, borderRadius: 14, marginTop: 14, backgroundColor: '#d9e5d9' }, diagnosis: { color: '#193e2e', fontWeight: '700', lineHeight: 20, marginTop: 12 },
});
