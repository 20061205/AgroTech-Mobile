import { useMutation } from '@apollo/client/react';
import { Link } from 'expo-router';
import { useState } from 'react';

import { AppText, Button, InlineMessage, Screen, TextField } from '@/components/ui';
import { errorMessage } from '@/lib/errors';
import { createStyles } from '@/theme';

import { AuthHeader } from '../components/AuthHeader';
import { LOGIN } from '../operations';
import { useSession } from '../session';

export function SignInScreen() {
  const s = useStyles();
  const { signIn } = useSession();
  const [login, { loading }] = useMutation(LOGIN);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit() {
    setError('');
    setBusy(true);
    try {
      const token = (await login({ variables: { input: { email: email.trim(), password } } })).data?.login.token;
      if (!token) throw new Error('No session was returned.');
      setPassword('');
      await signIn(token);
    } catch (e) {
      setError(errorMessage(e, 'Could not sign in.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen safeTop keyboard>
      <AuthHeader title="Sign in" subtitle="Use your AgroTech account to continue." />
      {!!error && <InlineMessage text={error} tone="error" onDismiss={() => setError('')} />}
      <TextField label="Email" autoCapitalize="none" autoComplete="email" keyboardType="email-address" value={email} onChangeText={setEmail} />
      <TextField label="Password" secureTextEntry autoComplete="password" value={password} onChangeText={setPassword} onSubmitEditing={() => void submit()} />
      <Button label={loading || busy ? 'Please wait…' : 'Sign in'} loading={loading || busy} onPress={() => void submit()} style={s.button} />
      <AppText variant="muted" style={s.switch}>
        New to AgroTech?{' '}
        <Link href="/sign-up" replace style={s.link}>Create an account</Link>
      </AppText>
    </Screen>
  );
}

const useStyles = createStyles(t => ({
  button: { marginTop: t.spacing.xl },
  switch: { marginTop: t.spacing.xl, textAlign: 'center' },
  link: { color: t.colors.primary, fontWeight: '800' },
}));
