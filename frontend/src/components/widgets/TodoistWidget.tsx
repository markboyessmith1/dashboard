import { useState, useEffect, useMemo, useRef } from 'react';
import type { FormEvent } from 'react';
import { Widget } from './Widget';
import { useWidgetData } from '@/hooks/useWidgetData';
import { useDrawer } from '@/context/DrawerContext';
import { widgetApi } from '@/lib/api';
import type { Widget as WidgetType } from '@/lib/api';
import { CheckCircle2, Circle, Calendar, AlertCircle, ArrowUp, Plus, GripVertical } from 'lucide-react';
import type { WidgetAction } from './Widget';
import { SearchFilter } from './SearchFilter';
import { PriorityDropdown } from './PriorityDropdown';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

interface TodoistTask {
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

export function TodoistWidget({ widget }: { widget: WidgetType }) {
  const { data, loading, error, silentRefetch } = useWidgetData<TodoistTask[]>({
    widgetId: widget.id,
    refreshInterval: widget.refreshInterval || 300, // Default 5 minutes
  });

  const { openDrawer, closeDrawer } = useDrawer();
  const [isCreating, setIsCreating] = useState(false);
  const [togglingTasks, setTogglingTasks] = useState<Set<string>>(new Set());
  const [locallyCompletedTasks, setLocallyCompletedTasks] = useState<Set<string>>(new Set());
  const [optimisticTaskStates, setOptimisticTaskStates] = useState<Map<string, boolean>>(new Map());
  const [optimisticNewTasks, setOptimisticNewTasks] = useState<Map<string, TodoistTask>>(new Map());
  const [optimisticPriorities, setOptimisticPriorities] = useState<Map<string, number>>(new Map());
  const [updatingPriorities, setUpdatingPriorities] = useState<Set<string>>(new Set());
  const [optimisticOrder, setOptimisticOrder] = useState<string[] | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedIndex, setSelectedIndex] = useState<number>(-1);
  const [newTaskContent, setNewTaskContent] = useState<string>('');
  const listContainerRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<(HTMLDivElement | null)[]>([]);
  const newTaskInputRef = useRef<HTMLInputElement>(null);

  const openCreateTaskDrawer = () => {
    openDrawer('form', renderCreateTaskForm(), {
      title: 'Create Task',
    });
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const content = (formData.get('content') as string)?.trim();
    if (!content || isCreating) return;

    // Generate temporary ID for optimistic task
    const tempId = `temp-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    
    // Create optimistic task immediately
    const optimisticTask: TodoistTask = {
      id: tempId,
      content: content,
      description: undefined,
      due: undefined,
      priority: 1,
      project_id: '',
      completed: false,
      order: Date.now(),
    };

    // Add to optimistic state immediately (before API call)
    setOptimisticNewTasks((prev) => {
      const next = new Map(prev);
      next.set(tempId, optimisticTask);
      return next;
    });

    closeDrawer();
    e.currentTarget.reset();
    setIsCreating(true);

    try {
      const response = await widgetApi.createTask(widget.id, content);
      const newTask = response.data as TodoistTask;
      
      if (newTask) {
        // Replace optimistic task with real task from server
        setOptimisticNewTasks((prev) => {
          const next = new Map(prev);
          next.delete(tempId); // Remove temporary task
          next.set(newTask.id, newTask); // Add real task
          return next;
        });
        
        // Silent background refresh to sync with server
        await silentRefetch();
      }
    } catch (err) {
      console.error('Failed to create task:', err);
      // Remove optimistic task on error
      setOptimisticNewTasks((prev) => {
        const next = new Map(prev);
        next.delete(tempId);
        return next;
      });
    } finally {
      setIsCreating(false);
    }
  };

  const handleInlineAddTask = async () => {
    const content = newTaskContent.trim();
    if (!content || isCreating) return;

    // Generate temporary ID for optimistic task
    const tempId = `temp-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    
    // Create optimistic task immediately
    const optimisticTask: TodoistTask = {
      id: tempId,
      content: content,
      description: undefined,
      due: undefined,
      priority: 1,
      project_id: '',
      completed: false,
      order: Date.now(),
    };

    // Add to optimistic state immediately (before API call)
    setOptimisticNewTasks((prev) => {
      const next = new Map(prev);
      next.set(tempId, optimisticTask);
      return next;
    });

    // Clear input immediately for better UX
    setNewTaskContent('');
    setIsCreating(true);

    // Focus the input after clearing
    setTimeout(() => {
      newTaskInputRef.current?.focus();
    }, 0);

    try {
      const response = await widgetApi.createTask(widget.id, content);
      const newTask = response.data as TodoistTask;
      
      if (newTask) {
        // Replace optimistic task with real task from server
        setOptimisticNewTasks((prev) => {
          const next = new Map(prev);
          next.delete(tempId); // Remove temporary task
          next.set(newTask.id, newTask); // Add real task
          return next;
        });
        
        // Silent background refresh to sync with server
        await silentRefetch();
      }
      
      // Ensure focus is maintained after async operations
      setTimeout(() => {
        newTaskInputRef.current?.focus();
      }, 0);
    } catch (err) {
      console.error('Failed to create task:', err);
      // Remove optimistic task on error
      setOptimisticNewTasks((prev) => {
        const next = new Map(prev);
        next.delete(tempId);
        return next;
      });
      // Restore input content so user can retry
      setNewTaskContent(content);
      // Focus input after restoring content
      setTimeout(() => {
        newTaskInputRef.current?.focus();
      }, 0);
    } finally {
      setIsCreating(false);
    }
  };

