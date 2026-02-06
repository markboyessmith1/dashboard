import { Router } from 'express';
import { googleCalendarService } from '../services/googleCalendarService';
import { icloudCalendarService } from '../services/icloudCalendarService';
import { notionService } from '../services/notionService';
import { widgetService } from '../services/widgetService';
import { CalendarAccount } from '../models/Widget';

const router = Router();

// GET /api/auth/google - Initiate OAuth flow
router.get('/google', async (req, res) => {
  try {
    const widgetId = req.query.widgetId as string;
    const returnJson = req.query.returnJson === 'true'; // Allow JSON response for frontend
    // #region agent log
    fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'auth.ts:11',message:'Google OAuth initiation',data:{widgetId,hasWidgetId:!!widgetId,returnJson,queryParams:Object.keys(req.query)},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'H3'})}).catch(()=>{});
    // #endregion
    
    if (!widgetId) {
      return res.status(400).json({ error: 'widgetId query parameter is required' });
    }

    // Verify widget exists (use admin method for OAuth routes)
    const widget = await widgetService.getWidgetByIdAdmin(widgetId);
    if (!widget) {
      return res.status(404).json({ error: 'Widget not found' });
    }

    if (widget.type !== 'googlecalendar') {
      return res.status(400).json({ error: 'Widget is not a Google Calendar widget' });
    }

    // Generate OAuth URL with widget ID as state
    const authUrl = googleCalendarService.getAuthUrl(widgetId);
    // #region agent log
    fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'auth.ts:33',message:'OAuth URL generated',data:{authUrl,widgetId,stateInUrl:new URL(authUrl).searchParams.get('state'),returnJson},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'H3'})}).catch(()=>{});
    // #endregion
    
    // Return JSON if requested (for frontend fetch), otherwise redirect
    if (returnJson) {
      return res.json({ authUrl });
    }
    
    res.redirect(authUrl);
  } catch (error) {
    // #region agent log
    fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'auth.ts:42',message:'OAuth initiation error',data:{errorMessage:error instanceof Error ? error.message : String(error),errorName:error instanceof Error ? error.name : 'Unknown',widgetId:req.query.widgetId},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'H3'})}).catch(()=>{});
    // #endregion
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to initiate OAuth flow' });
  }
});

// GET /api/auth/google/callback - Handle OAuth callback
router.get('/google/callback', async (req, res) => {
  try {
    const code = req.query.code as string;
    const state = req.query.state as string; // This should be the widget ID
    // #region agent log
    fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'auth.ts:39',message:'Google OAuth callback received',data:{hasCode:!!code,hasState:!!state,code,state,queryParams:Object.keys(req.query),allQueryParams:req.query},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'H3'})}).catch(()=>{});
    // #endregion

    if (!code) {
      return res.status(400).json({ error: 'Authorization code is required' });
    }

    if (!state) {
      return res.status(400).json({ error: 'State parameter (widget ID) is required' });
    }

    // Exchange code for tokens
    const tokens = await googleCalendarService.exchangeCodeForTokens(code);
    // #region agent log
    fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'auth.ts:53',message:'Tokens received from exchange',data:{hasAccessToken:!!tokens.accessToken,hasRefreshToken:!!tokens.refreshToken,state},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'H2'})}).catch(()=>{});
    // #endregion

    // Update widget config with tokens (use admin methods for OAuth routes)
    const widget = await widgetService.getWidgetByIdAdmin(state);
    if (!widget) {
      return res.status(404).json({ error: 'Widget not found' });
    }

    const config = widget.dataSource.config;
    const existingAccounts = config?.accounts || [];

    // Check if there's already a Google account in the accounts array
    const existingGoogleAccount = existingAccounts.find((acc: CalendarAccount) => acc.type === 'google');

    if (existingGoogleAccount) {
      // Update existing Google account
      const updatedAccounts = existingAccounts.map((acc: CalendarAccount) =>
        acc.id === existingGoogleAccount.id
          ? {
              ...acc,
              accessToken: tokens.accessToken,
              refreshToken: tokens.refreshToken ?? undefined,
            }
          : acc
      );

      await widgetService.updateWidgetAdmin(state, {
        dataSource: {
          ...widget.dataSource,
          config: {
            ...config,
            accounts: updatedAccounts,
            // Remove legacy fields if they exist
            accessToken: undefined,
            refreshToken: undefined,
          },
        },
      });
    } else {
      // Add new Google account to accounts array
      const newAccount: CalendarAccount = {
        id: `google-${Date.now()}-${Math.random().toString(36).substring(7)}`,
        type: 'google',
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken ?? undefined,
        calendarIds: ['primary'],
      };

      await widgetService.addCalendarAccountAdmin(state, newAccount);
    }

    // Redirect back to frontend with success
    const frontendUrl = process.env.FRONTEND_URL || 'https://localhost:5173';
    const redirectUrl = `${frontendUrl}?googleCalendarAuth=success&widgetId=${state}`;
    // #region agent log
    fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'auth.ts:106',message:'Redirecting to frontend with success',data:{redirectUrl,frontendUrl,state},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'H2'})}).catch(()=>{});
    // #endregion
    res.redirect(redirectUrl);
  } catch (error) {
    const frontendUrl = process.env.FRONTEND_URL || 'https://localhost:5173';
    const errorMessage = error instanceof Error ? error.message : 'Failed to complete OAuth flow';
    // #region agent log
    fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'auth.ts:109',message:'OAuth callback error',data:{errorMessage,errorName:error instanceof Error ? error.name : 'Unknown',errorStack:error instanceof Error ? error.stack : undefined,code:req.query.code,state:req.query.state},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'H2'})}).catch(()=>{});
    // #endregion
    res.redirect(`${frontendUrl}?googleCalendarAuth=error&error=${encodeURIComponent(errorMessage)}`);
  }
});

