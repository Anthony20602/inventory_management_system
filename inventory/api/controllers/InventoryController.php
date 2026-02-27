<?php
/**
 * Inventory Controller
 * Handles all inventory business logic
 */

class InventoryController {
    private $db;
    
    public function __construct() {
        $this->db = Database::getInstance()->getConnection();
    }
    
    /**
     * Get all inventory items with category information
     */
    public function getAllItems() {
        try {
            $query = "SELECT 
                        i.id,
                        i.name,
                        i.quantity,
                        c.name as category,
                        i.status,
                        i.created_at,
                        i.updated_at
                      FROM inventory_items i
                      JOIN categories c ON i.category_id = c.id
                      ORDER BY i.created_at DESC";
            
            $stmt = $this->db->prepare($query);
            $stmt->execute();
            $items = $stmt->fetchAll();
            
            return json_encode([
                'success' => true,
                'data' => $items
            ]);
        } catch (PDOException $e) {
            http_response_code(500);
            return json_encode([
                'success' => false,
                'error' => 'Failed to fetch items: ' . $e->getMessage()
            ]);
        }
    }
    
    /**
     * Get single item by ID
     */
    public function getItem($id) {
        try {
            $query = "SELECT 
                        i.id,
                        i.name,
                        i.quantity,
                        c.name as category,
                        i.category_id,
                        i.status,
                        i.created_at,
                        i.updated_at
                      FROM inventory_items i
                      JOIN categories c ON i.category_id = c.id
                      WHERE i.id = :id";
            
            $stmt = $this->db->prepare($query);
            $stmt->bindParam(':id', $id);
            $stmt->execute();
            $item = $stmt->fetch();
            
            if ($item) {
                return json_encode([
                    'success' => true,
                    'data' => $item
                ]);
            } else {
                http_response_code(404);
                return json_encode([
                    'success' => false,
                    'error' => 'Item not found'
                ]);
            }
        } catch (PDOException $e) {
            http_response_code(500);
            return json_encode([
                'success' => false,
                'error' => 'Failed to fetch item: ' . $e->getMessage()
            ]);
        }
    }
    
