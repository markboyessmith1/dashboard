import dotenv from 'dotenv';

dotenv.config();

interface TodoistConfig {
  apiToken?: string;
}

export interface TodoistTask {
  id: string;
  content: string;
  description?: string;
  due?: {
    date: string;
    datetime?: string;
    string?: string;
  };
  priority: number; // 1-4, where 4 is highest
  project_id: string;
  completed: boolean;
  order: number;
}

interface TodoistApiResponse {
  id: string;
  content: string;
  description: string;
  due?: {
    date: string;
    datetime?: string;
    string?: string;
  };
  priority: number;
  project_id: string;
  is_completed: boolean;
  order: number;
}

export class TodoistService {
  async getTasks(config: TodoistConfig): Promise<{ data: TodoistTask[] | null; error?: string }> {
    // #region agent log
    fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'todoistService.ts:40',message:'getTasks entry',data:{hasConfigToken:!!config.apiToken,hasEnvToken:!!process.env.TODOIST_API_TOKEN},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'A'})}).catch(()=>{});
    // #endregion
    const apiToken = config.apiToken || process.env.TODOIST_API_TOKEN;

    if (!apiToken) {
      // #region agent log
      fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'todoistService.ts:44',message:'missing API token',data:{},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'A'})}).catch(()=>{});
      // #endregion
      return {
        data: null,
        error: 'Todoist API token is required. Please set TODOIST_API_TOKEN environment variable or provide it in the widget config.',
      };
    }

    try {
      const url = 'https://api.todoist.com/rest/v2/tasks';
      // #region agent log
      fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'todoistService.ts:51',message:'fetching Todoist API',data:{url,hasToken:!!apiToken},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'E'})}).catch(()=>{});
      // #endregion
      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${apiToken}`,
          'Content-Type': 'application/json',
        },
      });
      // #region agent log
      fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'todoistService.ts:59',message:'Todoist API response',data:{status:response.status,statusText:response.statusText,ok:response.ok},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'E'})}).catch(()=>{});
      // #endregion

      if (!response.ok) {
        if (response.status === 401) {
          return {
            data: null,
            error: 'Invalid Todoist API token. Please check your token and try again.',
          };
        }
        if (response.status === 429) {
          return {
            data: null,
            error: 'Todoist API rate limit exceeded. Please try again later.',
          };
        }
        const errorText = await response.text();
        // #region agent log
        fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'todoistService.ts:73',message:'Todoist API error response',data:{status:response.status,errorText},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'E'})}).catch(()=>{});
        // #endregion
        return {
          data: null,
          error: `Todoist API error: ${response.status} ${errorText}`,
        };
      }

      const apiData = await response.json() as TodoistApiResponse[];
      // #region agent log
      fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'todoistService.ts:80',message:'Todoist API success',data:{taskCount:apiData?.length || 0},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'E'})}).catch(()=>{});
      // #endregion

      // Transform API response to our TodoistTask format
      const tasks: TodoistTask[] = apiData.map((task) => ({
        id: task.id,
        content: task.content,
        description: task.description || undefined,
        due: task.due || undefined,
        priority: task.priority,
        project_id: task.project_id,
        completed: task.is_completed,
        order: task.order,
      }));

      return { data: tasks };
    } catch (error) {
      // #region agent log
      fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'todoistService.ts:95',message:'getTasks catch block',data:{errorMessage:error instanceof Error ? error.message : String(error),errorStack:error instanceof Error ? error.stack : undefined},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'D'})}).catch(()=>{});
      // #endregion
      return {
        data: null,
        error: error instanceof Error ? error.message : 'Failed to fetch Todoist tasks',
      };
    }
  }

  async createTask(
    config: TodoistConfig,
    content: string,
    options?: { due?: string; priority?: number; projectId?: string }
  ): Promise<{ data: TodoistTask | null; error?: string }> {
    const apiToken = config.apiToken || process.env.TODOIST_API_TOKEN;

    if (!apiToken) {
      return {
        data: null,
        error: 'Todoist API token is required. Please set TODOIST_API_TOKEN environment variable or provide it in the widget config.',
      };
    }

    if (!content || content.trim().length === 0) {
      return {
        data: null,
        error: 'Task content is required.',
      };
    }

    try {
      const url = 'https://api.todoist.com/rest/v2/tasks';
      const body: Record<string, any> = {
        content: content.trim(),
      };

      if (options?.due) {
        body.due_string = options.due;
      }
      if (options?.priority) {
        body.priority = options.priority;
      }
      if (options?.projectId) {
        body.project_id = options.projectId;
      }

      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      });

      if (!response.ok) {
        if (response.status === 401) {
          return {
            data: null,
            error: 'Invalid Todoist API token. Please check your token and try again.',
          };
        }
        if (response.status === 429) {
          return {
            data: null,
            error: 'Todoist API rate limit exceeded. Please try again later.',
          };
        }
        const errorText = await response.text();
        return {
          data: null,
          error: `Todoist API error: ${response.status} ${errorText}`,
        };
      }

      const apiData = await response.json() as TodoistApiResponse;

      // Transform API response to our TodoistTask format
      const task: TodoistTask = {
        id: apiData.id,
        content: apiData.content,
        description: apiData.description || undefined,
        due: apiData.due || undefined,
        priority: apiData.priority,
        project_id: apiData.project_id,
        completed: apiData.is_completed,
        order: apiData.order,
      };

      return { data: task };
    } catch (error) {
      return {
        data: null,
        error: error instanceof Error ? error.message : 'Failed to create Todoist task',
      };
    }
  }

  async toggleTaskCompletion(
    config: TodoistConfig,
    taskId: string,
    completed: boolean
  ): Promise<{ data: TodoistTask | null; error?: string }> {
    const apiToken = config.apiToken || process.env.TODOIST_API_TOKEN;

    if (!apiToken) {
      return {
        data: null,
        error: 'Todoist API token is required. Please set TODOIST_API_TOKEN environment variable or provide it in the widget config.',
      };
    }

    try {
      // Todoist API v2: POST /tasks/:id/close to complete, POST /tasks/:id/reopen to uncomplete
      const endpoint = completed ? 'close' : 'reopen';
      const url = `https://api.todoist.com/rest/v2/tasks/${taskId}/${endpoint}`;
      
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiToken}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        if (response.status === 401) {
          return {
            data: null,
            error: 'Invalid Todoist API token. Please check your token and try again.',
          };
        }
        if (response.status === 404) {
          return {
            data: null,
            error: 'Task not found.',
          };
        }
        if (response.status === 429) {
          return {
            data: null,
            error: 'Todoist API rate limit exceeded. Please try again later.',
          };
        }
        const errorText = await response.text();
        return {
          data: null,
          error: `Todoist API error: ${response.status} ${errorText}`,
        };
      }

      // After closing/reopening, fetch the updated task
      const taskUrl = `https://api.todoist.com/rest/v2/tasks/${taskId}`;
      const taskResponse = await fetch(taskUrl, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${apiToken}`,
          'Content-Type': 'application/json',
        },
      });

      if (!taskResponse.ok) {
        throw new Error('Failed to fetch updated task');
      }

      const apiData = await taskResponse.json() as TodoistApiResponse;

      // Transform API response to our TodoistTask format
      const task: TodoistTask = {
        id: apiData.id,
        content: apiData.content,
        description: apiData.description || undefined,
        due: apiData.due || undefined,
        priority: apiData.priority,
        project_id: apiData.project_id,
        completed: apiData.is_completed,
        order: apiData.order,
      };

      return { data: task };
    } catch (error) {
      return {
        data: null,
        error: error instanceof Error ? error.message : 'Failed to toggle task completion',
      };
    }
  }

  async updateTaskPriority(
    config: TodoistConfig,
    taskId: string,
    priority: number
  ): Promise<{ data: TodoistTask | null; error?: string }> {
    const apiToken = config.apiToken || process.env.TODOIST_API_TOKEN;

    if (!apiToken) {
      return {
        data: null,
        error: 'Todoist API token is required. Please set TODOIST_API_TOKEN environment variable or provide it in the widget config.',
      };
    }

    if (priority < 1 || priority > 4) {
      return {
        data: null,
        error: 'Priority must be between 1 and 4.',
      };
    }

    try {
      const url = `https://api.todoist.com/rest/v2/tasks/${taskId}`;
      
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ priority }),
      });

      if (!response.ok) {
        if (response.status === 401) {
          return {
            data: null,
            error: 'Invalid Todoist API token. Please check your token and try again.',
          };
        }
        if (response.status === 404) {
          return {
            data: null,
            error: 'Task not found.',
          };
        }
        if (response.status === 429) {
          return {
            data: null,
            error: 'Todoist API rate limit exceeded. Please try again later.',
          };
        }
        const errorText = await response.text();
        return {
          data: null,
          error: `Todoist API error: ${response.status} ${errorText}`,
        };
      }

      const apiData = await response.json() as TodoistApiResponse;

      // Transform API response to our TodoistTask format
      const task: TodoistTask = {
        id: apiData.id,
        content: apiData.content,
        description: apiData.description || undefined,
        due: apiData.due || undefined,
        priority: apiData.priority,
        project_id: apiData.project_id,
        completed: apiData.is_completed,
        order: apiData.order,
      };

      return { data: task };
    } catch (error) {
      return {
        data: null,
        error: error instanceof Error ? error.message : 'Failed to update task priority',
      };
    }
  }

  async reorderTasks(
    config: TodoistConfig,
    taskIds: string[]
  ): Promise<{ data: boolean | null; error?: string }> {
    const apiToken = config.apiToken || process.env.TODOIST_API_TOKEN;

    if (!apiToken) {
      return {
        data: null,
        error: 'Todoist API token is required. Please set TODOIST_API_TOKEN environment variable or provide it in the widget config.',
      };
    }

    if (!taskIds || taskIds.length === 0) {
      return {
        data: null,
        error: 'Task IDs array is required.',
      };
    }

    try {
      // Update each task's order sequentially
      // The order value is the index in the array
      for (let i = 0; i < taskIds.length; i++) {
        const taskId = taskIds[i];
        const url = `https://api.todoist.com/rest/v2/tasks/${taskId}`;
        
        const response = await fetch(url, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${apiToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ order: i }),
        });

        if (!response.ok) {
          if (response.status === 401) {
            return {
              data: null,
              error: 'Invalid Todoist API token. Please check your token and try again.',
            };
          }
          if (response.status === 404) {
            return {
              data: null,
              error: `Task ${taskId} not found.`,
            };
          }
          if (response.status === 429) {
            return {
              data: null,
              error: 'Todoist API rate limit exceeded. Please try again later.',
            };
          }
          const errorText = await response.text();
          return {
            data: null,
            error: `Todoist API error: ${response.status} ${errorText}`,
          };
        }
      }

      return { data: true };
    } catch (error) {
      return {
        data: null,
        error: error instanceof Error ? error.message : 'Failed to reorder tasks',
      };
    }
  }
}

export const todoistService = new TodoistService();

