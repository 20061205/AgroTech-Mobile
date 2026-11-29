import { gql } from '@apollo/client';
import { useMutation, useQuery } from '@apollo/client/react';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const ME = gql`query AssistantUser { me { id username } }`;
const CROPS = gql`query AssistantCrops { crops(limit: 100) { id name } }`;
const HISTORY = gql`query AssistantHistory { assistantHistory { id question answer source observedAt createdAt } }`;
const SEND = gql`mutation SendAssistantMessage($input: AssistantMessageInput!) { sendAssistantMessage(input: $input) { id question answer source observedAt createdAt } }`;

type Intent = 'CROP_GUIDE' | 'MARKET_PRICE' | 'WEATHER' | 'DISEASE' | 'APP_HELP';
type Message = { id: string; question: string; answer: string; source?: string | null; observedAt?: string | null; createdAt: string };
type Pending = { intent: Intent; question: string; cropId: string | null; clientMutationId: string };
const choices: { label: string; value: Intent }[] = [
  { label: 'Crop guide', value: 'CROP_GUIDE' }, { label: 'Market price', value: 'MARKET_PRICE' },
  { label: 'Weather', value: 'WEATHER' }, { label: 'Leaf disease', value: 'DISEASE' }, { label: 'App help', value: 'APP_HELP' },
];

