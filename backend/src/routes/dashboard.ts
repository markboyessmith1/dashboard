import { Router } from 'express';
import { getDatabase } from '../config/database';
import { Dashboard, dashboardToJSON } from '../models/Dashboard';

const router = Router();

// GET /api/dashboard - Get dashboard layout
router.get('/', async (req, res) => {
  try {
    const db = getDatabase();
    let dashboard = await db.collection<Dashboard>('dashboards').findOne({});
    
    if (!dashboard) {
      // Create default dashboard if none exists
      const defaultDashboard: Dashboard = {
        layout: { columns: 4, rows: 4 },
        widgets: [],
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      const result = await db.collection<Dashboard>('dashboards').insertOne(defaultDashboard);
      dashboard = await db.collection<Dashboard>('dashboards').findOne({ _id: result.insertedId });
    }
    
    res.json(dashboard ? dashboardToJSON(dashboard) : null);
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to fetch dashboard' });
  }
});

// PUT /api/dashboard - Update dashboard layout
router.put('/', async (req, res) => {
  try {
    const db = getDatabase();
    const updates = {
      ...req.body,
      updatedAt: new Date(),
    };
    
    const result = await db.collection<Dashboard>('dashboards').findOneAndUpdate(
      {},
      { $set: updates },
      { upsert: true, returnDocument: 'after' }
    );
    
    res.json(result ? dashboardToJSON(result) : null);
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : 'Failed to update dashboard' });
  }
});

export default router;

