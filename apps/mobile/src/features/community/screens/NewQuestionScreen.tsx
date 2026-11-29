import { useMutation } from '@apollo/client/react';
import { router } from 'expo-router';
import { useState } from 'react';

import { AppText, Button, InlineMessage, Screen, TextField } from '@/components/ui';
import { errorMessage } from '@/lib/errors';
import { requestId } from '@/lib/request-id';

import { CREATE_QUESTION } from '../operations';

export function NewQuestionScreen() {
  const [question, setQuestion] = useState({ title: '', body: '', category: 'General' });
  const [error, setError] = useState('');
  const [createQuestion, { loading }] = useMutation(CREATE_QUESTION, { refetchQueries: ['Threads'], awaitRefetchQueries: true });

  async function publish() {
    setError('');
    try {
      await createQuestion({
        variables: {
          input: { title: question.title, body: question.body, categoryName: question.category, clientMutationId: requestId() },
        },
      });
      router.back();
    } catch (e) {
      setError(errorMessage(e, 'Could not post question.'));
    }
  }

  return (
    <Screen keyboard>
      <AppText variant="muted">Describe what you are seeing so other farmers can help. Peer advice is not verified agronomic guidance.</AppText>
      {!!error && <InlineMessage text={error} tone="error" onDismiss={() => setError('')} />}
      <TextField label="Question title" value={question.title} onChangeText={title => setQuestion(q => ({ ...q, title }))} />
      <TextField
        label="Details"
        multiline
        placeholder="Describe what you are seeing or need help with"
        value={question.body}
        onChangeText={body => setQuestion(q => ({ ...q, body }))}
      />
      <TextField label="Category" value={question.category} onChangeText={category => setQuestion(q => ({ ...q, category }))} />
      <Button label={loading ? 'Posting…' : 'Post question'} loading={loading} onPress={() => void publish()} style={{ marginTop: 20 }} />
    </Screen>
  );
}
