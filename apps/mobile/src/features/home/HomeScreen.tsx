import { gql } from '@apollo/client';
import { useMutation, useQuery } from '@apollo/client/react';
import * as SecureStore from 'expo-secure-store';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { client, tokenKey } from '../../services/graphql';

const PRODUCTS = gql`query Products { products(limit: 20, offset: 0) { id title cropType pricePerKg availableQuantityKg address } }`;
const THREADS = gql`query Threads { threads(limit: 10, offset: 0) { id title post_count category { name } } }`;
const LOGIN = gql`mutation Login($input: LoginInput!) { login(input: $input) { token user { id username } } }`;
const ME = gql`query Me { me { id username } }`;

type Product = { id: string; title: string; cropType: string; pricePerKg: number; availableQuantityKg: number; address?: string };
type Thread = { id: string; title: string; post_count?: number; category: { name: string } };
type Account = { me: { id: string; username: string } | null };

export function HomeScreen() {
  const [tab, setTab] = useState<'market' | 'community' | 'account'>('market');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const products = useQuery<{ products: Product[] }>(PRODUCTS);
  const threads = useQuery<{ threads: Thread[] }>(THREADS, { skip: tab !== 'community' });
  const account = useQuery<Account>(ME, { fetchPolicy: 'network-only' });
  const [login, loginState] = useMutation<{ login: { token: string } }>(LOGIN);

  async function signIn() {
    setMessage('');
    try {
      const response = await login({ variables: { input: { email: email.trim(), password } } });
      if (!response.data?.login.token) throw new Error('Sign in did not return a token');
      await SecureStore.setItemAsync(tokenKey, response.data.login.token);
      setPassword('');
      await client.resetStore();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not sign in.');
    }
  }

  async function signOut() {
    await SecureStore.deleteItemAsync(tokenKey);
    await client.resetStore();
  }

  return <SafeAreaView style={styles.screen}>
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={styles.header}><View><Text style={styles.brand}>AGROTECH</Text><Text style={styles.subtitle}>Growing better, together.</Text></View><Text style={styles.leaf}>✳</Text></View>
      <View style={styles.hero}><Text style={styles.eyebrow}>YOUR FARMING COMPANION</Text><Text style={styles.heroTitle}>A little help for a better harvest.</Text><Text style={styles.heroBody}>Discover fresh produce and connect with your farming community.</Text></View>
      <View style={styles.tabs}>{(['market', 'community', 'account'] as const).map(item => <Pressable accessibilityRole="button" key={item} onPress={() => setTab(item)} style={[styles.tab, tab === item && styles.activeTab]}><Text style={[styles.tabText, tab === item && styles.activeText]}>{item[0].toUpperCase() + item.slice(1)}</Text></Pressable>)}</View>
      {tab === 'market' && <View><Text style={styles.title}>Fresh from the farm</Text><Text style={styles.description}>Explore listings from the AgroTech community.</Text>{products.loading && <ActivityIndicator color="#267257" />}{products.error && <Text style={styles.error}>Unable to load products. Check your connection and GraphQL URL.</Text>}{!products.loading && !products.error && !products.data?.products.length && <Text style={styles.description}>No listings yet.</Text>}{products.data?.products.map(product => <View style={styles.card} key={product.id}><Text style={styles.tag}>{product.cropType}</Text><Text style={styles.cardTitle}>{product.title}</Text><Text style={styles.price}>LKR {product.pricePerKg} / kg</Text><Text style={styles.description}>{product.availableQuantityKg} kg available{product.address ? ` · ${product.address}` : ''}</Text></View>)}{products.error && <Pressable onPress={() => products.refetch()}><Text style={styles.link}>Try again</Text></Pressable>}</View>}
      {tab === 'community' && <View><Text style={styles.title}>Community conversations</Text><Text style={styles.description}>Learn from other growers.</Text>{threads.loading && <ActivityIndicator color="#267257" />}{threads.error && <Text style={styles.error}>Unable to load conversations.</Text>}{!threads.loading && !threads.error && !threads.data?.threads.length && <Text style={styles.description}>No conversations yet.</Text>}{threads.data?.threads.map(thread => <View style={styles.card} key={thread.id}><Text style={styles.tag}>{thread.category.name}</Text><Text style={styles.cardTitle}>{thread.title}</Text><Text style={styles.description}>{thread.post_count ?? 0} replies</Text></View>)}</View>}
      {tab === 'account' && <View><Text style={styles.title}>Your account</Text>{account.data?.me ? <><Text style={styles.description}>Signed in as {account.data.me.username}</Text><Pressable style={styles.button} onPress={signOut}><Text style={styles.buttonText}>Sign out</Text></Pressable></> : <><Text style={styles.description}>Sign in with your existing AgroTech account.</Text><TextInput style={styles.input} placeholder="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" accessibilityLabel="Email" /><TextInput style={styles.input} placeholder="Password" value={password} onChangeText={setPassword} secureTextEntry accessibilityLabel="Password" />{!!message && <Text style={styles.error}>{message}</Text>}<Pressable style={styles.button} disabled={loginState.loading} onPress={signIn}><Text style={styles.buttonText}>{loginState.loading ? 'Signing in…' : 'Sign in'}</Text></Pressable></>}</View>}
    </ScrollView>
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f5f8f2' }, content: { padding: 22, paddingBottom: 48 }, header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }, brand: { color: '#164f3b', fontSize: 20, fontWeight: '900', letterSpacing: 2 }, subtitle: { color: '#74867b', marginTop: 3 }, leaf: { fontSize: 32, color: '#76a95c' }, hero: { backgroundColor: '#195e46', borderRadius: 24, padding: 25, marginBottom: 22 }, eyebrow: { color: '#b5dd9e', fontSize: 11, fontWeight: '800', letterSpacing: 1.5 }, heroTitle: { color: 'white', fontSize: 29, lineHeight: 35, fontWeight: '800', marginTop: 10 }, heroBody: { color: '#d5e9d9', fontSize: 15, lineHeight: 22, marginTop: 10 }, tabs: { flexDirection: 'row', backgroundColor: '#e5eee3', borderRadius: 16, padding: 4, marginBottom: 24 }, tab: { flex: 1, alignItems: 'center', paddingVertical: 11, borderRadius: 12 }, activeTab: { backgroundColor: '#fff' }, tabText: { color: '#687c6e', fontWeight: '700', fontSize: 13 }, activeText: { color: '#195e46' }, title: { color: '#193e2e', fontSize: 22, fontWeight: '800', marginBottom: 6 }, description: { color: '#708276', fontSize: 14, lineHeight: 21, marginBottom: 12 }, card: { backgroundColor: '#fff', borderRadius: 18, padding: 18, marginTop: 10, borderWidth: 1, borderColor: '#e8eee5' }, tag: { color: '#44805c', fontSize: 12, fontWeight: '700', textTransform: 'uppercase', marginBottom: 8 }, cardTitle: { color: '#1f3e2e', fontSize: 18, fontWeight: '700', marginBottom: 5 }, price: { color: '#24704d', fontSize: 16, fontWeight: '800', marginBottom: 5 }, input: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#d9e5d9', borderRadius: 12, padding: 14, marginTop: 10, color: '#193e2e' }, button: { backgroundColor: '#195e46', padding: 15, borderRadius: 12, alignItems: 'center', marginTop: 16 }, buttonText: { color: 'white', fontWeight: '800' }, error: { color: '#a63b37', marginTop: 12 }, link: { color: '#195e46', fontWeight: '700', marginTop: 14 },
});
