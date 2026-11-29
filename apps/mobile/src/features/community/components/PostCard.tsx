import { View } from 'react-native';

import { AppText, Card } from '@/components/ui';
import { createStyles } from '@/theme';

import type { Post } from '../types';

export function PostCard({ post }: { post: Post }) {
  const s = useStyles();
  return (
    <Card style={s.card}>
      <View style={s.header}>
        <AppText variant="label">{post.authorName}</AppText>
        <AppText variant="caption">{new Date(post.createdAt).toLocaleDateString()}</AppText>
      </View>
      <AppText>{post.content}</AppText>
    </Card>
  );
}

const useStyles = createStyles(t => ({
  card: { marginTop: t.spacing.md },
  header: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: t.spacing.sm },
}));
