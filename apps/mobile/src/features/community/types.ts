export type Thread = { id: string; title: string; post_count: number; category: { name: string } };

export type Post = { id: string; threadId: string; content: string; authorName: string; createdAt: string };
