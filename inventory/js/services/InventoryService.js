import { InventoryItem, ItemStatus } from '../models/InventoryItem.js';
import { StorageService } from './StorageService.js';

export class InventoryService {
    constructor() {
        this.items = [];
        this.listeners = new Set();
    }

    async initialize() {
        try {
            this.items = await StorageService.loadItems();
            this.notifyListeners();
        } catch (error) {
            console.error('Failed to initialize inventory service:', error);
            throw error;
        }
    }

    subscribe(callback) {
        this.listeners.add(callback);
        return () => this.listeners.delete(callback);
    }

    notifyListeners() {
        this.listeners.forEach(callback => callback(this.items));
    }

    getItems() {
        return [...this.items];
    }

    async addItem(item) {
        try {
            // Check if item with this ID exists
            if (this.items.some(i => i.id === item.id)) {
                throw new Error('Item with this ID already exists');
            }
            
            // Create item via API
            const newItem = await StorageService.createItem(item);
            this.items.push(newItem);
            this.notifyListeners();
            return newItem;
        } catch (error) {
            console.error('Error adding item:', error);
            throw error;
        }
    }

    async updateItem(updatedItem) {
        try {
            const index = this.items.findIndex(i => i.id === updatedItem.id);
            if (index === -1) {
                throw new Error('Item not found');
            }
            
            // Update item via API
            const updated = await StorageService.updateItem(updatedItem);
            this.items[index] = updated;
            this.notifyListeners();
            return updated;
        } catch (error) {
            console.error('Error updating item:', error);
            throw error;
        }
    }

    async deleteItem(itemId) {
        try {
            const index = this.items.findIndex(i => i.id === itemId);
            if (index === -1) {
                throw new Error('Item not found');
            }
            
            // Delete item via API
            await StorageService.deleteItem(itemId);
            this.items.splice(index, 1);
            this.notifyListeners();
        } catch (error) {
            console.error('Error deleting item:', error);
            throw error;
        }
    }

    getCategories() {
        const categories = [...new Set(this.items.map(i => i.category))];
        return categories.sort();
    }

    filterItems(searchQuery, categoryFilter, statusFilter) {
        return this.items.filter(item => {
            const matchesSearch = 
                item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                item.category.toLowerCase().includes(searchQuery.toLowerCase());
            
            const matchesCategory = !categoryFilter || item.category === categoryFilter;
            const matchesStatus = !statusFilter || item.status === statusFilter;
            
            return matchesSearch && matchesCategory && matchesStatus;
        });
    }

    getStatistics() {
        return {
            total: this.items.length,
            inStock: this.items.filter(i => i.status === ItemStatus.IN_STOCK).length,
            lowStock: this.items.filter(i => i.status === ItemStatus.LOW_STOCK).length,
            ordered: this.items.filter(i => i.status === ItemStatus.ORDERED).length,
            discontinued: this.items.filter(i => i.status === ItemStatus.DISCONTINUED).length
        };
    }
}
