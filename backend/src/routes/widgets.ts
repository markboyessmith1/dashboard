import { Router } from 'express';
import { widgetService } from '../services/widgetService';

const router = Router();

// GET /api/widgets - List all widgets
router.get('/', async (req, res) => {
  try {
    const widgets = await widgetService.getAllWidgets();
    res.json(widgets);
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to fetch widgets' });
  }
});

// GET /api/widgets/:id - Get widget by ID
router.get('/:id', async (req, res) => {
  try {
    const widget = await widgetService.getWidgetById(req.params.id);
    if (!widget) {
      return res.status(404).json({ error: 'Widget not found' });
    }
    res.json(widget);
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to fetch widget' });
  }
});

// POST /api/widgets - Create widget
router.post('/', async (req, res) => {
  try {
    const widget = await widgetService.createWidget(req.body);
    res.status(201).json(widget);
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : 'Failed to create widget' });
  }
});

// PUT /api/widgets/:id - Update widget
router.put('/:id', async (req, res) => {
  try {
    const widget = await widgetService.updateWidget(req.params.id, req.body);
    if (!widget) {
      return res.status(404).json({ error: 'Widget not found' });
    }
    res.json(widget);
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : 'Failed to update widget' });
  }
});

// DELETE /api/widgets/:id - Delete widget
router.delete('/:id', async (req, res) => {
  try {
    const deleted = await widgetService.deleteWidget(req.params.id);
    if (!deleted) {
      return res.status(404).json({ error: 'Widget not found' });
    }
    res.status(204).send();
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to delete widget' });
  }
});

// GET /api/widgets/:id/data - Fetch widget data
router.get('/:id/data', async (req, res) => {
  try {
    const data = await widgetService.getWidgetData(req.params.id);
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to fetch widget data' });
  }
});

export default router;

