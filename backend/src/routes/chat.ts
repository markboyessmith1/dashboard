import { Router } from 'express';
import { chatService } from '../services/chatService';
import type { ChatRequest } from '../services/chatService';

const router = Router();

// POST /api/chat - Send message and get AI response
router.post('/', async (req, res) => {
  try {
    const { message, conversationHistory } = req.body as ChatRequest;

    if (!message || typeof message !== 'string' || message.trim().length === 0) {
      return res.status(400).json({ error: 'Message is required and must be a non-empty string' });
    }

    // Validate conversation history if provided
    if (conversationHistory && !Array.isArray(conversationHistory)) {
      return res.status(400).json({ error: 'Conversation history must be an array' });
    }

    const result = await chatService.sendMessage({
      message: message.trim(),
      conversationHistory,
    });

    if (result.error) {
      return res.status(500).json({ error: result.error });
    }

    res.json({ response: result.response });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to process chat message' });
  }
});

export default router;

