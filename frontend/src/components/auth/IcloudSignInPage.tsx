import { useState, useEffect } from 'react';
import type { FormEvent } from 'react';

export function IcloudSignInPage() {
  const [email, setEmail] = useState('');
  const [appSpecificPassword, setAppSpecificPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  // Get widgetId from URL query params
  const searchParams = new URLSearchParams(window.location.search);
  const widgetId = searchParams.get('widgetId');
  const urlError = searchParams.get('error');
  

  useEffect(() => {
    // If there's an error in URL params, display it
    if (urlError) {
      setError(decodeURIComponent(urlError));
      // Clear error from URL but preserve widgetId
      const newSearchParams = new URLSearchParams(window.location.search);
      newSearchParams.delete('error');
      if (widgetId) {
        newSearchParams.set('widgetId', widgetId);
      }
      window.history.replaceState({}, '', `${window.location.pathname}?${newSearchParams.toString()}`);
    }
  }, [urlError, widgetId]);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    
    // Validate before allowing form submission
    if (!widgetId) {
      setError('Widget ID is missing. Please try again from the calendar widget.');
      return;
    }

    if (!email.trim() || !appSpecificPassword.trim()) {
      setError('Please enter both email and app-specific password');
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      // Submit form data using URLSearchParams to send as application/x-www-form-urlencoded
      // Re-extract widgetId from URL to ensure we have the latest value
      const currentSearchParams = new URLSearchParams(window.location.search);
      const currentWidgetId = currentSearchParams.get('widgetId') || widgetId;
      
      if (!currentWidgetId) {
        setError('Widget ID is missing. Please try again from the calendar widget.');
        setIsSubmitting(false);
        return;
      }
      
      // Use URLSearchParams to send as application/x-www-form-urlencoded (not multipart/form-data)
      const formData = new URLSearchParams();
      formData.append('widgetId', currentWidgetId);
      formData.append('email', email.trim());
      formData.append('appSpecificPassword', appSpecificPassword.trim());

      // Use a form submission approach that works better with redirects
      // Create a temporary form and submit it to let the browser handle redirects naturally
      const tempForm = document.createElement('form');
      tempForm.method = 'POST';
      tempForm.action = '/api/auth/icloud/submit';
      tempForm.style.display = 'none';
      
      const widgetIdInput = document.createElement('input');
      widgetIdInput.type = 'hidden';
      widgetIdInput.name = 'widgetId';
      widgetIdInput.value = currentWidgetId;
      tempForm.appendChild(widgetIdInput);
      
      const emailInput = document.createElement('input');
      emailInput.type = 'hidden';
      emailInput.name = 'email';
      emailInput.value = email.trim();
      tempForm.appendChild(emailInput);
      
      const passwordInput = document.createElement('input');
      passwordInput.type = 'hidden';
      passwordInput.name = 'appSpecificPassword';
      passwordInput.value = appSpecificPassword.trim();
      tempForm.appendChild(passwordInput);
      
      document.body.appendChild(tempForm);
      tempForm.submit();
      
      // Form submission will cause page navigation, so we won't reach here
      // But keep this for error handling if submission fails somehow
      return;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to connect iCloud account. Please try again.');
      setIsSubmitting(false);
    }
  };

  if (!widgetId) {
    return (
      <div className="min-h-screen bg-subtle flex items-center justify-center p-4">
        <div className="bg-white dark:bg-gray-900 rounded-lg shadow-lg p-6 max-w-md w-full border border-gray-200 dark:border-gray-700">
          <h1 className="text-xl font-semibold text-gray-900 dark:text-gray-100 mb-4">iCloud Sign-In</h1>
          <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
            Widget ID is missing. Please try again from the calendar widget.
          </p>
          <button
            onClick={() => window.location.href = '/'}
            className="w-full px-4 py-2 bg-blue-600 dark:bg-blue-500 text-white rounded-lg hover:bg-blue-700 dark:hover:bg-blue-600 transition-colors"
          >
            Go to Dashboard
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-subtle flex items-center justify-center p-4">
      <div className="bg-white dark:bg-gray-900 rounded-lg shadow-lg p-6 max-w-md w-full border border-gray-200 dark:border-gray-700">
        <h1 className="text-xl font-semibold text-gray-900 dark:text-gray-100 mb-2">Connect iCloud Calendar</h1>
        <p className="text-sm text-gray-600 dark:text-gray-400 mb-6">
          Enter your iCloud credentials to connect your calendar
        </p>

        {error && (
          <div className="mb-4 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-md">
            <p className="text-sm text-red-800 dark:text-red-200">{error}</p>
          </div>
        )}

        <form 
          onSubmit={handleSubmit}
          className="space-y-4"
        >
          <div>
            <label htmlFor="email" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              iCloud Email
            </label>
            <input
              id="email"
              name="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="your.email@icloud.com"
              required
              disabled={isSubmitting}
              className="w-full px-3 py-2 text-sm bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900 dark:text-gray-100 disabled:bg-gray-100 dark:disabled:bg-gray-800 disabled:cursor-not-allowed"
            />
          </div>

          <div>
            <label htmlFor="password" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              App-Specific Password
            </label>
            <input
              id="password"
              name="appSpecificPassword"
              type="password"
              value={appSpecificPassword}
              onChange={(e) => setAppSpecificPassword(e.target.value)}
              placeholder="Enter app-specific password"
              required
              disabled={isSubmitting}
              className="w-full px-3 py-2 text-sm bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900 dark:text-gray-100 disabled:bg-gray-100 dark:disabled:bg-gray-800 disabled:cursor-not-allowed"
            />
            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
              Generate an app-specific password at{' '}
              <a
                href="https://appleid.apple.com"
                target="_blank"
                rel="noopener noreferrer"
                className="text-blue-600 dark:text-blue-400 hover:underline"
              >
                appleid.apple.com
              </a>
            </p>
          </div>

          <div className="flex gap-3 pt-2">
            <button
              type="submit"
              disabled={isSubmitting || !email.trim() || !appSpecificPassword.trim()}
              className="flex-1 px-4 py-2 text-sm bg-blue-600 dark:bg-blue-500 text-white rounded-lg hover:bg-blue-700 dark:hover:bg-blue-600 disabled:bg-gray-300 dark:disabled:bg-gray-700 disabled:cursor-not-allowed transition-colors"
            >
              {isSubmitting ? 'Connecting...' : 'Connect Account'}
            </button>
            <button
              type="button"
              onClick={() => window.location.href = '/'}
              disabled={isSubmitting}
              className="px-4 py-2 text-sm bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-300 dark:hover:bg-gray-600 disabled:bg-gray-100 dark:disabled:bg-gray-800 disabled:cursor-not-allowed transition-colors"
            >
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