  const handleNewTaskKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleInlineAddTask();
    }
  };

  const handlePriorityChange = async (taskId: string, newPriority: number) => {
    if (updatingPriorities.has(taskId)) return;

    // Optimistically update priority
    setOptimisticPriorities((prev) => {
      const next = new Map(prev);
      next.set(taskId, newPriority);
      return next;
    });

    setUpdatingPriorities((prev) => new Set(prev).add(taskId));

    try {
      await widgetApi.updateTaskPriority(widget.id, taskId, newPriority);
      // Silent background refresh to sync with server
      await silentRefetch();
    } catch (err) {
      console.error('Failed to update task priority:', err);
      // Revert optimistic update on error
      setOptimisticPriorities((prev) => {
        const next = new Map(prev);
        next.delete(taskId);
        return next;
      });
    } finally {
      setUpdatingPriorities((prev) => {
        const next = new Set(prev);
        next.delete(taskId);
        return next;
      });
    }
  };

  const renderCreateTaskForm = () => {
    return (
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="task-content" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
            Task
          </label>
          <textarea
            id="task-content"
            name="content"
            placeholder="Enter task description..."
            disabled={isCreating}
            rows={4}
            required
            className="w-full px-3 py-2 text-sm bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900 dark:text-gray-100 resize-none"
          />
        </div>
        <div className="flex gap-2">
          <button
            type="submit"
            disabled={isCreating}
            className="flex-1 px-4 py-2 text-sm bg-blue-600 dark:bg-blue-500 text-white rounded-lg hover:bg-blue-700 dark:hover:bg-blue-600 disabled:bg-gray-300 dark:disabled:bg-gray-700 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2"
          >
            <ArrowUp className="w-4 h-4" />
            {isCreating ? 'Creating...' : 'Create Task'}
          </button>
          <button
            type="button"
            onClick={closeDrawer}
            disabled={isCreating}
            className="px-4 py-2 text-sm bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-300 dark:hover:bg-gray-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            Cancel
          </button>
        </div>
      </form>
    );
  };

  const handleToggleTask = async (taskId: string, currentCompleted: boolean) => {
    if (togglingTasks.has(taskId)) return;

    const newCompletedState = !currentCompleted;
    
    // Optimistically update the task state
    setOptimisticTaskStates((prev) => {
      const next = new Map(prev);
      next.set(taskId, newCompletedState);
      return next;
    });

    setTogglingTasks((prev) => new Set(prev).add(taskId));
    
    try {
      await widgetApi.toggleTaskCompletion(widget.id, taskId, newCompletedState);
      
      // If marking as complete, add to locally completed set for filtering on next refresh
      if (newCompletedState) {
        setLocallyCompletedTasks((prev) => new Set(prev).add(taskId));
      } else {
        // If marking as incomplete, remove from locally completed set
        setLocallyCompletedTasks((prev) => {
          const next = new Set(prev);
          next.delete(taskId);
          return next;
        });
      }
    } catch (err) {
      console.error('Failed to toggle task:', err);
      // Revert optimistic update on error
      setOptimisticTaskStates((prev) => {
        const next = new Map(prev);
        next.delete(taskId);
        return next;
      });
    } finally {
      setTogglingTasks((prev) => {
        const next = new Set(prev);
        next.delete(taskId);
        return next;
      });
    }
  };

  const formatDueDate = (due?: { date: string; datetime?: string; string?: string }): string | null => {
    if (!due) return null;
    
    if (due.string) {
      return due.string;
    }
    
    if (due.datetime) {
      const date = new Date(due.datetime);
      return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    }
    
    if (due.date) {
      const date = new Date(due.date);
      return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    }
    
    return null;
  };

  const getDueDateColor = (due?: { date: string; datetime?: string; string?: string }): string => {
    if (!due) return 'text-gray-500 dark:text-gray-400';
    
    const dueDate = due.datetime ? new Date(due.datetime) : due.date ? new Date(due.date) : null;
    if (!dueDate) return 'text-gray-500 dark:text-gray-400';
    
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const dueDateOnly = new Date(dueDate);
    dueDateOnly.setHours(0, 0, 0, 0);
    
    const diffTime = dueDateOnly.getTime() - today.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    if (diffDays < 0) {
      return 'text-red-600 dark:text-red-400'; // Overdue
    } else if (diffDays === 0) {
      return 'text-orange-600 dark:text-orange-400'; // Due today
    } else if (diffDays <= 3) {
      return 'text-yellow-600 dark:text-yellow-400'; // Due soon
    }
    
    return 'text-gray-500 dark:text-gray-400'; // Future
  };

  const getPriorityColor = (priority: number): string => {
    // Priority: 1 = normal, 2 = high, 3 = urgent, 4 = critical
    if (priority >= 4) return 'text-red-600 dark:text-red-400';
    if (priority >= 3) return 'text-orange-600 dark:text-orange-400';
    if (priority >= 2) return 'text-yellow-600 dark:text-yellow-400';
    return 'text-gray-400 dark:text-gray-500';
  };

  // Clear locally completed tasks and optimistic updates when new data arrives
  useEffect(() => {
    if (data) {
      setLocallyCompletedTasks((prev) => {
        const next = new Set(prev);
        // Remove tasks that are no longer in the data (they've been removed by the server)
        data.forEach((task) => {
          if (!task.completed) {
            next.delete(task.id);
          }
        });
        return next;
      });
      // Clear optimistic states when new data arrives
      setOptimisticTaskStates(new Map());
      // Clear optimistic new tasks that are now in the server data
      setOptimisticNewTasks((prev) => {
        const next = new Map(prev);
        data.forEach((task) => {
          next.delete(task.id);
        });
        return next;
      });
      // Clear optimistic priorities that match server data
      setOptimisticPriorities((prev) => {
        const next = new Map(prev);
        data.forEach((task) => {
          if (next.get(task.id) === task.priority) {
            next.delete(task.id);
          }
        });
        return next;
      });
      // Clear optimistic order when new data arrives
      setOptimisticOrder(null);
    }
  }, [data]);

  // Filter out locally completed tasks, apply search filter, merge optimistic states, and include optimistic new tasks
  const displayTasks = useMemo(() => {
    // Start with server data or empty array
    const baseTasks = data || [];
    
    // Merge optimistic new tasks (tasks that were just created but not yet in server data)
    const allTasks = [...baseTasks];
    optimisticNewTasks.forEach((task) => {
      // Only add if not already in baseTasks (avoid duplicates)
      if (!baseTasks.some((t) => t.id === task.id)) {
        allTasks.push(task);
      }
    });
    
    let filtered = allTasks
      .filter((task) => !locallyCompletedTasks.has(task.id))
      .map((task) => ({
        ...task,
        completed: optimisticTaskStates.has(task.id) 
          ? optimisticTaskStates.get(task.id)! 
          : task.completed,
        priority: optimisticPriorities.has(task.id)
          ? optimisticPriorities.get(task.id)!
          : task.priority,
      }));

    // Apply optimistic reordering if present
    if (optimisticOrder && optimisticOrder.length > 0) {
      const orderMap = new Map(optimisticOrder.map((id, index) => [id, index]));
      filtered.sort((a, b) => {
        const aIndex = orderMap.get(a.id) ?? Infinity;
        const bIndex = orderMap.get(b.id) ?? Infinity;
        return aIndex - bIndex;
      });
    } else {
      // Default sort by order field
      filtered.sort((a, b) => a.order - b.order);
    }

    // Apply search filter
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase().trim();
      filtered = filtered.filter(task => 
        task.content?.toLowerCase().includes(query) ||
        task.description?.toLowerCase().includes(query)
      );
    }
    
    return filtered;
  }, [data, locallyCompletedTasks, optimisticTaskStates, optimisticNewTasks, optimisticPriorities, optimisticOrder, searchQuery]);

  // Reset selected index when search query changes
  useEffect(() => {
    setSelectedIndex(-1);
  }, [searchQuery]);

  // Drag and drop sensors
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const handleDragStart = (_event: DragStartEvent) => {
    // Drag started - visual feedback handled by useSortable
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;

    if (!over || active.id === over.id) {
      return;
    }

    const oldIndex = displayTasks.findIndex((task) => task.id === active.id);
    const newIndex = displayTasks.findIndex((task) => task.id === over.id);

    if (oldIndex === -1 || newIndex === -1) {
      return;
    }

    // Don't allow reordering when searching
    if (searchQuery.trim()) {
      return;
    }

    // Optimistically reorder tasks
    const newOrder = arrayMove(displayTasks, oldIndex, newIndex).map((task) => task.id);
    setOptimisticOrder(newOrder);

    try {
      await widgetApi.reorderTasks(widget.id, newOrder);
      // Silent background refresh to sync with server
      await silentRefetch();
    } catch (err) {
      console.error('Failed to reorder tasks:', err);
      // Revert optimistic reorder on error
      setOptimisticOrder(null);
    }
  };

  // Scroll selected item into view
  useEffect(() => {
    if (selectedIndex >= 0 && itemRefs.current[selectedIndex]) {
      itemRefs.current[selectedIndex]?.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
      });
    }
  }, [selectedIndex]);

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (displayTasks.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex(prev => {
        if (prev < displayTasks.length - 1) {
          return prev + 1;
        }
        return prev; // Stop at bottom
      });
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex(prev => {
        if (prev > 0) {
          return prev - 1;
        } else if (prev === -1) {
          // If no selection, go to last item
          return displayTasks.length - 1;
        }
        return prev; // Stop at top
      });
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const taskToToggle = selectedIndex >= 0 
        ? displayTasks[selectedIndex] 
        : displayTasks[0];
      if (taskToToggle) {
        handleToggleTask(taskToToggle.id, taskToToggle.completed);
      }
    }
  };

  const SortableTask = ({ task, index }: { task: TodoistTask; index: number }) => {
    const {
      attributes,
      listeners,
      setNodeRef,
      transform,
      transition,
      isDragging,
    } = useSortable({ id: task.id, disabled: !!searchQuery.trim() });

    const style = {
      transform: CSS.Transform.toString(transform),
      transition,
      opacity: isDragging ? 0.5 : 1,
    };

    const dueDateStr = formatDueDate(task.due);
    const dueDateColor = getDueDateColor(task.due);
    const priorityColor = getPriorityColor(task.priority);
    const isHighPriority = task.priority >= 3;
    const isCompleted = task.completed;
    const isSelected = selectedIndex === index;

    return (
      <div
        ref={(el) => {
          setNodeRef(el);
          itemRefs.current[index] = el;
        }}
        style={style}
        onClick={() => handleToggleTask(task.id, task.completed)}
        className={`group flex items-start gap-2.5 py-2 border-b border-gray-100 dark:border-gray-800 last:border-b-0 transition-all duration-300 cursor-pointer ${
          isCompleted ? 'opacity-50' : ''
        } ${
          isSelected
            ? 'bg-blue-50 dark:bg-blue-900/20'
            : ''
        } ${
          isDragging ? 'ring-2 ring-blue-500 dark:ring-blue-400' : ''
        }`}
      >
        {/* Drag handle */}
        {!searchQuery.trim() && (
          <button
            type="button"
            {...attributes}
            {...listeners}
            onClick={(e) => e.stopPropagation()}
            className="mt-0.5 cursor-grab active:cursor-grabbing opacity-0 group-hover:opacity-100 transition-opacity text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300 absolut left-0"
            title="Drag to reorder"
          >
            <GripVertical className="w-4 h-4" />
          </button>
        )}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            handleToggleTask(task.id, task.completed);
          }}
          disabled={togglingTasks.has(task.id)}
          className="mt-0.5 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 transition-opacity"
          title={task.completed ? 'Mark as incomplete' : 'Mark as complete'}
        >
          {task.completed ? (
            <CheckCircle2 className="w-4 h-4 text-green-600" />
          ) : (
            <>
              <Circle className={`w-4 h-4 ${priorityColor} group-hover:hidden`} />
              <CheckCircle2 className={`w-4 h-4 text-green-600 hidden group-hover:block`} />
            </>
          )}
        </button>
        
        <div className="flex-1 min-w-0">
          <div className="flex items-start gap-2">
            <p
              className={`text-sm transition-all duration-300 ${
                isCompleted
                  ? 'line-through text-gray-400 dark:text-gray-600'
                  : 'text-gray-900 dark:text-gray-100 group-hover:line-through group-hover:opacity-70'
              }`}
            >
              {task.content}
            </p>
            {isHighPriority && !isCompleted && (
              <AlertCircle className={`w-3.5 h-3.5 ${priorityColor} flex-shrink-0 mt-0.5`} />
            )}
          </div>
          
          {task.description && !isCompleted && (
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 line-clamp-2">
              {task.description}
            </p>
          )}
          
          {dueDateStr && (
            <div className="flex items-center gap-1.5 mt-1.5">
              <Calendar className={`w-3 h-3 ${dueDateColor}`} />
              <span className={`text-xs ${dueDateColor}`}>
                {dueDateStr}
              </span>
            </div>
          )}
        </div>
        <PriorityDropdown
          currentPriority={task.priority}
          onPriorityChange={(priority) => handlePriorityChange(task.id, priority)}
          disabled={updatingPriorities.has(task.id) || isCompleted}
        />
      </div>
    );
  };

  const renderTask = (task: TodoistTask, index: number) => {
    return <SortableTask key={task.id} task={task} index={index} />;
  };

  const renderAddTaskRow = () => {
    return (
      <div className="pl-6 flex items-start gap-3 py-2">
        <div className="mt-0.5">
          <Plus className="w-4 h-4 text-gray-400 dark:text-gray-500" />
        </div>
        <input
          ref={newTaskInputRef}
          type="text"
          value={newTaskContent}
          onChange={(e) => setNewTaskContent(e.target.value)}
          onKeyDown={handleNewTaskKeyDown}
          placeholder="Add task"
          disabled={isCreating}
          className="flex-1 text-sm text-gray-900 dark:text-gray-100 placeholder:text-gray-400 dark:placeholder:text-gray-500 bg-transparent border-0 p-0 focus:outline-none focus:ring-0"
        />
      </div>
    );
  };

  const actions: WidgetAction[] = [
    {
      label: 'Add Task',
      onClick: openCreateTaskDrawer,
      icon: <Plus className="w-3 h-3" />,
      variant: 'primary',
    },
  ];

  return (
    <Widget title="Tasks" loading={loading} error={error} actions={actions}>
      {displayTasks && (
        <div className="flex flex-col gap-2">
          {/* Sticky search input */}
          <SearchFilter
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            onKeyDown={handleSearchKeyDown}
            placeholder="Search tasks..."
          />

          {/* Task list */}
          <div ref={listContainerRef} className="flex-1 -ml-3">
            {displayTasks.length === 0 ? (
              <div className="space-y-0">
                {searchQuery.trim() ? (
                  <div className="text-center py-8">
                    <p className="text-sm text-gray-500 dark:text-gray-400">
                      No tasks found matching your search
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="text-center py-8">
                      <p className="text-sm text-gray-500 dark:text-gray-400">
                        No tasks found
                      </p>
                      <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">All caught up!</p>
                    </div>
                    {renderAddTaskRow()}
                  </>
                )}
              </div>
            ) : (
              <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragStart={handleDragStart}
                onDragEnd={handleDragEnd}
              >
                <SortableContext
                  items={displayTasks.map((task) => task.id)}
                  strategy={verticalListSortingStrategy}
                >
                  <div className="space-y-0">
                    {displayTasks.map((task, index) => renderTask(task, index))}
                    {!searchQuery.trim() && renderAddTaskRow()}
                  </div>
                </SortableContext>
              </DndContext>
            )}
          </div>
        </div>
      )}
    </Widget>
  );
}

