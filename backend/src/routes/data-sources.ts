import { Router } from 'express';
import { dataSourceService } from '../services/dataSourceService';

const router = Router();

// POST /api/data-sources/fetch - Fetch data from a data source
router.post('/fetch', async (req, res) => {
  try {
    const { type, config } = req.body;
    
    if (!type) {
      return res.status(400).json({ error: 'Data source type is required' });
    }

    const result = await dataSourceService.fetchData({ type, config: config || {} });
    
    if (result.error) {
      return res.status(500).json({ error: result.error, data: result.data });
    }
    
    res.json(result.data);
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to fetch data' });
  }
});

export default router;






