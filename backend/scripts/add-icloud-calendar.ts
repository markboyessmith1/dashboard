import dotenv from 'dotenv';
import { connectDatabase, closeDatabase } from '../src/config/database';
import { widgetService } from '../src/services/widgetService';

dotenv.config();

async function addiCloudCalendar() {
  try {
    await connectDatabase();
    
    // Find all Google Calendar widgets
    const widgets = await widgetService.getAllWidgets();
    const googleCalendarWidgets = widgets.filter(w => w.type === 'googlecalendar');
    
    if (googleCalendarWidgets.length === 0) {
      console.error('No Google Calendar widget found. Please create one first.');
      process.exit(1);
    }
    
    // Use the first Google Calendar widget (or you can specify which one)
    const widget = googleCalendarWidgets[0];
    console.log(`Found Google Calendar widget: ${widget.id} (${widget.title})`);
    
    // Check if already authenticated
    if (!widget.dataSource.config?.accessToken) {
      console.error('Widget is not authenticated. Please connect your Google account first.');
      console.log('To authenticate, visit: /api/auth/google?widgetId=' + widget.id);
      process.exit(1);
    }
    
    // Add the iCloud calendar
    const email = 'ritchandmark@icloud.com';
    console.log(`Adding iCloud calendar for ${email}...`);
    
    try {
      const result = await widgetService.addCalendarByEmail(widget.id, email);
      console.log(`✓ Successfully added calendar: ${result.summary} (ID: ${result.calendarId})`);
    } catch (error) {
      console.error('Failed to add calendar:', error instanceof Error ? error.message : error);
      console.log('\nNote: If the calendar was not found, make sure:');
      console.log('1. The iCloud calendar is subscribed to your Google Calendar');
      console.log('2. You have access to view the calendar');
      console.log('3. The calendar ID might be different - check the calendar settings in Google Calendar');
      process.exit(1);
    }
    
    await closeDatabase();
    console.log('\n✓ Calendar added successfully!');
  } catch (error) {
    console.error('Error:', error);
    await closeDatabase();
    process.exit(1);
  }
}

addiCloudCalendar();





