import { useState, useRef, useEffect } from "react";
import TextareaAutosize from "react-textarea-autosize";
import { ArrowUp, StopCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface ChatInputProps {
  onSend: (message: string) => void;
  isLoading: boolean;
  disabled?: boolean;
}

export function ChatInput({ onSend, isLoading, disabled }: ChatInputProps) {
  const [input, setInput] = useState("");
  const formRef = useRef<HTMLFormElement>(null);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (input.trim() && !isLoading && !disabled) {
        onSend(input.trim());
        setInput("");
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (input.trim() && !isLoading && !disabled) {
      onSend(input.trim());
      setInput("");
    }
  };

  return (
    <div className="relative w-full max-w-4xl mx-auto px-4 pb-6 pt-2">
      {/* Subtle fade above input */}
      <div className="absolute -top-10 left-0 right-0 h-10 bg-gradient-to-t from-background to-transparent pointer-events-none" />
      
      <form
        ref={formRef}
        onSubmit={handleSubmit}
        className={cn(
          "relative flex items-end w-full rounded-2xl border border-border/50 bg-background/80 backdrop-blur-xl shadow-lg shadow-black/5 ring-offset-background transition-all duration-200 focus-within:ring-2 focus-within:ring-ring/20 focus-within:border-primary/50",
          disabled && "opacity-50 cursor-not-allowed"
        )}
      >
        <TextareaAutosize
          autoFocus
          rows={1}
          maxRows={6}
          placeholder="Ask the RAG assistant anything..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          disabled={disabled || isLoading}
          className="flex-1 max-h-[200px] w-full resize-none bg-transparent px-5 py-4 text-[15px] placeholder:text-muted-foreground/70 focus:outline-none disabled:cursor-not-allowed"
        />
        
        <div className="absolute right-3 bottom-3 flex items-center">
          <Button
            type="submit"
            size="icon"
            disabled={!input.trim() || isLoading || disabled}
            className={cn(
              "h-8 w-8 rounded-xl transition-all duration-200 ease-out",
              input.trim() && !isLoading && !disabled
                ? "bg-primary text-primary-foreground shadow-md hover:scale-105 active:scale-95"
                : "bg-muted text-muted-foreground hover:bg-muted"
            )}
          >
            {isLoading ? (
              <StopCircle className="h-4 w-4 animate-pulse" />
            ) : (
              <ArrowUp className="h-4 w-4 stroke-[2.5]" />
            )}
            <span className="sr-only">Send message</span>
          </Button>
        </div>
      </form>
      <div className="text-center mt-2">
        <span className="text-[11px] text-muted-foreground/60 font-medium tracking-wide">
          AI can make mistakes. Verify important information.
        </span>
      </div>
    </div>
  );
}
