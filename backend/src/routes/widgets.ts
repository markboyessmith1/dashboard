import { Router } from 'express';
import { authenticateToken } from '../middlewares/auth';
import { widgetService } from '../services/widgetService';
import { newsSummaryService } from '../services/newsSummaryService';
import type { NewsStory } from '../services/googleNewsService';

const router = Router();

// GET /api/widgets - List all widgets
// Supports query parameter ?dashboard=home or ?dashboard=ai
router.get('/', authenticateToken, async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const userId = req.user.id;
    const dashboardName = req.query.dashboard as string | undefined;
    const authHeader = req.headers.authorization;
    const accessToken = authHeader?.substring(7) || '';
    
    let widgets;
    if (dashboardName) {
      widgets = await widgetService.getWidgetsByDashboard(userId, dashboardName, accessToken);
    } else {
      widgets = await widgetService.getAllWidgets(userId, accessToken);
    }
    
    res.json(widgets);
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to fetch widgets' });
  }
});

// GET /api/widgets/:id - Get widget by ID
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const userId = req.user.id;
    const authHeader = req.headers.authorization;
    const accessToken = authHeader?.substring(7) || '';
    
    const widget = await widgetService.getWidgetById(req.params.id, userId, accessToken);
    if (!widget) {
      return res.status(404).json({ error: 'Widget not found' });
    }
    res.json(widget);
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to fetch widget' });
  }
});

// POST /api/widgets - Create widget
router.post('/', authenticateToken, async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const userId = req.user.id;
    const authHeader = req.headers.authorization;
    const accessToken = authHeader?.substring(7) || '';
    
    const widget = await widgetService.createWidget(req.body, userId, accessToken);
    res.status(201).json(widget);
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : 'Failed to create widget' });
  }
});

// PUT /api/widgets/:id - Update widget
router.put('/:id', authenticateToken, async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const userId = req.user.id;
    const authHeader = req.headers.authorization;
    const accessToken = authHeader?.substring(7) || '';
    
    const widget = await widgetService.updateWidget(req.params.id, req.body, userId, accessToken);
    if (!widget) {
      return res.status(404).json({ error: 'Widget not found' });
    }
    res.json(widget);
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : 'Failed to update widget' });
  }
});

// DELETE /api/widgets/:id - Delete widget
router.delete('/:id', authenticateToken, async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const userId = req.user.id;
    const authHeader = req.headers.authorization;
    const accessToken = authHeader?.substring(7) || '';
    
    const deleted = await widgetService.deleteWidget(req.params.id, userId, accessToken);
    if (!deleted) {
      return res.status(404).json({ error: 'Widget not found' });
    }
    res.status(204).send();
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to delete widget' });
  }
});

// GET /api/widgets/:id/data - Fetch widget data
router.get('/:id/data', authenticateToken, async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const userId = req.user.id;
    const authHeader = req.headers.authorization;
    const accessToken = authHeader?.substring(7) || '';
    
    const data = await widgetService.getWidgetData(req.params.id, userId, accessToken);
    res.json(data);
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Failed to fetch widget data';
    
    // Configuration errors (missing API keys/tokens) should return 400, not 500
    const isConfigurationError = 
      errorMessage.includes('API key is required') ||
      errorMessage.includes('API token is required') ||
      errorMessage.includes('is required');
    
    const statusCode = isConfigurationError ? 400 : 500;
    res.status(statusCode);
    res.json({ error: errorMessage });
  }
});

// POST /api/widgets/:id/tasks - Create a task for a Todoist widget
router.post('/:id/tasks', authenticateToken, async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const userId = req.user.id;
    const authHeader = req.headers.authorization;
    const accessToken = authHeader?.substring(7) || '';
    const { content, due, priority, projectId } = req.body;
    if (!content) {
      return res.status(400).json({ error: 'Task content is required' });
    }
    const task = await widgetService.createTodoistTask(req.params.id, content, userId, accessToken, { due, priority, projectId });
    res.status(201).json(task);
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : 'Failed to create task' });
  }
});

// POST /api/widgets/:id/tasks/:taskId/toggle - Toggle task completion for a Todoist widget
router.post('/:id/tasks/:taskId/toggle', authenticateToken, async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const userId = req.user.id;
    const authHeader = req.headers.authorization;
    const accessToken = authHeader?.substring(7) || '';
    const { completed } = req.body;
    if (typeof completed !== 'boolean') {
      return res.status(400).json({ error: 'Completed status (boolean) is required' });
    }
    const task = await widgetService.toggleTodoistTaskCompletion(req.params.id, req.params.taskId, completed, userId, accessToken);
    res.json(task);
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : 'Failed to toggle task completion' });
  }
});

