import { useMutation, useQuery } from '@apollo/client/react';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { AppText, Button, Card, EmptyState, ErrorState, InlineMessage, LoadingState, Screen, Tag, TextField } from '@/components/ui';
import { errorMessage } from '@/lib/errors';
import { requestId } from '@/lib/request-id';
import { createStyles } from '@/theme';

import { PostCard } from '../components/PostCard';
import { CREATE_REPLY, POSTS, THREADS } from '../operations';

type Message = { text: string; tone: 'success' | 'error' };

export function ThreadScreen() {
  const s = useStyles();
  const { id } = useLocalSearchParams<{ id: string }>();
  // Thread title and category come from the cached thread list.
  const threads = useQuery(THREADS);
  const posts = useQuery(POSTS, { variables: { threadId: id } });
  const [createReply, { loading: sending }] = useMutation(CREATE_REPLY, {
    refetchQueries: ['Posts', 'Threads'],
    awaitRefetchQueries: true,
  });
  const [reply, setReply] = useState('');
  const [message, setMessage] = useState<Message | null>(null);
  const thread = threads.data?.threads.find(t => t.id === id);
  const list = posts.data?.posts ?? [];

  async function sendReply() {
    if (!reply.trim()) return;
    try {
      await createReply({ variables: { input: { threadId: id, body: reply.trim(), clientMutationId: requestId() } } });
      setReply('');
      setMessage({ text: 'Reply posted.', tone: 'success' });
    } catch (e) {
      setMessage({ text: errorMessage(e, 'Could not post reply.'), tone: 'error' });
    }
  }

  return (
    <Screen keyboard>
      {thread && <Tag label={thread.category.name} />}
      {thread && <AppText variant="title" accessibilityRole="header">{thread.title}</AppText>}
      <AppText variant="muted">Read the complete conversation and add a helpful reply.</AppText>

      {posts.loading && <LoadingState />}
      {posts.error && <ErrorState text="Messages could not be loaded." onRetry={() => void posts.refetch()} />}
      {list.map(post => <PostCard key={post.id} post={post} />)}
      {!posts.loading && !posts.error && !list.length && <EmptyState text="This discussion has no messages yet." />}

      {message && <InlineMessage text={message.text} tone={message.tone} onDismiss={() => setMessage(null)} />}
      <Card variant="muted" style={s.form}>
        <AppText variant="subtitle">Reply to discussion</AppText>
        <TextField multiline placeholder="Share your experience or a helpful question" value={reply} onChangeText={setReply} />
        <Button label={sending ? 'Posting…' : 'Post reply'} loading={sending} disabled={!reply.trim()} onPress={() => void sendReply()} style={s.button} />
      </Card>
    </Screen>
  );
}

const useStyles = createStyles(t => ({
  form: { marginTop: t.spacing.xxl },
  button: { marginTop: t.spacing.md + 2 },
}));