    /**
     * Create new inventory item
     */
    public function createItem($data) {
        try {
            // Validate required fields
            if (!isset($data['id']) || !isset($data['name']) || !isset($data['quantity']) || 
                !isset($data['category']) || !isset($data['status'])) {
                http_response_code(400);
                return json_encode([
                    'success' => false,
                    'error' => 'Missing required fields'
                ]);
            }
            
            // Get or create category
            $categoryId = $this->getCategoryIdByName($data['category']);
            if (!$categoryId) {
                $categoryId = $this->createCategory($data['category']);
            }
            
            // Check if ID already exists
            $checkQuery = "SELECT id FROM inventory_items WHERE id = :id";
            $checkStmt = $this->db->prepare($checkQuery);
            $checkStmt->bindParam(':id', $data['id']);
            $checkStmt->execute();
            
            if ($checkStmt->fetch()) {
                http_response_code(400);
                return json_encode([
                    'success' => false,
                    'error' => 'Item with this ID already exists'
                ]);
            }
            
            // Insert new item
            $query = "INSERT INTO inventory_items (id, name, quantity, category_id, status) 
                      VALUES (:id, :name, :quantity, :category_id, :status)";
            
            $stmt = $this->db->prepare($query);
            $stmt->bindParam(':id', $data['id']);
            $stmt->bindParam(':name', $data['name']);
            $stmt->bindParam(':quantity', $data['quantity']);
            $stmt->bindParam(':category_id', $categoryId);
            $stmt->bindParam(':status', $data['status']);
            
            if ($stmt->execute()) {
                AuditController::log('create', $data['id'], $data['name'], "Qty: {$data['quantity']}, Status: {$data['status']}");
                return $this->getItem($data['id']);
            } else {
                http_response_code(500);
                return json_encode([
                    'success' => false,
                    'error' => 'Failed to create item'
                ]);
            }
        } catch (PDOException $e) {
            http_response_code(500);
            return json_encode([
                'success' => false,
                'error' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }
    
    /**
     * Update existing inventory item
     */
    public function updateItem($id, $data) {
        try {
            // Check if item exists
            $checkQuery = "SELECT id FROM inventory_items WHERE id = :id";
            $checkStmt = $this->db->prepare($checkQuery);
            $checkStmt->bindParam(':id', $id);
            $checkStmt->execute();
            
            if (!$checkStmt->fetch()) {
                http_response_code(404);
                return json_encode([
                    'success' => false,
                    'error' => 'Item not found'
                ]);
            }
            
            // Get or create category if provided
            if (isset($data['category'])) {
                $categoryId = $this->getCategoryIdByName($data['category']);
                if (!$categoryId) {
                    $categoryId = $this->createCategory($data['category']);
                }
            }
            
            // Build update query dynamically
            $updateFields = [];
            $params = [':id' => $id];
            
            if (isset($data['name'])) {
                $updateFields[] = "name = :name";
                $params[':name'] = $data['name'];
            }
            if (isset($data['quantity'])) {
                $updateFields[] = "quantity = :quantity";
                $params[':quantity'] = $data['quantity'];
            }
            if (isset($categoryId)) {
                $updateFields[] = "category_id = :category_id";
                $params[':category_id'] = $categoryId;
            }
            if (isset($data['status'])) {
                $updateFields[] = "status = :status";
                $params[':status'] = $data['status'];
            }
            
            if (empty($updateFields)) {
                http_response_code(400);
                return json_encode([
                    'success' => false,
                    'error' => 'No fields to update'
                ]);
            }
            
            $query = "UPDATE inventory_items SET " . implode(', ', $updateFields) . " WHERE id = :id";
            $stmt = $this->db->prepare($query);
            
            $logName = $data['name'] ?? $id;
            if ($stmt->execute($params)) {
                AuditController::log('update', $id, $logName, 'Fields: ' . implode(', ', $updateFields));
                return $this->getItem($id);
            } else {
                http_response_code(500);
                return json_encode([
                    'success' => false,
                    'error' => 'Failed to update item'
                ]);
            }
        } catch (PDOException $e) {
            http_response_code(500);
            return json_encode([
                'success' => false,
                'error' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }
    
    /**
     * Delete inventory item
     */
    public function deleteItem($id) {
        try {
            // Fetch name before deleting for the audit log
            $nameStmt = $this->db->prepare("SELECT name FROM inventory_items WHERE id = :id");
            $nameStmt->execute([':id' => $id]);
            $nameRow  = $nameStmt->fetch();
            $itemName = $nameRow ? $nameRow['name'] : $id;

            $query = "DELETE FROM inventory_items WHERE id = :id";
            $stmt = $this->db->prepare($query);
            $stmt->bindParam(':id', $id);
            
            if ($stmt->execute()) {
                if ($stmt->rowCount() > 0) {
                    AuditController::log('delete', $id, $itemName);
                    return json_encode([
                        'success' => true,
                        'message' => 'Item deleted successfully'
                    ]);
                } else {
                    http_response_code(404);
                    return json_encode([
                        'success' => false,
                        'error' => 'Item not found'
                    ]);
                }
            } else {
                http_response_code(500);
                return json_encode([
                    'success' => false,
                    'error' => 'Failed to delete item'
                ]);
            }
        } catch (PDOException $e) {
            http_response_code(500);
            return json_encode([
                'success' => false,
                'error' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }
    
    /**
     * Get all categories
     */
    public function getCategories() {
        try {
            $query = "SELECT id, name FROM categories ORDER BY name ASC";
            $stmt = $this->db->prepare($query);
            $stmt->execute();
            $categories = $stmt->fetchAll();
            
            return json_encode([
                'success' => true,
                'data' => $categories
            ]);
        } catch (PDOException $e) {
            http_response_code(500);
            return json_encode([
                'success' => false,
                'error' => 'Failed to fetch categories: ' . $e->getMessage()
            ]);
        }
    }
    
    /**
     * Get inventory statistics
     */
    public function getStatistics() {
        try {
            $query = "SELECT 
                        COUNT(*) as total,
                        SUM(CASE WHEN status = 'inStock' THEN 1 ELSE 0 END) as inStock,
                        SUM(CASE WHEN status = 'lowStock' THEN 1 ELSE 0 END) as lowStock,
                        SUM(CASE WHEN status = 'ordered' THEN 1 ELSE 0 END) as ordered,
                        SUM(CASE WHEN status = 'discontinued' THEN 1 ELSE 0 END) as discontinued
                      FROM inventory_items";
            
            $stmt = $this->db->prepare($query);
            $stmt->execute();
            $stats = $stmt->fetch();
            
            return json_encode([
                'success' => true,
                'data' => $stats
            ]);
        } catch (PDOException $e) {
            http_response_code(500);
            return json_encode([
                'success' => false,
                'error' => 'Failed to fetch statistics: ' . $e->getMessage()
            ]);
        }
    }
    
    /**
     * Helper: Get category ID by name
     */
    private function getCategoryIdByName($categoryName) {
        $query = "SELECT id FROM categories WHERE name = :name";
        $stmt = $this->db->prepare($query);
        $stmt->bindParam(':name', $categoryName);
        $stmt->execute();
        $result = $stmt->fetch();
        return $result ? $result['id'] : null;
    }
    
    /**
     * Helper: Create new category
     */
    private function createCategory($categoryName) {
        $query = "INSERT INTO categories (name) VALUES (:name)";
        $stmt = $this->db->prepare($query);
        $stmt->bindParam(':name', $categoryName);
        $stmt->execute();
        return $this->db->lastInsertId();
    }
}
