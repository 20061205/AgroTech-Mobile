import { useQuery } from '@apollo/client/react';
import { router } from 'expo-router';

import { Button, EmptyState, ErrorState, LoadingState, Screen, SectionHeader } from '@/components/ui';

import { ThreadCard } from '../components/ThreadCard';
import { THREADS } from '../operations';

export function CommunityScreen() {
  const threads = useQuery(THREADS);
  const list = threads.data?.threads ?? [];

  return (
    <Screen>
      <SectionHeader
        first
        title="Discussions"
        subtitle="Peer advice is not verified agronomic guidance. Report unsafe content to a moderator."
      />
      <Button label="Ask farmers a question" icon="add" onPress={() => router.push('/question/new')} style={{ marginTop: 12 }} />
      {threads.loading && <LoadingState />}
      {threads.error && <ErrorState text="Discussions could not be loaded." onRetry={() => void threads.refetch()} />}
      {list.map(thread => (
        <ThreadCard key={thread.id} thread={thread} onPress={() => router.push({ pathname: '/thread/[id]', params: { id: thread.id } })} />
      ))}
      {!threads.loading && !threads.error && !list.length && <EmptyState text="No discussions yet. Start the first question." />}
    </Screen>
  );
}
