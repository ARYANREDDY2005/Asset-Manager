import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useState } from "react";
// Assuming api and types are properly exported from @shared/routes
import { api, buildUrl, type ChatMessage, type ChatSession, type ChatRequest, type ChatResponse } from "@shared/routes";

const SESSION_STORAGE_KEY = "rag_chat_session_id";

// 1. Hook to manage current session state
export function useSession() {
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [isInitializing, setIsInitializing] = useState(true);

  // Read from local storage on mount
  useEffect(() => {
    const stored = localStorage.getItem(SESSION_STORAGE_KEY);
    if (stored) {
      setSessionId(stored);
    }
    setIsInitializing(false);
  }, []);

  const saveSession = useCallback((id: string) => {
    localStorage.setItem(SESSION_STORAGE_KEY, id);
    setSessionId(id);
  }, []);

  const clearSession = useCallback(() => {
    localStorage.removeItem(SESSION_STORAGE_KEY);
    setSessionId(null);
  }, []);

  return { sessionId, saveSession, clearSession, isInitializing };
}

// 2. Hook to create a new session
export function useCreateSession() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async () => {
      const res = await fetch(api.chat.sessions.create.path, {
        method: api.chat.sessions.create.method,
        headers: { "Content-Type": "application/json" },
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to create session");
      // Use standard parsing if possible, or fallback to json
      return (await res.json()) as ChatSession;
    }
  });
}

// 3. Hook to fetch chat history
export function useChatHistory(sessionId: string | null) {
  return useQuery({
    queryKey: ["chat-history", sessionId],
    queryFn: async () => {
      if (!sessionId) return [];
      const url = buildUrl(api.chat.sessions.history.path, { id: sessionId });
      const res = await fetch(url, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch history");
      return (await res.json()) as ChatMessage[];
    },
    enabled: !!sessionId,
    staleTime: Infinity, // History doesn't change unless we mutate
  });
}

// 4. Hook to send a message
export function useSendMessage() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (data: ChatRequest) => {
      // Validate input using the schema if it's available
      const res = await fetch(api.chat.send.path, {
        method: api.chat.send.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
        credentials: "include",
      });
      
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.message || "Failed to send message");
      }
      return (await res.json()) as ChatResponse;
    },
    onSuccess: (_, variables) => {
      // Invalidate the history to fetch the newly saved user message and assistant reply
      queryClient.invalidateQueries({ queryKey: ["chat-history", variables.sessionId] });
    }
  });
}
