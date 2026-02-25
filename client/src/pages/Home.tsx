import { useEffect, useRef, useState } from "react";
import { PlusCircle, Loader2, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { useSession, useCreateSession, useChatHistory, useSendMessage } from "@/hooks/use-chat";
import { ChatBubble, TypingIndicator } from "@/components/chat/ChatBubble";
import { ChatInput } from "@/components/chat/ChatInput";
import type { ChatMessage, ChatResponse } from "@shared/routes";

export default function Home() {
  const { toast } = useToast();
  const bottomRef = useRef<HTMLDivElement>(null);
  
  // Custom hook for session state
  const { sessionId, saveSession, clearSession, isInitializing } = useSession();
  
  // Mutations and Queries
  const createSession = useCreateSession();
  const { data: history = [], isLoading: isLoadingHistory, isError: isHistoryError } = useChatHistory(sessionId);
  const sendMessage = useSendMessage();

  // Local state for optimistic UI updates before invalidation hits
  const [optimisticMessages, setOptimisticMessages] = useState<{ role: "user" | "assistant"; content: string; createdAt: Date; isOptimistic?: boolean }[]>([]);
  // Store the latest response metadata to attach to the newest assistant message
  const [latestMetadata, setLatestMetadata] = useState<{ tokensUsed?: number, retrievedChunks?: number } | null>(null);

  // Auto-scroll
  const scrollToBottom = () => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [history, optimisticMessages, sendMessage.isPending]);

  // Session Initialization
  useEffect(() => {
    if (!isInitializing && !sessionId && !createSession.isPending) {
      handleNewChat();
    }
  }, [sessionId, isInitializing]);

  const handleNewChat = async () => {
    clearSession();
    setOptimisticMessages([]);
    setLatestMetadata(null);
    try {
      const session = await createSession.mutateAsync();
      saveSession(session.id);
    } catch (error) {
      toast({
        title: "Error starting session",
        description: "Could not connect to the server. Please try again.",
        variant: "destructive",
      });
    }
  };

  const handleSendMessage = async (content: string) => {
    if (!sessionId) return;

    // Optimistically add user message
    setOptimisticMessages([{ role: "user", content, createdAt: new Date(), isOptimistic: true }]);
    setLatestMetadata(null);

    try {
      const response = await sendMessage.mutateAsync({ sessionId, message: content });
      
      // We clear optimistic messages once the mutation succeeds because the query invalidation
      // will fetch the real history containing both the user message and assistant reply.
      setOptimisticMessages([]);
      
      // Save metadata to apply to the latest message when history refetches
      if (response.tokensUsed || response.retrievedChunks !== undefined) {
        setLatestMetadata({
          tokensUsed: response.tokensUsed,
          retrievedChunks: response.retrievedChunks
        });
      }
    } catch (error: any) {
      toast({
        title: "Message failed",
        description: error.message || "Failed to send message",
        variant: "destructive",
      });
      // Remove optimistic message on failure
      setOptimisticMessages([]);
    }
  };

  // Render States
  if (isInitializing || (createSession.isPending && !sessionId)) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4 text-muted-foreground animate-pulse">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-sm font-medium">Initializing connection...</p>
        </div>
      </div>
    );
  }

  // Combine real history with optimistic messages for smooth UX
  const displayMessages = [...history, ...optimisticMessages];
  const isChatEmpty = displayMessages.length === 0 && !sendMessage.isPending;

  return (
    <div className="flex flex-col h-screen bg-background overflow-hidden selection:bg-primary/10">
      {/* Header */}
      <header className="flex-none h-14 border-b bg-background/80 backdrop-blur-md z-10 flex items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-2">
          <div className="bg-primary text-primary-foreground p-1.5 rounded-lg shadow-sm">
            <Search className="h-4 w-4" />
          </div>
          <h1 className="font-semibold text-[15px] tracking-tight">RAG Assistant</h1>
        </div>
        <Button 
          variant="outline" 
          size="sm" 
          onClick={handleNewChat}
          disabled={createSession.isPending}
          className="h-8 gap-1.5 rounded-full text-xs font-medium hover:bg-secondary hover:text-secondary-foreground transition-all"
        >
          <PlusCircle className="h-3.5 w-3.5" />
          New Chat
        </Button>
      </header>

      {/* Main Chat Area */}
      <main className="flex-1 overflow-y-auto relative scroll-smooth">
        {isHistoryError && (
          <div className="absolute inset-0 flex items-center justify-center bg-background/50 backdrop-blur-sm z-10">
            <div className="bg-destructive/10 text-destructive px-4 py-3 rounded-xl text-sm font-medium flex items-center gap-2">
              Failed to load chat history. <Button variant="link" onClick={() => window.location.reload()} className="h-auto p-0 text-destructive underline">Reload</Button>
            </div>
          </div>
        )}

        {isChatEmpty ? (
          <div className="h-full flex flex-col items-center justify-center px-4 animate-in fade-in duration-700 slide-in-from-bottom-4">
            <div className="bg-secondary/50 p-4 rounded-3xl mb-6 shadow-sm ring-1 ring-border/50">
              <Search className="h-8 w-8 text-primary" />
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-foreground mb-2 text-center">How can I help you today?</h2>
            <p className="text-muted-foreground text-center max-w-md text-sm leading-relaxed">
              I am connected to your knowledge base. Ask me questions and I'll synthesize answers using retrieved documents.
            </p>
          </div>
        ) : (
          <div className="max-w-4xl mx-auto pb-4 pt-4">
            {displayMessages.map((msg, idx) => {
              // Apply metadata to the very last assistant message if it matches
              const isLastAssistant = !msg.isOptimistic && msg.role === 'assistant' && idx === displayMessages.length - 1;
              return (
                <ChatBubble 
                  key={'id' in msg ? msg.id : `opt-${idx}`} 
                  message={msg} 
                  tokensUsed={isLastAssistant ? latestMetadata?.tokensUsed : undefined}
                  retrievedChunks={isLastAssistant ? latestMetadata?.retrievedChunks : undefined}
                />
              );
            })}
            
            {sendMessage.isPending && <TypingIndicator />}
            
            {/* Invisible div for auto-scrolling */}
            <div ref={bottomRef} className="h-px w-full" />
          </div>
        )}
      </main>

      {/* Input Area */}
      <div className="flex-none bg-background z-20">
        <ChatInput 
          onSend={handleSendMessage} 
          isLoading={sendMessage.isPending || createSession.isPending} 
          disabled={!sessionId || isHistoryError}
        />
      </div>
    </div>
  );
}
