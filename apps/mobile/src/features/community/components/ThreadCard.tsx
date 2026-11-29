import { AppText, Card, Tag } from '@/components/ui';
import { createStyles } from '@/theme';

import type { Thread } from '../types';

export function ThreadCard({ thread, onPress }: { thread: Thread; onPress: () => void }) {
  const s = useStyles();
  return (
    <Card onPress={onPress} accessibilityLabel={'Open discussion: ' + thread.title} style={s.card}>
      <Tag label={thread.category.name} />
      <AppText variant="cardTitle" style={s.title}>{thread.title}</AppText>
      <AppText variant="muted">
        {thread.post_count} contribution{thread.post_count === 1 ? '' : 's'} · Tap to open
      </AppText>
    </Card>
  );
}

const useStyles = createStyles(t => ({
  card: { marginTop: t.spacing.md },
  title: { marginBottom: t.spacing.xs },
}));
