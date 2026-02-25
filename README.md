Production-Grade RAG Chat Assistant 

This project is a full-stack AI chat application built using the RAG (Retrieval-Augmented Generation) approach.

Instead of directly generating answers like a normal chatbot, this system first searches its own knowledge base, finds the most relevant information, and then generates a response strictly based on that information.

So the flow is simple:

👉 Search
👉 Retrieve
👉 Generate
👉 If not found → Admit it

This makes the system reliable and reduces hallucinations.

🏗️ Overall Architecture (Explained Simply)

The system has three main layers:

1. Frontend (React + TypeScript)

This is what users see.

It:

Provides a clean chat interface

Displays message history

Renders responses in Markdown format

Shows loading indicators while generating responses

Stores session ID in localStorage

In simple words:
This is the UI layer where users interact with the system.

2. Backend (Express + TypeScript)

This is the core logic layer.

It:

Handles REST API requests

Implements the RAG workflow

Performs similarity search

Constructs the AI prompt

Connects to OpenAI via Replit AI Integration

Stores chat history in PostgreSQL

This is where the actual intelligence happens.

3. Database (PostgreSQL)

The database stores:

chat_sessions → Each user conversation

chat_messages → Individual messages (user/assistant)

This ensures:

Conversation persistence

Production-level reliability

Not just temporary memory

🧠 How the RAG System Works (Step-by-Step)

Let’s understand what happens when a user asks a question.

Step 1: Document Preparation (Chunking)

All knowledge is stored in:

server/data/docs.json

Each document is:

Split into 300–500 word chunks

50-word overlap added between chunks

Why overlap?

Because we don’t want to lose context if important information lies between two sections.

Each chunk gets converted into a vector representation.

Step 2: Vectorization using TF-IDF

Since Replit AI Integrations doesn’t support embedding APIs, we use TF-IDF.

What is TF-IDF?

TF (Term Frequency) → How often a word appears in a document

IDF (Inverse Document Frequency) → How rare that word is overall

TF-IDF Score = TF × IDF

It assigns higher weight to:

Words that are important in a specific chunk

But not common everywhere

This converts both:

User question

Document chunks

into numerical vectors.

Step 3: Similarity Search (Cosine Similarity)

Now the system compares:

User Question Vector
vs
All Document Vectors

Using cosine similarity:

similarity(A, B) = (A · B) / (||A|| × ||B||)

Range:

1 = Perfect match

0 = No relation

We:

Select top 3 chunks

Only if similarity > 0.2

If nothing crosses that threshold, we don’t generate an answer.

This prevents hallucination.

Step 4: Prompt Construction

Instead of asking the AI directly, we construct a strict system prompt.

It tells the model:

Answer using ONLY provided context

If not found → say “I don’t have enough information”

Do not assume or infer anything

Be concise and accurate

Then we inject the retrieved chunks into the prompt.

This ensures grounded responses.

Step 5: LLM Generation

We use:

GPT-5.2 via Replit AI Integration

Temperature = 0.2 (low creativity, high accuracy)

Max tokens = 500

Low temperature ensures:

Stable answers

Less randomness

More factual responses

We also include the last 3 conversation pairs for context continuity.

Step 6: Fallback Mechanism

If no relevant chunk is found:

The system replies:

“I don’t have enough information in my knowledge base to answer that question.”

This protects against fake answers and builds user trust.

📊 Why TF-IDF + Cosine Similarity?

Normal keyword search fails for semantic queries.

Example:

User asks:
“How do I avoid fake answers?”

Even if the document says:
“How to prevent hallucinations”

TF-IDF can recognize related meaning between:

avoid / prevent

fake answers / hallucinations

Cosine similarity measures how close their meanings are.

🔒 How Hallucinations Are Prevented

We implemented multiple safeguards:

Similarity threshold (0.2 minimum)

Strict system prompt instructions

Low temperature setting

Fallback refusal message

Logging similarity scores

Limited conversation memory (last 3 pairs)

So the assistant never invents unknown information.

🔌 API Overview (Simple Explanation)
POST /api/sessions

Creates a new chat session.

GET /api/sessions/:id/messages

Returns conversation history.

POST /api/chat

Takes:

sessionId

user message

Returns:

AI reply

tokens used

number of retrieved chunks

This also helps monitor cost.

📈 Production-Level Features

This is not just a demo. It includes:

PostgreSQL persistent storage

Error handling with proper status codes

Token monitoring

Vector caching

TypeScript type safety

Zod schema validation

Clean API contracts

Session-based conversation memory

🧪 How to Test It

Ask:

“What is RAG?”

“How do embeddings work?”

“What is chunking?”

Ask unrelated question:

“What is the weather today?”

The system should refuse and show fallback message.

🚀 Deployment

The application can be published directly on Replit.

Once deployed:

Backend

Database

AI integration

All are automatically configured.

🌍 Technologies Used

Frontend:
React, TypeScript, TanStack Query, Shadcn UI

Backend:
Express, TypeScript, Drizzle ORM

Database:
PostgreSQL

AI:
GPT-5.2 via Replit

Vectorization:
Custom TF-IDF

Validation:
Zod

🎯 One-Line Summary (For Interview)

“This project is a production-ready RAG-based AI chat assistant that retrieves relevant knowledge using TF-IDF similarity search before generating grounded responses with OpenAI, preventing hallucinations.”