export const ItemStatus = {
    IN_STOCK: 'inStock',
    LOW_STOCK: 'lowStock',
    ORDERED: 'ordered',
    DISCONTINUED: 'discontinued'
};

export const StatusConfig = {
    [ItemStatus.IN_STOCK]: {
        label: 'In Stock',
        color: '#22C55E',
        className: 'in-stock'
    },
    [ItemStatus.LOW_STOCK]: {
        label: 'Low Stock',
        color: '#F97316',
        className: 'low-stock'
    },
    [ItemStatus.ORDERED]: {
        label: 'Ordered',
        color: '#2563EB',
        className: 'ordered'
    },
    [ItemStatus.DISCONTINUED]: {
        label: 'Discontinued',
        color: '#64748B',
        className: 'discontinued'
    }
};

export class InventoryItem {
    constructor(id, name, quantity, category, status) {
        this.id = id;
        this.name = name;
        this.quantity = quantity;
        this.category = category;
        this.status = status;
    }

    static fromJSON(json) {
        return new InventoryItem(
            json.id,
            json.name,
            json.quantity,
            json.category,
            json.status
        );
    }

    toJSON() {
        return {
            id: this.id,
            name: this.name,
            quantity: this.quantity,
            category: this.category,
            status: this.status
        };
    }

    copyWith(updates) {
        return new InventoryItem(
            updates.id ?? this.id,
            updates.name ?? this.name,
            updates.quantity ?? this.quantity,
            updates.category ?? this.category,
            updates.status ?? this.status
        );
    }
}
