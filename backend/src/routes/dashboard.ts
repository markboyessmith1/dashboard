import { Router } from 'express';
import { authenticateToken } from '../middlewares/auth';
import { dashboardService } from '../services/dashboardService';

const router = Router();

// GET /api/dashboard - Get dashboard layout
// Supports query parameter ?name=home or ?name=ai
router.get('/', authenticateToken, async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const userId = req.user.id;
    const dashboardName = req.query.name as string | undefined;
    const authHeader = req.headers.authorization;
    const accessToken = authHeader?.substring(7) || ''; // Remove 'Bearer ' prefix
    
    const dashboard = await dashboardService.getDashboard(userId, dashboardName, accessToken);
    res.json(dashboard);
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to fetch dashboard' });
  }
});

// PUT /api/dashboard - Update dashboard layout
// Supports query parameter ?name=home or ?name=ai
router.put('/', authenticateToken, async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const userId = req.user.id;
    const dashboardName = req.query.name as string | undefined;
    const updates = req.body;
    const authHeader = req.headers.authorization;
    const accessToken = authHeader?.substring(7) || ''; // Remove 'Bearer ' prefix
    
    const dashboard = await dashboardService.updateDashboard(userId, dashboardName, updates, accessToken);
    res.json(dashboard);
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : 'Failed to update dashboard' });
  }
});

export default router;