// PATCH /api/widgets/:id/tasks/:taskId/priority - Update task priority for a Todoist widget
router.patch('/:id/tasks/:taskId/priority', authenticateToken, async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const userId = req.user.id;
    const authHeader = req.headers.authorization;
    const accessToken = authHeader?.substring(7) || '';
    const { priority } = req.body;
    if (typeof priority !== 'number' || priority < 1 || priority > 4) {
      return res.status(400).json({ error: 'Priority must be a number between 1 and 4' });
    }
    const task = await widgetService.updateTodoistTaskPriority(req.params.id, req.params.taskId, priority, userId, accessToken);
    res.json(task);
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : 'Failed to update task priority' });
  }
});

// POST /api/widgets/:id/tasks/reorder - Reorder tasks for a Todoist widget
router.post('/:id/tasks/reorder', authenticateToken, async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const userId = req.user.id;
    const authHeader = req.headers.authorization;
    const accessToken = authHeader?.substring(7) || '';
    const { taskIds } = req.body;
    if (!Array.isArray(taskIds) || taskIds.length === 0) {
      return res.status(400).json({ error: 'taskIds must be a non-empty array' });
    }
    const success = await widgetService.reorderTodoistTasks(req.params.id, taskIds, userId, accessToken);
    res.json({ success });
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : 'Failed to reorder tasks' });
  }
});

// POST /api/widgets/:id/events - Create a calendar event for a Google Calendar widget
router.post('/:id/events', authenticateToken, async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const userId = req.user.id;
    const authHeader = req.headers.authorization;
    const accessToken = authHeader?.substring(7) || '';
    const { summary, description, start, end, location, attendees, accountId, calendarId } = req.body;
    if (!summary) {
      return res.status(400).json({ error: 'Event summary is required' });
    }
    const event = await widgetService.createCalendarEvent(req.params.id, {
      summary,
      description,
      start,
      end,
      location,
      attendees,
    }, userId, accessToken, accountId, calendarId);
    res.status(201).json(event);
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : 'Failed to create calendar event' });
  }
});

// PUT /api/widgets/:id/events/:eventId - Update a calendar event for a Google Calendar widget
router.put('/:id/events/:eventId', authenticateToken, async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const userId = req.user.id;
    const authHeader = req.headers.authorization;
    const accessToken = authHeader?.substring(7) || '';
    const { summary, description, start, end, location, attendees } = req.body;
    const event = await widgetService.updateCalendarEvent(req.params.id, req.params.eventId, {
      summary,
      description,
      start,
      end,
      location,
      attendees,
    }, userId, accessToken);
    res.json(event);
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : 'Failed to update calendar event' });
  }
});

// DELETE /api/widgets/:id/events/:eventId - Delete a calendar event for a Google Calendar widget
router.delete('/:id/events/:eventId', authenticateToken, async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const userId = req.user.id;
    const authHeader = req.headers.authorization;
    const accessToken = authHeader?.substring(7) || '';
    await widgetService.deleteCalendarEvent(req.params.id, req.params.eventId, userId, accessToken);
    res.status(204).send();
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : 'Failed to delete calendar event' });
  }
});

// GET /api/widgets/:id/calendars - List available calendars for a Google Calendar widget
router.get('/:id/calendars', authenticateToken, async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const userId = req.user.id;
    const authHeader = req.headers.authorization;
    const accessToken = authHeader?.substring(7) || '';
    const calendars = await widgetService.listGoogleCalendars(req.params.id, userId, accessToken);
    res.json(calendars);
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : 'Failed to list calendars' });
  }
});

// POST /api/widgets/:id/calendars/add - Add a calendar by email for a Google Calendar widget
router.post('/:id/calendars/add', authenticateToken, async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const userId = req.user.id;
    const authHeader = req.headers.authorization;
    const accessToken = authHeader?.substring(7) || '';
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ error: 'Email is required' });
    }
    const result = await widgetService.addCalendarByEmail(req.params.id, email, userId, accessToken);
    res.json(result);
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : 'Failed to add calendar' });
  }
});

// GET /api/widgets/:id/accounts - List calendar accounts for a widget
router.get('/:id/accounts', authenticateToken, async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const userId = req.user.id;
    const authHeader = req.headers.authorization;
    const accessToken = authHeader?.substring(7) || '';
    const accounts = await widgetService.listCalendarAccounts(req.params.id, userId, accessToken);
    // Don't return passwords
    const sanitizedAccounts = accounts.map(acc => ({
      id: acc.id,
      type: acc.type,
      email: acc.email,
      calendarIds: acc.calendarIds,
      // Don't include accessToken, refreshToken, or appSpecificPassword
    }));
    res.json(sanitizedAccounts);
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : 'Failed to list accounts' });
  }
});

