import OpenAI from 'openai';
import dotenv from 'dotenv';

dotenv.config();

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface ChatRequest {
  message: string;
  conversationHistory?: ChatMessage[];
}

export interface ChatResponse {
  response: string;
  error?: string;
}

export class ChatService {
  private openai: OpenAI | null = null;

  constructor() {
    const apiKey = process.env.OPENAI_API_KEY;
    if (apiKey) {
      try {
        this.openai = new OpenAI({ apiKey });
      } catch (err) {
        this.openai = null;
      }
    }
  }

  async sendMessage(request: ChatRequest): Promise<ChatResponse> {
    if (!this.openai) {
      return {
        response: '',
        error: 'OpenAI API key is required. Please set OPENAI_API_KEY environment variable.',
      };
    }

    try {
      const messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [];

      // Add conversation history if provided
      if (request.conversationHistory && request.conversationHistory.length > 0) {
        for (const msg of request.conversationHistory) {
          messages.push({
            role: msg.role,
            content: msg.content,
          });
        }
      }

      // Add current user message
      messages.push({
        role: 'user',
        content: request.message,
      });

      const completion = await this.openai.chat.completions.create({
        model: process.env.OPENAI_MODEL || 'gpt-3.5-turbo',
        messages,
        temperature: 0.7,
        max_tokens: 1000,
      });

      const responseContent = completion.choices[0]?.message?.content || '';

      if (!responseContent) {
        return {
          response: '',
          error: 'No response generated from OpenAI',
        };
      }

      return {
        response: responseContent,
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
      return {
        response: '',
        error: `Failed to get chat response: ${errorMessage}`,
      };
    }
  }
}

export const chatService = new ChatService();

