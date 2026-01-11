# API Documentation

## Base URL

Development: `https://localhost:3001/api`

## Authentication

Currently, the API does not require authentication. This should be added for production use.

## Widget Endpoints

### List All Widgets

**GET** `/widgets`

Returns a list of all widgets configured in the system.

**Response:**
```json
[
  {
    "id": "507f1f77bcf86cd799439011",
    "type": "weather",
    "title": "Weather Widget",
    "position": { "x": 0, "y": 0 },
    "size": { "width": 1, "height": 1 },
    "dataSource": {
      "type": "weather",
      "config": { "location": "London" }
    },
    "refreshInterval": 300,
    "createdAt": "2025-01-02T10:00:00.000Z",
    "updatedAt": "2025-01-02T10:00:00.000Z"
  }
]
```

**Status Codes:**
- `200 OK` - Success
- `500 Internal Server Error` - Server error

---

### Get Widget by ID

**GET** `/widgets/:id`

Returns a specific widget by its ID.

**Parameters:**
- `id` (path) - Widget ID

**Response:**
```json
{
  "id": "507f1f77bcf86cd799439011",
  "type": "weather",
  "title": "Weather Widget",
  "position": { "x": 0, "y": 0 },
  "size": { "width": 1, "height": 1 },
  "dataSource": {
    "type": "weather",
    "config": { "location": "London" }
  },
  "refreshInterval": 300,
  "createdAt": "2025-01-02T10:00:00.000Z",
  "updatedAt": "2025-01-02T10:00:00.000Z"
}
```

**Status Codes:**
- `200 OK` - Success
- `404 Not Found` - Widget not found
- `500 Internal Server Error` - Server error

---

### Create Widget

**POST** `/widgets`

Creates a new widget.

**Request Body:**
```json
{
  "type": "weather",
  "title": "Weather Widget",
  "position": { "x": 0, "y": 0 },
  "size": { "width": 1, "height": 1 },
  "dataSource": {
    "type": "weather",
    "config": { "location": "London" }
  },
  "refreshInterval": 300
}
```

**Required Fields:**
- `type` - Widget type identifier
- `title` - Display title
- `position` - Grid position object with `x` and `y`
- `size` - Widget size object with `width` and `height`
- `dataSource` - Data source configuration object

**Optional Fields:**
- `refreshInterval` - Refresh interval in seconds

**Response:**
```json
{
  "id": "507f1f77bcf86cd799439011",
  "type": "weather",
  "title": "Weather Widget",
  "position": { "x": 0, "y": 0 },
  "size": { "width": 1, "height": 1 },
  "dataSource": {
    "type": "weather",
    "config": { "location": "London" }
  },
  "refreshInterval": 300,
  "createdAt": "2025-01-02T10:00:00.000Z",
  "updatedAt": "2025-01-02T10:00:00.000Z"
}
```

**Status Codes:**
- `201 Created` - Widget created successfully
- `400 Bad Request` - Invalid request data
- `500 Internal Server Error` - Server error

---

### Update Widget

**PUT** `/widgets/:id`

Updates an existing widget.

**Parameters:**
- `id` (path) - Widget ID

**Request Body:**
```json
{
  "title": "Updated Weather Widget",
  "refreshInterval": 600
}
```

All fields are optional. Only provided fields will be updated.

**Response:**
```json
{
  "id": "507f1f77bcf86cd799439011",
  "type": "weather",
  "title": "Updated Weather Widget",
  "position": { "x": 0, "y": 0 },
  "size": { "width": 1, "height": 1 },
  "dataSource": {
    "type": "weather",
    "config": { "location": "London" }
  },
  "refreshInterval": 600,
  "createdAt": "2025-01-02T10:00:00.000Z",
  "updatedAt": "2025-01-02T10:05:00.000Z"
}
```

**Status Codes:**
- `200 OK` - Widget updated successfully
- `400 Bad Request` - Invalid request data
- `404 Not Found` - Widget not found
- `500 Internal Server Error` - Server error