// GET /api/auth/icloud - Initiate iCloud sign-in flow (mimics Google OAuth initiation)
router.get('/icloud', async (req, res) => {
  try {
    const widgetId = req.query.widgetId as string;
    
    if (!widgetId) {
      return res.status(400).json({ error: 'widgetId query parameter is required' });
    }

    // Verify widget exists (use admin method for OAuth routes)
    const widget = await widgetService.getWidgetByIdAdmin(widgetId);
    if (!widget) {
      return res.status(404).json({ error: 'Widget not found' });
    }

    if (widget.type !== 'googlecalendar') {
      return res.status(400).json({ error: 'Widget is not a Google Calendar widget' });
    }

    // Redirect to frontend sign-in page with widgetId as query param (similar to Google OAuth)
    const frontendUrl = process.env.FRONTEND_URL || 'https://localhost:5173';
    res.redirect(`${frontendUrl}/auth/icloud?widgetId=${widgetId}`);
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to initiate iCloud sign-in flow' });
  }
});

// POST /api/auth/icloud/submit - Handle credential submission (internal, called from sign-in page)
router.post('/icloud/submit', async (req, res) => {
  try {
    const { widgetId, email, appSpecificPassword } = req.body;

    if (!widgetId) {
      return res.status(400).json({ error: 'widgetId is required' });
    }

    if (!email || !appSpecificPassword) {
      return res.status(400).json({ error: 'email and appSpecificPassword are required' });
    }

    // Verify widget exists (use admin method for OAuth routes)
    const widget = await widgetService.getWidgetByIdAdmin(widgetId);
    if (!widget) {
      return res.status(404).json({ error: 'Widget not found' });
    }

    if (widget.type !== 'googlecalendar') {
      return res.status(400).json({ error: 'Widget is not a Google Calendar widget' });
    }

    // Validate credentials
    const validation = await icloudCalendarService.validateCredentials(email, appSpecificPassword);
    if (!validation.valid) {
      const frontendUrl = process.env.FRONTEND_URL || 'https://localhost:5173';
      const errorMessage = validation.error || 'Invalid iCloud credentials';
      res.redirect(`${frontendUrl}/auth/icloud?widgetId=${widgetId}&error=${encodeURIComponent(errorMessage)}`);
      return;
    }

    // Create account
    const account: CalendarAccount = {
      id: `icloud-${Date.now()}-${Math.random().toString(36).substring(7)}`,
      type: 'icloud',
      email,
      appSpecificPassword, // Store as-is (consider encryption in production)
      calendarIds: [],
    };

    const addedAccount = await widgetService.addCalendarAccountAdmin(widgetId, account);

    // Redirect to callback with success
    const frontendUrl = process.env.FRONTEND_URL || 'https://localhost:5173';
    res.redirect(`${frontendUrl}/api/auth/icloud/callback?success=true&widgetId=${widgetId}&accountId=${addedAccount.id}`);
  } catch (error) {
    const frontendUrl = process.env.FRONTEND_URL || 'https://localhost:5173';
    const errorMessage = error instanceof Error ? error.message : 'Failed to add iCloud account';
    const widgetId = req.body.widgetId || '';
    res.redirect(`${frontendUrl}/api/auth/icloud/callback?success=false&widgetId=${widgetId}&error=${encodeURIComponent(errorMessage)}`);
  }
});