export function AssistantScreen() {
  const [intent, setIntent] = useState<Intent>('CROP_GUIDE');
  const [cropId, setCropId] = useState<string | null>(null);
  const [question, setQuestion] = useState('');
  const [pending, setPending] = useState<Pending | null>(null);
  const [error, setError] = useState('');
  const account = useQuery<{ me: { id: string; username: string } | null }>(ME, { fetchPolicy: 'network-only' });
  const loggedIn = !!account.data?.me;
  const crops = useQuery<{ crops: { id: string; name: string }[] }>(CROPS, { skip: !loggedIn || !['CROP_GUIDE', 'MARKET_PRICE'].includes(intent) });
  const history = useQuery<{ assistantHistory: Message[] }>(HISTORY, { skip: !loggedIn, fetchPolicy: 'network-only' });
  const [send, sendState] = useMutation(SEND);

  async function submit(retry?: Pending) {
    const request = retry || { intent, cropId: ['CROP_GUIDE', 'MARKET_PRICE'].includes(intent) ? cropId : null, question: question.trim(), clientMutationId: `${Date.now()}-${Math.random().toString(36).slice(2)}` };
    if (!request.question) return setError('Enter a question.');
    if (['CROP_GUIDE', 'MARKET_PRICE'].includes(request.intent) && !request.cropId) return setError('Select a crop first.');
    setError('');
    setPending(request);
    try {
      await send({ variables: { input: request } });
      setQuestion('');
      setPending(null);
      try { await history.refetch(); } catch { setError('Your question was saved, but the conversation could not be refreshed. Reopen this screen to see it.'); }
    } catch {
      setError('Could not send your question. Check your connection and try again.');
    }
  }

  return <SafeAreaView style={styles.screen}><ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
    <Pressable accessibilityRole="button" onPress={() => router.back()}><Text style={styles.back}>‹ Back</Text></Pressable>
    <View style={styles.hero}><Text style={styles.eyebrow}>AGROTECH ASSISTANT</Text><Text style={styles.title}>How can we help?</Text><Text style={styles.heroText}>Choose a topic to find available crop guidance and market observations. Answers follow the selected topic and crop; free-text questions are not interpreted yet.</Text></View>
    {account.loading && <ActivityIndicator color="#195e46" />}
    {account.error && <Text style={styles.error}>Could not check your account. Check your connection and reopen this screen.</Text>}
    {!account.loading && !account.error && !loggedIn && <Text style={styles.note}>Sign in from the Account tab to use your private assistant history.</Text>}
    {loggedIn && <>
      <Text style={styles.heading}>Choose a topic</Text><View style={styles.row}>{choices.map(choice => <Pressable key={choice.value} onPress={() => { setIntent(choice.value); setError(''); setPending(null); }} style={[styles.chip, intent === choice.value && styles.selected]} accessibilityRole="button"><Text style={intent === choice.value ? styles.selectedText : styles.chipText}>{choice.label}</Text></Pressable>)}</View>
      {['CROP_GUIDE', 'MARKET_PRICE'].includes(intent) && <><Text style={styles.heading}>Select a crop</Text>{crops.loading && <ActivityIndicator color="#195e46" />}{crops.error && <Text style={styles.error}>Crop list unavailable. Please try again later.</Text>}<View style={styles.row}>{crops.data?.crops.map(crop => <Pressable key={crop.id} onPress={() => { setCropId(crop.id); setPending(null); }} style={[styles.chip, crop.id === cropId && styles.selected]} accessibilityRole="button"><Text style={crop.id === cropId ? styles.selectedText : styles.chipText}>{crop.name}</Text></Pressable>)}</View>{!crops.loading && !crops.error && !crops.data?.crops.length && <Text style={styles.note}>No crops are available yet.</Text>}</>}
      <TextInput style={styles.input} multiline maxLength={1000} placeholder="Write your question" accessibilityLabel="Your question" value={question} onChangeText={value => { setQuestion(value); setPending(null); }} />
      {!!error && <Text style={styles.error}>{error}</Text>}
      <Pressable style={styles.button} disabled={sendState.loading} onPress={() => submit(pending || undefined)} accessibilityRole="button"><Text style={styles.buttonText}>{sendState.loading ? 'Sending…' : pending ? 'Retry question' : 'Ask assistant'}</Text></Pressable>
      <Text style={styles.heading}>Your conversation</Text>{history.loading && <ActivityIndicator color="#195e46" />}{history.error && <Text style={styles.error}>History could not be loaded.</Text>}{history.data?.assistantHistory.map(message => <View key={message.id} style={styles.conversation}><Text style={styles.question}>{message.question}</Text><Text style={styles.answer}>{message.answer}</Text>{!!message.source && <Text style={styles.source}>Source: {message.source}{message.observedAt ? ` · ${message.observedAt.slice(0, 10)}` : ''}</Text>}</View>)}
    </>}
  </ScrollView></SafeAreaView>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f5f8f2' }, content: { padding: 20, paddingBottom: 50 }, back: { color: '#195e46', fontWeight: '800', fontSize: 16, marginBottom: 16 }, hero: { backgroundColor: '#195e46', padding: 22, borderRadius: 20, marginBottom: 16 }, eyebrow: { color: '#b5dd9e', fontSize: 11, fontWeight: '800', letterSpacing: 1 }, title: { color: '#fff', fontSize: 27, fontWeight: '800', marginTop: 8 }, heroText: { color: '#d8eadc', lineHeight: 21, marginTop: 8 }, heading: { color: '#193e2e', fontSize: 17, fontWeight: '800', marginTop: 20, marginBottom: 10 }, row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, chip: { borderColor: '#b8d0bd', borderWidth: 1, paddingVertical: 9, paddingHorizontal: 12, borderRadius: 20, backgroundColor: '#fff' }, selected: { backgroundColor: '#195e46', borderColor: '#195e46' }, chipText: { color: '#195e46' }, selectedText: { color: '#fff', fontWeight: '700' }, input: { backgroundColor: '#fff', borderColor: '#d9e5d9', borderWidth: 1, borderRadius: 12, padding: 14, minHeight: 86, textAlignVertical: 'top', marginTop: 18, color: '#193e2e' }, button: { backgroundColor: '#195e46', padding: 15, borderRadius: 12, alignItems: 'center', marginTop: 12 }, buttonText: { color: '#fff', fontWeight: '800' }, error: { color: '#a63b37', marginTop: 10 }, note: { color: '#708276', lineHeight: 21 }, conversation: { backgroundColor: '#fff', padding: 16, borderRadius: 16, marginBottom: 10, borderColor: '#e4ebe1', borderWidth: 1 }, question: { color: '#195e46', fontWeight: '800', marginBottom: 8 }, answer: { color: '#345244', lineHeight: 22 }, source: { color: '#708276', fontSize: 12, marginTop: 10 },
});
