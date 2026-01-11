import { Router } from 'express';
import { getDatabase } from '../config/database';
import { Dashboard, dashboardToJSON } from '../models/Dashboard';

const router = Router();

// GET /api/dashboard - Get dashboard layout
// Supports query parameter ?name=home or ?name=ai
router.get('/', async (req, res) => {
  try {
    const db = getDatabase();
    const dashboardName = req.query.name as string | undefined;
    
    let dashboard;
    
    if (dashboardName) {
      // Fetch dashboard by name
      const result = await db.query(`
        SELECT 
          id,
          name,
          layout,
          widgets,
          created_at as "createdAt",
          updated_at as "updatedAt"
        FROM dashboards
        WHERE name = $1
        LIMIT 1
      `, [dashboardName]);
      
      dashboard = result.rows[0];
      
      // Create dashboard if it doesn't exist
      if (!dashboard) {
        const defaultLayout = { columns: 4, rows: 4 };
        const insertResult = await db.query(
          `INSERT INTO dashboards (name, layout, widgets)
           VALUES ($1, $2, $3)
           RETURNING 
             id,
             name,
             layout,
             widgets,
             created_at as "createdAt",
             updated_at as "updatedAt"`,
          [dashboardName, JSON.stringify(defaultLayout), []]
        );
        dashboard = insertResult.rows[0];
      }
    } else {
      // Backward compatibility: return latest dashboard
      const result = await db.query(`
        SELECT 
          id,
          name,
          layout,
          widgets,
          created_at as "createdAt",
          updated_at as "updatedAt"
        FROM dashboards
        ORDER BY created_at DESC
        LIMIT 1
      `);
      
      dashboard = result.rows[0];
      
      if (!dashboard) {
        // Create default dashboard if none exists
        const defaultLayout = { columns: 4, rows: 4 };
        const insertResult = await db.query(
          `INSERT INTO dashboards (layout, widgets)
           VALUES ($1, $2)
           RETURNING 
             id,
             name,
             layout,
             widgets,
             created_at as "createdAt",
             updated_at as "updatedAt"`,
          [JSON.stringify(defaultLayout), []]
        );
        dashboard = insertResult.rows[0];
      }
    }
    
    if (dashboard) {
      const dashboardData: Dashboard = {
        id: dashboard.id,
        name: dashboard.name,
        layout: typeof dashboard.layout === 'string' ? JSON.parse(dashboard.layout) : dashboard.layout,
        widgets: dashboard.widgets || [],
        createdAt: dashboard.createdAt,
        updatedAt: dashboard.updatedAt,
      };
      res.json(dashboardToJSON(dashboardData));
    } else {
      res.json(null);
    }
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to fetch dashboard' });
  }
});

// PUT /api/dashboard - Update dashboard layout
// Supports query parameter ?name=home or ?name=ai
router.put('/', async (req, res) => {
  try {
    const db = getDatabase();
    const dashboardName = req.query.name as string | undefined;
    const updates = {
      ...req.body,
      updatedAt: new Date(),
    };
    
    let dashboard;
    
    if (dashboardName) {
      // Update or create dashboard by name
      const existing = await db.query('SELECT id FROM dashboards WHERE name = $1', [dashboardName]);
      
      if (existing.rows.length > 0) {
        const result = await db.query(
          `UPDATE dashboards 
           SET layout = $1, widgets = $2, updated_at = NOW()
           WHERE name = $3
           RETURNING 
             id,
             name,
             layout,
             widgets,
             created_at as "createdAt",
             updated_at as "updatedAt"`,
          [
            JSON.stringify(updates.layout),
            updates.widgets || [],
            dashboardName,
          ]
        );
        dashboard = result.rows[0];
      } else {
        // Create new dashboard with name
        const result = await db.query(
          `INSERT INTO dashboards (name, layout, widgets)
           VALUES ($1, $2, $3)
           RETURNING 
             id,
             name,
             layout,
             widgets,
             created_at as "createdAt",
             updated_at as "updatedAt"`,
          [dashboardName, JSON.stringify(updates.layout), updates.widgets || []]
        );
        dashboard = result.rows[0];
      }
    } else {
      // Backward compatibility: update latest dashboard
      const existing = await db.query('SELECT id FROM dashboards ORDER BY created_at DESC LIMIT 1');
      
      if (existing.rows.length > 0) {
        const result = await db.query(
          `UPDATE dashboards 
           SET layout = $1, widgets = $2, updated_at = NOW()
           WHERE id = $3
           RETURNING 
             id,
             name,
             layout,
             widgets,
             created_at as "createdAt",
             updated_at as "updatedAt"`,
          [
            JSON.stringify(updates.layout),
            updates.widgets || [],
            existing.rows[0].id,
          ]
        );
        dashboard = result.rows[0];
      } else {
        // Create new dashboard
        const result = await db.query(
          `INSERT INTO dashboards (layout, widgets)
           VALUES ($1, $2)
           RETURNING 
             id,
             name,
             layout,
             widgets,
             created_at as "createdAt",
             updated_at as "updatedAt"`,
          [JSON.stringify(updates.layout), updates.widgets || []]
        );
        dashboard = result.rows[0];
      }
    }
    
    if (dashboard) {
      const dashboardData: Dashboard = {
        id: dashboard.id,
        name: dashboard.name,
        layout: typeof dashboard.layout === 'string' ? JSON.parse(dashboard.layout) : dashboard.layout,
        widgets: dashboard.widgets || [],
        createdAt: dashboard.createdAt,
        updatedAt: dashboard.updatedAt,
      };
      res.json(dashboardToJSON(dashboardData));
    } else {
      res.json(null);
    }
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : 'Failed to update dashboard' });
  }
});

export default router;