// GET /api/auth/icloud/callback - Handle callback redirect (mimics Google OAuth callback)
router.get('/icloud/callback', async (req, res) => {
  try {
    const success = req.query.success === 'true';
    const widgetId = req.query.widgetId as string;
    const error = req.query.error as string | undefined;

    if (!widgetId) {
      return res.status(400).json({ error: 'widgetId is required' });
    }

    const frontendUrl = process.env.FRONTEND_URL || 'https://localhost:5173';
    
    if (success) {
      // Redirect back to frontend with success
      res.redirect(`${frontendUrl}?icloudCalendarAuth=success&widgetId=${widgetId}`);
    } else {
      // Redirect back to frontend with error
      res.redirect(`${frontendUrl}?icloudCalendarAuth=error&widgetId=${widgetId}&error=${encodeURIComponent(error || 'Failed to connect iCloud account')}`);
    }
  } catch (error) {
    const frontendUrl = process.env.FRONTEND_URL || 'https://localhost:5173';
    res.redirect(`${frontendUrl}?icloudCalendarAuth=error&error=${encodeURIComponent('Failed to complete iCloud sign-in flow')}`);
  }
});

// POST /api/auth/icloud - Store iCloud credentials (kept for backward compatibility)
router.post('/icloud', async (req, res) => {
  try {
    const { widgetId, email, appSpecificPassword } = req.body;

    if (!widgetId) {
      return res.status(400).json({ error: 'widgetId is required' });
    }

    if (!email || !appSpecificPassword) {
      return res.status(400).json({ error: 'email and appSpecificPassword are required' });
    }

    // Verify widget exists (use admin method for OAuth routes)
    const widget = await widgetService.getWidgetByIdAdmin(widgetId);
    if (!widget) {
      return res.status(404).json({ error: 'Widget not found' });
    }

    if (widget.type !== 'googlecalendar') {
      return res.status(400).json({ error: 'Widget is not a Google Calendar widget' });
    }

    // Validate credentials
    const validation = await icloudCalendarService.validateCredentials(email, appSpecificPassword);
    if (!validation.valid) {
      return res.status(400).json({ error: validation.error || 'Invalid iCloud credentials' });
    }

    // Create account
    const account: CalendarAccount = {
      id: `icloud-${Date.now()}-${Math.random().toString(36).substring(7)}`,
      type: 'icloud',
      email,
      appSpecificPassword, // Store as-is (consider encryption in production)
      calendarIds: [],
    };

    const addedAccount = await widgetService.addCalendarAccountAdmin(widgetId, account);

    res.json({ 
      success: true, 
      account: {
        id: addedAccount.id,
        type: addedAccount.type,
        email: addedAccount.email,
        // Don't return password
      }
    });
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : 'Failed to add iCloud account' });
  }
});

// GET /api/auth/notion - Initiate OAuth flow
router.get('/notion', async (req, res) => {
  try {
    const widgetId = req.query.widgetId as string;
    
    if (!widgetId) {
      return res.status(400).json({ error: 'widgetId query parameter is required' });
    }

    // Verify widget exists (use admin method for OAuth routes)
    const widget = await widgetService.getWidgetByIdAdmin(widgetId);
    if (!widget) {
      return res.status(404).json({ error: 'Widget not found' });
    }

    if (widget.type !== 'notion') {
      return res.status(400).json({ error: 'Widget is not a Notion widget' });
    }

    // Generate OAuth URL with widget ID as state
    const authUrl = await notionService.getAuthUrl(widgetId);
    
    res.redirect(authUrl);
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to initiate OAuth flow' });
  }
});

// GET /api/auth/notion/callback - Handle OAuth callback
router.get('/notion/callback', async (req, res) => {
  try {
    const code = req.query.code as string;
    const state = req.query.state as string; // This should be the widget ID

    if (!code) {
      return res.status(400).json({ error: 'Authorization code is required' });
    }

    if (!state) {
      return res.status(400).json({ error: 'State parameter (widget ID) is required' });
    }

    // Exchange code for tokens
    const tokens = await notionService.exchangeCodeForTokens(code);

    // Update widget config with access token (use admin method for OAuth routes)
    const widget = await widgetService.getWidgetByIdAdmin(state);
    if (!widget) {
      return res.status(404).json({ error: 'Widget not found' });
    }

    await widgetService.updateWidgetAdmin(state, {
      dataSource: {
        ...widget.dataSource,
        config: {
          ...widget.dataSource.config,
          accessToken: tokens.accessToken,
        },
      },
    });

    // Redirect back to frontend with success
    const frontendUrl = process.env.FRONTEND_URL || 'https://localhost:5173';
    res.redirect(`${frontendUrl}?notionAuth=success&widgetId=${state}`);
  } catch (error) {
    const frontendUrl = process.env.FRONTEND_URL || 'https://localhost:5173';
    const errorMessage = error instanceof Error ? error.message : 'Failed to complete OAuth flow';
    res.redirect(`${frontendUrl}?notionAuth=error&error=${encodeURIComponent(errorMessage)}`);
  }
});

export default router;

