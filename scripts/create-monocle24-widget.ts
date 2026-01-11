import axios from 'axios';

const API_BASE_URL = process.env.API_URL || 'http://localhost:3000/api';

async function createMonocle24Widget() {
  try {
    const widgetData = {
      type: 'monocle24',
      title: 'Monocle 24',
      position: { x: 2, y: 1 }, // Second row, last column
      size: { width: 1, height: 1 },
      dataSource: {
        type: 'monocle24',
        config: {},
      },
      refreshInterval: 3600, // 1 hour
    };

    console.log('Creating Monocle 24 widget...');
    const response = await axios.post(`${API_BASE_URL}/widgets`, widgetData);
    
    console.log('✅ Widget created successfully!');
    console.log('Widget ID:', response.data.id);
    console.log('Position:', response.data.position);
    console.log('Full widget data:', JSON.stringify(response.data, null, 2));
  } catch (error) {
    if (axios.isAxiosError(error)) {
      console.error('❌ Error creating widget:');
      console.error('Status:', error.response?.status);
      console.error('Message:', error.response?.data?.error || error.message);
      if (error.response?.data) {
        console.error('Response:', JSON.stringify(error.response.data, null, 2));
      }
    } else {
      console.error('❌ Unexpected error:', error);
    }
    process.exit(1);
  }
}

createMonocle24Widget();

