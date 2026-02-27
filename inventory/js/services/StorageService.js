import { InventoryItem } from '../models/InventoryItem.js';

export class StorageService {
    static API_BASE_URL = 'api/index.php';

    /**
     * Fetch all items from API
     */
    static async loadItems() {
        try {
            const response = await fetch(`${this.API_BASE_URL}?action=items`);
            const result = await response.json();
            
            if (result.success && result.data) {
                return result.data.map(item => InventoryItem.fromJSON(item));
            }
            return [];
        } catch (error) {
            console.error('Error loading items from API:', error);
            throw error;
        }
    }

    /**
     * Get statistics from API
     */
    static async getStatistics() {
        try {
            const response = await fetch(`${this.API_BASE_URL}?action=statistics`);
            const result = await response.json();
            
            if (result.success && result.data) {
                return result.data;
            }
            return null;
        } catch (error) {
            console.error('Error loading statistics from API:', error);
            throw error;
        }
    }

    /**
     * Get categories from API
     */
    static async getCategories() {
        try {
            const response = await fetch(`${this.API_BASE_URL}?action=categories`);
            const result = await response.json();
            
            if (result.success && result.data) {
                return result.data;
            }
            return [];
        } catch (error) {
            console.error('Error loading categories from API:', error);
            throw error;
        }
    }

    /**
     * Create new item via API
     */
    static async createItem(item) {
        try {
            const response = await fetch(this.API_BASE_URL, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    action: 'create',
                    ...item.toJSON()
                })
            });
            
            const result = await response.json();
            
            if (result.success && result.data) {
                return InventoryItem.fromJSON(result.data);
            } else {
                throw new Error(result.error || 'Failed to create item');
            }
        } catch (error) {
            console.error('Error creating item via API:', error);
            throw error;
        }
    }

    /**
     * Update item via API
     */
    static async updateItem(item) {
        try {
            const response = await fetch(this.API_BASE_URL, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(item.toJSON())
            });
            
            const result = await response.json();
            
            if (result.success && result.data) {
                return InventoryItem.fromJSON(result.data);
            } else {
                throw new Error(result.error || 'Failed to update item');
            }
        } catch (error) {
            console.error('Error updating item via API:', error);
            throw error;
        }
    }

    /**
     * Delete item via API
     */
    static async deleteItem(itemId) {
        try {
            const response = await fetch(this.API_BASE_URL, {
                method: 'DELETE',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ id: itemId })
            });
            
            const result = await response.json();
            
            if (!result.success) {
                throw new Error(result.error || 'Failed to delete item');
            }
            
            return result;
        } catch (error) {
            console.error('Error deleting item via API:', error);
            throw error;
        }
    }
}