---

### Delete Widget

**DELETE** `/widgets/:id`

Deletes a widget by ID.

**Parameters:**
- `id` (path) - Widget ID

**Response:**
No content body.

**Status Codes:**
- `204 No Content` - Widget deleted successfully
- `404 Not Found` - Widget not found
- `500 Internal Server Error` - Server error

---

### Get Widget Data

**GET** `/widgets/:id/data`

Fetches the current data for a widget by executing its data source configuration.

**Parameters:**
- `id` (path) - Widget ID

**Response (Weather Example):**
```json
{
  "temperature": 22,
  "condition": "Sunny",
  "humidity": 65,
  "windSpeed": 15,
  "location": "London"
}
```

**Status Codes:**
- `200 OK` - Data fetched successfully
- `404 Not Found` - Widget not found
- `500 Internal Server Error` - Data source error or server error

---

## Dashboard Endpoints

### Get Dashboard Layout

**GET** `/dashboard`

Returns the current dashboard layout configuration.

**Response:**
```json
{
  "id": "507f1f77bcf86cd799439012",
  "layout": {
    "columns": 4,
    "rows": 4
  },
  "widgets": [
    "507f1f77bcf86cd799439011",
    "507f1f77bcf86cd799439013"
  ],
  "createdAt": "2025-01-02T10:00:00.000Z",
  "updatedAt": "2025-01-02T10:00:00.000Z"
}
```

If no dashboard exists, a default one is created automatically.

**Status Codes:**
- `200 OK` - Success
- `500 Internal Server Error` - Server error

---

### Update Dashboard Layout

**PUT** `/dashboard`

Updates the dashboard layout configuration.

**Request Body:**
```json
{
  "layout": {
    "columns": 4,
    "rows": 4
  },
  "widgets": [
    "507f1f77bcf86cd799439011",
    "507f1f77bcf86cd799439013"
  ]
}
```

All fields are optional. If no dashboard exists, one will be created.

**Response:**
```json
{
  "id": "507f1f77bcf86cd799439012",
  "layout": {
    "columns": 4,
    "rows": 4
  },
  "widgets": [
    "507f1f77bcf86cd799439011",
    "507f1f77bcf86cd799439013"
  ],
  "createdAt": "2025-01-02T10:00:00.000Z",
  "updatedAt": "2025-01-02T10:05:00.000Z"
}
```

**Status Codes:**
- `200 OK` - Dashboard updated successfully
- `400 Bad Request` - Invalid request data
- `500 Internal Server Error` - Server error

---

## Data Source Endpoints

### Fetch Data from Data Source

**POST** `/data-sources/fetch`

Directly fetches data from a data source without creating a widget. Useful for testing data source configurations.

**Request Body:**
```json
{
  "type": "weather",
  "config": {
    "location": "London"
  }
}
```

**Required Fields:**
- `type` - Data source type: `"rest" | "database" | "filesystem" | "weather"`
- `config` - Data source specific configuration

**Response (Weather Example):**
```json
{
  "temperature": 22,
  "condition": "Sunny",
  "humidity": 65,
  "windSpeed": 15,
  "location": "London"
}
```

**REST API Data Source Config:**
```json
{
  "type": "rest",
  "config": {
    "url": "https://api.example.com/data",
    "method": "GET",
    "headers": {
      "Authorization": "Bearer token"
    }
  }
}
```

**Status Codes:**
- `200 OK` - Data fetched successfully
- `400 Bad Request` - Invalid data source configuration
- `500 Internal Server Error` - Data source error or server error

---

## Error Responses

All error responses follow this format:

```json
{
  "error": "Error message describing what went wrong"
}
```

## Rate Limiting

Currently, there is no rate limiting implemented. This should be added for production use.

## CORS

CORS is enabled for all origins in development. In production, configure CORS to only allow your frontend domain.


