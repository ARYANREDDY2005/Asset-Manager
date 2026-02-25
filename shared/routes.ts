import { z } from 'zod';
import { chatRequestSchema, chatResponseSchema, chatMessages, chatSessions } from './schema';

export const errorSchemas = {
  validation: z.object({ message: z.string(), field: z.string().optional() }),
  internal: z.object({ message: z.string() }),
};

export const api = {
  chat: {
    send: {
      method: 'POST' as const,
      path: '/api/chat' as const,
      input: chatRequestSchema,
      responses: {
        200: chatResponseSchema,
        400: errorSchemas.validation,
        500: errorSchemas.internal,
      },
    },
    sessions: {
      create: {
        method: 'POST' as const,
        path: '/api/sessions' as const,
        responses: {
          201: z.custom<typeof chatSessions.$inferSelect>(),
        },
      },
      history: {
        method: 'GET' as const,
        path: '/api/sessions/:id/messages' as const,
        responses: {
          200: z.array(z.custom<typeof chatMessages.$inferSelect>()),
        },
      }
    }
  }
};

export function buildUrl(path: string, params?: Record<string, string | number>): string {
  let url = path;
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (url.includes(`:${key}`)) {
        url = url.replace(`:${key}`, String(value));
      }
    });
  }
  return url;
}

export type ChatRequest = z.infer<typeof chatRequestSchema>;
export type ChatResponse = z.infer<typeof chatResponseSchema>;
export type ChatSession = typeof chatSessions.$inferSelect;
export type ChatMessage = typeof chatMessages.$inferSelect;
