import { ReactNode } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { format } from "date-fns";
import { User, Sparkles, Cpu, Database } from "lucide-react";
import { cn } from "@/lib/utils";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import type { ChatMessage } from "@shared/routes";

interface ChatBubbleProps {
  message: ChatMessage | { role: "user" | "assistant"; content: string; createdAt: Date; isOptimistic?: boolean };
  tokensUsed?: number;
  retrievedChunks?: number;
}

export function ChatBubble({ message, tokensUsed, retrievedChunks }: ChatBubbleProps) {
  const isUser = message.role === "user";
  const isOptimistic = 'isOptimistic' in message && message.isOptimistic;

  return (
    <div
      className={cn(
        "group flex w-full gap-4 py-4 px-4 sm:px-6 md:px-8 animate-in fade-in slide-in-from-bottom-2 duration-300 ease-out",
        isUser ? "justify-end" : "justify-start bg-muted/30"
      )}
    >
      {/* Assistant Avatar */}
      {!isUser && (
        <Avatar className="h-8 w-8 shrink-0 bg-primary text-primary-foreground flex items-center justify-center shadow-sm">
          <Sparkles className="h-4 w-4" />
        </Avatar>
      )}

      <div
        className={cn(
          "flex flex-col gap-2 max-w-3xl",
          isUser ? "items-end" : "items-start w-full"
        )}
      >
        <div className="flex items-center gap-2 text-xs text-muted-foreground px-1">
          <span className="font-medium text-foreground/80">
            {isUser ? "You" : "Assistant"}
          </span>
          <span>•</span>
          <time dateTime={new Date(message.createdAt).toISOString()}>
            {format(new Date(message.createdAt), "h:mm a")}
          </time>
        </div>

        <div
          className={cn(
            "relative px-5 py-3.5 shadow-sm transition-opacity duration-200",
            isOptimistic ? "opacity-70" : "opacity-100",
            isUser
              ? "bg-secondary text-secondary-foreground rounded-2xl rounded-tr-sm"
              : "bg-transparent border border-border/50 rounded-2xl rounded-tl-sm w-full"
          )}
        >
          {isUser ? (
            <div className="whitespace-pre-wrap break-words text-[15px] leading-relaxed">
              {message.content}
            </div>
          ) : (
            <div className="prose-custom break-words text-[15px] max-w-none">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>
                {message.content}
              </ReactMarkdown>
            </div>
          )}
        </div>

        {/* Metadata Badges for Assistant */}
        {!isUser && (tokensUsed || retrievedChunks !== undefined) && (
          <div className="flex flex-wrap gap-2 mt-1 px-1">
            {retrievedChunks !== undefined && retrievedChunks > 0 && (
              <Badge variant="outline" className="text-[10px] h-5 px-1.5 bg-background text-muted-foreground gap-1 font-mono">
                <Database className="h-3 w-3" />
                {retrievedChunks} sources
              </Badge>
            )}
            {tokensUsed && (
              <Badge variant="outline" className="text-[10px] h-5 px-1.5 bg-background text-muted-foreground gap-1 font-mono">
                <Cpu className="h-3 w-3" />
                {tokensUsed} tkns
              </Badge>
            )}
          </div>
        )}
      </div>

      {/* User Avatar */}
      {isUser && (
        <Avatar className="h-8 w-8 shrink-0 bg-secondary border border-border/50 flex items-center justify-center">
          <User className="h-4 w-4 text-secondary-foreground" />
        </Avatar>
      )}
    </div>
  );
}

export function TypingIndicator() {
  return (
    <div className="flex w-full gap-4 py-4 px-4 sm:px-6 md:px-8 justify-start bg-muted/30 animate-in fade-in duration-300">
      <Avatar className="h-8 w-8 shrink-0 bg-primary text-primary-foreground flex items-center justify-center shadow-sm">
        <Sparkles className="h-4 w-4" />
      </Avatar>
      <div className="flex flex-col items-start gap-2">
        <div className="flex items-center gap-2 text-xs text-muted-foreground px-1">
          <span className="font-medium text-foreground/80">Assistant</span>
        </div>
        <div className="px-5 py-4 border border-border/50 rounded-2xl rounded-tl-sm bg-transparent flex items-center gap-1.5">
          <span className="typing-dot"></span>
          <span className="typing-dot"></span>
          <span className="typing-dot"></span>
        </div>
      </div>
    </div>
  );
}
