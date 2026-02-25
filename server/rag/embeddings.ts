import fs from "fs/promises";
import path from "path";

export interface DocumentChunk {
  id: string;
  title: string;
  content: string;
}

export interface VectorStoreEntry {
  id: string;
  title: string;
  content: string;
  vector: number[];
  terms: Map<string, number>;
}

const CHUNK_SIZE = 400;
const CHUNK_OVERLAP = 50;

const STOP_WORDS = new Set([
  "a", "an", "and", "are", "as", "at", "be", "by", "for", "from",
  "has", "he", "in", "is", "it", "its", "of", "on", "that", "the",
  "to", "was", "will", "with", "you", "your", "this", "they", "can"
]);

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\w\s]/g, " ")
    .split(/\s+/)
    .filter((word) => word.length > 2 && !STOP_WORDS.has(word));
}

function computeTfIdf(docs: DocumentChunk[]): Map<string, Map<string, number>> {
  const docTerms = new Map<string, Map<string, number>>();
  const docFreq = new Map<string, number>();
  
  for (const doc of docs) {
    const terms = tokenize(doc.content + " " + doc.title);
    const termFreq = new Map<string, number>();
    
    for (const term of terms) {
      termFreq.set(term, (termFreq.get(term) || 0) + 1);
    }
    
    for (const term of termFreq.keys()) {
      docFreq.set(term, (docFreq.get(term) || 0) + 1);
    }
    
    docTerms.set(doc.id, termFreq);
  }
  
  const tfidf = new Map<string, Map<string, number>>();
  const numDocs = docs.length;
  
  for (const [docId, termFreq] of docTerms) {
    const tfidfScores = new Map<string, number>();
    
    for (const [term, freq] of termFreq) {
      const tf = freq / Math.max(...termFreq.values());
      const idf = Math.log(numDocs / (docFreq.get(term) || 1));
      tfidfScores.set(term, tf * idf);
    }
    
    tfidf.set(docId, tfidfScores);
  }
  
  return tfidf;
}

function termsToVector(terms: Map<string, number>, vocabulary: string[]): number[] {
  const vector = new Array(vocabulary.length).fill(0);
  
  for (let i = 0; i < vocabulary.length; i++) {
    vector[i] = terms.get(vocabulary[i]) || 0;
  }
  
  return vector;
}

export function chunkText(text: string, maxWords: number = CHUNK_SIZE, overlap: number = CHUNK_OVERLAP): string[] {
  const words = text.split(/\s+/);
  const chunks: string[] = [];
  
  for (let i = 0; i < words.length; i += maxWords - overlap) {
    const chunk = words.slice(i, i + maxWords).join(' ');
    if (chunk.trim()) {
      chunks.push(chunk);
    }
  }
  
  return chunks.length > 0 ? chunks : [text];
}

export function cosineSimilarity(vecA: number[], vecB: number[]): number {
  let dotProduct = 0;
  let normA = 0;
  let normB = 0;
  
  for (let i = 0; i < vecA.length; i++) {
    dotProduct += vecA[i] * vecB[i];
    normA += vecA[i] * vecA[i];
    normB += vecB[i] * vecB[i];
  }
  
  if (normA === 0 || normB === 0) return 0;
  
  return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
}

export async function buildVectorStore(): Promise<{ store: VectorStoreEntry[]; vocabulary: string[] }> {
  const docsPath = path.join(process.cwd(), "server", "data", "docs.json");
  const vectorStorePath = path.join(process.cwd(), "server", "data", "vector_store.json");
  
  try {
    const existingStore = await fs.readFile(vectorStorePath, "utf-8");
    console.log("Vector store already exists, loading from file");
    const data = JSON.parse(existingStore);
    return {
      store: data.store.map((entry: any) => ({
        ...entry,
        terms: new Map(Object.entries(entry.terms)),
      })),
      vocabulary: data.vocabulary,
    };
  } catch {
    console.log("Building vector store from documents...");
  }
  
  const docsContent = await fs.readFile(docsPath, "utf-8");
  const docs: DocumentChunk[] = JSON.parse(docsContent);
  
  const allChunks: DocumentChunk[] = [];
  
  for (const doc of docs) {
    const chunks = chunkText(doc.content);
    
    for (let i = 0; i < chunks.length; i++) {
      allChunks.push({
        id: `${doc.id}_chunk_${i}`,
        title: doc.title,
        content: chunks[i],
      });
    }
  }
  
  const tfidf = computeTfIdf(allChunks);
  
  const allTerms = new Set<string>();
  for (const terms of tfidf.values()) {
    for (const term of terms.keys()) {
      allTerms.add(term);
    }
  }
  const vocabulary = Array.from(allTerms).sort();
  
  const vectorStore: VectorStoreEntry[] = allChunks.map((chunk) => {
    const terms = tfidf.get(chunk.id)!;
    const vector = termsToVector(terms, vocabulary);
    
    return {
      id: chunk.id,
      title: chunk.title,
      content: chunk.content,
      vector,
      terms,
    };
  });
  
  await fs.writeFile(
    vectorStorePath,
    JSON.stringify({
      store: vectorStore.map((entry) => ({
        ...entry,
        terms: Object.fromEntries(entry.terms),
      })),
      vocabulary,
    }, null, 2)
  );
  
  console.log(`Vector store built with ${vectorStore.length} chunks`);
  
  return { store: vectorStore, vocabulary };
}

export async function retrieveRelevantChunks(
  query: string,
  vectorStore: VectorStoreEntry[],
  vocabulary: string[],
  topK: number = 3,
  threshold: number = 0.2
): Promise<{ chunks: VectorStoreEntry[]; scores: number[] }> {
  const queryTerms = tokenize(query);
  const queryTermFreq = new Map<string, number>();
  
  for (const term of queryTerms) {
    queryTermFreq.set(term, (queryTermFreq.get(term) || 0) + 1);
  }
  
  const queryVector = termsToVector(queryTermFreq, vocabulary);
  
  const results = vectorStore.map((entry) => ({
    entry,
    score: cosineSimilarity(queryVector, entry.vector),
  }));
  
  results.sort((a, b) => b.score - a.score);
  
  const relevantResults = results.filter((r) => r.score >= threshold).slice(0, topK);
  
  return {
    chunks: relevantResults.map((r) => r.entry),
    scores: relevantResults.map((r) => r.score),
  };
}
