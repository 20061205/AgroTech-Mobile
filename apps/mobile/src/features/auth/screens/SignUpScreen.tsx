import { useMutation } from '@apollo/client/react';
import { Link } from 'expo-router';
import { useState } from 'react';

import { AppText, Button, InlineMessage, Screen, TextField } from '@/components/ui';
import { errorMessage } from '@/lib/errors';
import { createStyles } from '@/theme';

import { AuthHeader } from '../components/AuthHeader';
import { REGISTER } from '../operations';
import { useSession } from '../session';

export function SignUpScreen() {
  const s = useStyles();
  const { signIn } = useSession();
  const [register, { loading }] = useMutation(REGISTER);
  const [form, setForm] = useState({ username: '', name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const update = (key: keyof typeof form) => (value: string) => setForm(current => ({ ...current, [key]: value }));

  async function submit() {
    setError('');
    setBusy(true);
    try {
      const result = await register({
        variables: {
          input: {
            username: form.username.trim(),
            name: form.name.trim() || null,
            email: form.email.trim(),
            password: form.password,
            roles: ['FARMER', 'CUSTOMER'],
          },
        },
      });
      const token = result.data?.register.token;
      if (!token) throw new Error('No session was returned.');
      await signIn(token);
    } catch (e) {
      setError(errorMessage(e, 'Could not create the account.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen safeTop keyboard>
      <AuthHeader title="Create account" subtitle="Join farmers and buyers on AgroTech." />
      {!!error && <InlineMessage text={error} tone="error" onDismiss={() => setError('')} />}
      <TextField label="Username" autoCapitalize="none" autoComplete="username" value={form.username} onChangeText={update('username')} />
      <TextField label="Name (optional)" autoComplete="name" value={form.name} onChangeText={update('name')} />
      <TextField label="Email" autoCapitalize="none" autoComplete="email" keyboardType="email-address" value={form.email} onChangeText={update('email')} />
      <TextField label="Password" secureTextEntry autoComplete="new-password" value={form.password} onChangeText={update('password')} />
      <Button label={loading || busy ? 'Please wait…' : 'Create account'} loading={loading || busy} onPress={() => void submit()} style={s.button} />
      <AppText variant="muted" style={s.switch}>
        Already have an account?{' '}
        <Link href="/sign-in" replace style={s.link}>Sign in</Link>
      </AppText>
    </Screen>
  );
}

const useStyles = createStyles(t => ({
  button: { marginTop: t.spacing.xl },
  switch: { marginTop: t.spacing.xl, textAlign: 'center' },
  link: { color: t.colors.primary, fontWeight: '800' },
}));