// POST /api/widgets/:id/accounts - Add a calendar account
router.post('/:id/accounts', authenticateToken, async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const userId = req.user.id;
    const authHeader = req.headers.authorization;
    const accessToken = authHeader?.substring(7) || '';
    const account = req.body;
    
    // Validate account type
    if (!account.type || !['google', 'icloud'].includes(account.type)) {
      return res.status(400).json({ 
        error: 'Account type must be either "google" or "icloud"' 
      });
    }
    
    const addedAccount = await widgetService.addCalendarAccount(req.params.id, account, userId, accessToken);
    // Don't return password
    res.json({
      id: addedAccount.id,
      type: addedAccount.type,
      email: addedAccount.email,
      calendarIds: addedAccount.calendarIds,
    });
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : 'Failed to add account' });
  }
});

// DELETE /api/widgets/:id/accounts/:accountId - Remove a calendar account
router.delete('/:id/accounts/:accountId', authenticateToken, async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const userId = req.user.id;
    const authHeader = req.headers.authorization;
    const accessToken = authHeader?.substring(7) || '';
    await widgetService.removeCalendarAccount(req.params.id, req.params.accountId, userId, accessToken);
    res.status(204).send();
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : 'Failed to remove account' });
  }
});

// GET /api/widgets/:id/accounts/:accountId/calendars - List calendars for an account (Google or iCloud)
router.get('/:id/accounts/:accountId/calendars', authenticateToken, async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const userId = req.user.id;
    const authHeader = req.headers.authorization;
    const accessToken = authHeader?.substring(7) || '';
    const calendars = await widgetService.listAccountCalendars(req.params.id, req.params.accountId, userId, accessToken);
    res.json(calendars);
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : 'Failed to list calendars' });
  }
});

// PUT /api/widgets/:id/accounts/:accountId - Update account calendarIds
router.put('/:id/accounts/:accountId', authenticateToken, async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const userId = req.user.id;
    const authHeader = req.headers.authorization;
    const accessToken = authHeader?.substring(7) || '';
    const { calendarIds } = req.body;
    if (!Array.isArray(calendarIds)) {
      return res.status(400).json({ error: 'calendarIds must be an array' });
    }
    const account = await widgetService.updateAccountCalendarIds(req.params.id, req.params.accountId, calendarIds, userId, accessToken);
    // Don't return password
    res.json({
      id: account.id,
      type: account.type,
      email: account.email,
      calendarIds: account.calendarIds,
    });
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : 'Failed to update account' });
  }
});

// POST /api/widgets/:id/pages - Create a Notion page
router.post('/:id/pages', authenticateToken, async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const userId = req.user.id;
    const authHeader = req.headers.authorization;
    const accessToken = authHeader?.substring(7) || '';
    const { parentPageId } = req.body;
    const page = await widgetService.createNotionPage(req.params.id, userId, accessToken, parentPageId);
    res.status(201).json(page);
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : 'Failed to create page' });
  }
});

// POST /api/widgets/:id/news-summary - Generate AI summary for news category
router.post('/:id/news-summary', authenticateToken, async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const userId = req.user.id;
    const authHeader = req.headers.authorization;
    const accessToken = authHeader?.substring(7) || '';
    const { category } = req.body;
    
    if (!category || typeof category !== 'string') {
      return res.status(400).json({ error: 'Category is required' });
    }

    // Get widget to verify it's a news widget
    const widget = await widgetService.getWidgetById(req.params.id, userId, accessToken);
    if (!widget) {
      return res.status(404).json({ error: 'Widget not found' });
    }

    if (widget.type !== 'googlenews') {
      return res.status(400).json({ error: 'Widget is not a Google News widget' });
    }

    // Fetch widget data (news stories)
    const widgetData = await widgetService.getWidgetData(req.params.id, userId, accessToken);
    
    if (!widgetData || !Array.isArray(widgetData)) {
      return res.status(500).json({ error: 'Failed to fetch news data' });
    }

    // Filter stories by category (case-insensitive)
    const categoryStories = (widgetData as NewsStory[]).filter(story =>
      story.topic.toLowerCase() === category.toLowerCase()
    );

    // Generate summary
    const summaryResult = await newsSummaryService.generateSummary({
      category,
      stories: categoryStories,
    });

    if (summaryResult.error) {
      return res.status(500).json({ 
        summary: '',
        error: summaryResult.error 
      });
    }

    res.json({ summary: summaryResult.summary });
  } catch (error) {
    res.status(500).json({ 
      summary: '',
      error: error instanceof Error ? error.message : 'Failed to generate summary' 
    });
  }
});

export default router;

