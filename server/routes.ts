import type { Express } from "express";
import type { Server } from "http";
import { storage } from "./storage";
import { api } from "@shared/routes";
import { z } from "zod";
import OpenAI from "openai";
import { buildVectorStore, retrieveRelevantChunks, type VectorStoreEntry } from "./rag/embeddings";

const openai = new OpenAI({
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
});

let vectorStore: VectorStoreEntry[] = [];
let vocabulary: string[] = [];

async function initializeVectorStore() {
  if (vectorStore.length === 0) {
    const result = await buildVectorStore();
    vectorStore = result.store;
    vocabulary = result.vocabulary;
  }
}

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  await initializeVectorStore();

  app.post(api.chat.sessions.create.path, async (req, res) => {
    try {
      const session = await storage.createSession();
      res.status(201).json(session);
    } catch (error) {
      console.error("Error creating session:", error);
      res.status(500).json({ message: "Failed to create session" });
    }
  });

  app.get(api.chat.sessions.history.path, async (req, res) => {
    try {
      const { id } = req.params;
      const messages = await storage.getMessages(id);
      res.json(messages);
    } catch (error) {
      console.error("Error fetching messages:", error);
      res.status(500).json({ message: "Failed to fetch messages" });
    }
  });

  app.post(api.chat.send.path, async (req, res) => {
    try {
      const input = api.chat.send.input.parse(req.body);
      const { sessionId, message } = input;

      const session = await storage.getSession(sessionId);
      if (!session) {
        return res.status(400).json({ message: "Invalid session ID" });
      }

      await storage.createMessage({
        sessionId,
        role: "user",
        content: message,
      });

      const { chunks, scores } = await retrieveRelevantChunks(
        message,
        vectorStore,
        vocabulary,
        3,
        0.2
      );

      console.log(`Retrieved ${chunks.length} chunks with scores:`, scores);

      let reply: string;
      let tokensUsed = 0;

      if (chunks.length === 0) {
        reply = "I don't have enough information in my knowledge base to answer that question. Could you please rephrase or ask something else?";
      } else {
        const history = await storage.getMessages(sessionId);
        const recentHistory = history.slice(-6);

        const contextText = chunks
          .map((chunk, i) => `[${i + 1}] ${chunk.title}\n${chunk.content}`)
          .join("\n\n");

        const systemPrompt = `You are a helpful assistant that answers questions using ONLY the context provided below.

CONTEXT:
${contextText}

RULES:
- Answer using ONLY the information from the context above
- If the context doesn't contain relevant information, say "I don't have enough information to answer that"
- Be concise and accurate
- Do not make up or infer information not present in the context`;

        const messages: OpenAI.Chat.ChatCompletionMessageParam[] = [
          { role: "system", content: systemPrompt },
          ...recentHistory.map((msg) => ({
            role: msg.role as "user" | "assistant",
            content: msg.content,
          })),
        ];

        const completion = await openai.chat.completions.create({
          model: "gpt-5.2",
          messages,
          temperature: 0.2,
          max_completion_tokens: 500,
        });

        reply = completion.choices[0]?.message?.content || "I couldn't generate a response.";
        tokensUsed = completion.usage?.total_tokens || 0;
      }

      await storage.createMessage({
        sessionId,
        role: "assistant",
        content: reply,
      });

      res.json({
        reply,
        tokensUsed,
        retrievedChunks: chunks.length,
      });
    } catch (error) {
      console.error("Error processing chat:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({
          message: error.errors[0].message,
          field: error.errors[0].path.join("."),
        });
      }
      res.status(500).json({ message: "Failed to process message" });
    }
  });

  return httpServer;
}
