import { gql, type TypedDocumentNode } from '@apollo/client';

import type { Post, Thread } from './types';

export const THREADS: TypedDocumentNode<{ threads: Thread[] }> = gql`
  query Threads {
    threads(limit: 20) {
      id
      title
      post_count
      category { name }
    }
  }
`;

export const POSTS: TypedDocumentNode<{ posts: Post[] }, { threadId: string }> = gql`
  query Posts($threadId: ID!) {
    posts(threadId: $threadId) {
      id
      threadId
      content
      authorName
      createdAt
    }
  }
`;

export type CreateQuestionInput = { title: string; body: string; categoryName: string; clientMutationId: string };
export const CREATE_QUESTION: TypedDocumentNode<{ createQuestion: { id: string; title: string } }, { input: CreateQuestionInput }> = gql`
  mutation Question($input: CreateQuestionInput!) {
    createQuestion(input: $input) {
      id
      title
    }
  }
`;

export type CreateReplyInput = { threadId: string; body: string; clientMutationId: string };
export const CREATE_REPLY: TypedDocumentNode<{ createReply: { id: string } }, { input: CreateReplyInput }> = gql`
  mutation Reply($input: CreateReplyInput!) {
    createReply(input: $input) {
      id
    }
  }
`;
