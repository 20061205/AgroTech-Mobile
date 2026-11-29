import { gql, type TypedDocumentNode } from '@apollo/client';

import type { User } from './types';

export const ME: TypedDocumentNode<{ me: User | null }> = gql`
  query Me {
    me {
      id
      username
      name
      roles
    }
  }
`;

export type LoginInput = { email: string; password: string };
export const LOGIN: TypedDocumentNode<{ login: { token: string } }, { input: LoginInput }> = gql`
  mutation Login($input: LoginInput!) {
    login(input: $input) {
      token
    }
  }
`;

export type RegisterInput = { username: string; name: string | null; email: string; password: string; roles: string[] };
export const REGISTER: TypedDocumentNode<{ register: { token: string } }, { input: RegisterInput }> = gql`
  mutation Register($input: RegisterInput!) {
    register(input: $input) {
      token
    }
  }
`;
