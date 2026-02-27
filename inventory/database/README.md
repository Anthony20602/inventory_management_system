# Aspire Inventory Management System - Database Setup Guide

## Prerequisites
- XAMPP installed with Apache and MySQL running
- Web browser

## Installation Steps

### 1. Import Database

#### Option A: Using phpMyAdmin (Recommended)
1. Open your web browser and go to: `http://localhost/phpmyadmin`
2. Click on "Import" tab
3. Click "Choose File" and select `/aspire_project/database/schema.sql`
4. Click "Go" button at the bottom
5. You should see a success message

#### Option B: Using MySQL Command Line
1. Open Command Prompt or Terminal
2. Navigate to MySQL bin directory (usually `C:\xampp\mysql\bin`)
3. Run the following command:
   ```
   mysql -u root -p < C:\xampp\htdocs\aspire_project\database\schema.sql
   ```
4. Press Enter (leave password blank if you haven't set one)

### 2. Verify Database Installation

1. Go to phpMyAdmin: `http://localhost/phpmyadmin`
2. You should see a database called `aspire_inventory`
3. Click on it and verify you see two tables:
   - `categories` (with 5 entries)
   - `inventory_items` (with 15 entries)

### 3. Configure Database Connection (if needed)

If your MySQL setup is different, edit `/aspire_project/api/config/database.php`:

```php
private $host = 'localhost';      // Your MySQL host
private $database = 'aspire_inventory';
private $username = 'root';        // Your MySQL username
private $password = '';            // Your MySQL password (usually empty for XAMPP)
```

### 4. Test the API

1. Open your browser and go to: `http://localhost/aspire_project/api/index.php?action=items`
2. You should see a JSON response with all inventory items
3. Test statistics: `http://localhost/aspire_project/api/index.php?action=statistics`
4. Test categories: `http://localhost/aspire_project/api/index.php?action=categories`

### 5. Launch the Application

1. Open your browser and go to: `http://localhost/aspire_project/`
2. The application should load and display inventory items from the database

## Database Structure

### Table: categories
- `id` - Auto-increment primary key
- `name` - Category name (unique)
- `description` - Category description
- `created_at` - Timestamp
- `updated_at` - Timestamp

### Table: inventory_items
- `id` - Primary key (e.g., 'INV-001')
- `name` - Item name
- `quantity` - Stock quantity
- `category_id` - Foreign key to categories table
- `status` - Enum: 'inStock', 'lowStock', 'ordered', 'discontinued'
- `created_at` - Timestamp
- `updated_at` - Timestamp

## API Endpoints

### GET Requests
- `?action=items` - Get all inventory items
- `?action=item&id=INV-001` - Get single item
- `?action=categories` - Get all categories
- `?action=statistics` - Get inventory statistics

### POST Request
```javascript
{
  "action": "create",
  "id": "INV-016",
  "name": "New Item",
  "quantity": 10,
  "category": "Electronics",
  "status": "inStock"
}
```

### PUT Request
```javascript
{
  "id": "INV-001",
  "name": "Updated Name",
  "quantity": 50,
  "category": "Electronics",
  "status": "inStock"
}
```

### DELETE Request
```javascript
{
  "id": "INV-001"
}
```

## Troubleshooting

### Error: "Database connection failed"
- Make sure MySQL is running in XAMPP Control Panel
- Check database credentials in `/api/config/database.php`
- Verify database exists in phpMyAdmin

### Error: "Table doesn't exist"
- Re-import the schema.sql file
- Check phpMyAdmin to see if tables were created

### CORS Errors
- The API includes CORS headers for local development
- If issues persist, check browser console for specific errors

### Items not loading
- Open browser console (F12) and check for errors
- Verify API is working by visiting endpoints directly
- Check that Apache and MySQL are both running in XAMPP

## Additional Notes

- All data is now stored in MySQL database
- localStorage is no longer used
- The application automatically fetches data from the API
- Changes (add/edit/delete) are immediately saved to the database
