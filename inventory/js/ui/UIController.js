import { StatusConfig } from '../models/InventoryItem.js';

export class UIController {
    constructor() {
        this.elements = {
            loadingScreen: document.getElementById('loading-screen'),
            contentWrapper: document.getElementById('content-wrapper'),
            
            totalItems: document.getElementById('total-items'),
            inStockCount: document.getElementById('in-stock-count'),
            lowStockCount: document.getElementById('low-stock-count'),
            orderedCount: document.getElementById('ordered-count'),
            discontinuedCount: document.getElementById('discontinued-count'),
            
            searchInput: document.getElementById('search-input'),
            categoryFilter: document.getElementById('category-filter'),
            statusFilter: document.getElementById('status-filter'),
            
            inventoryTbody: document.getElementById('inventory-tbody'),
            emptyState: document.getElementById('empty-state'),
            itemsCount: document.getElementById('items-count'),
            
            addItemBtn: document.getElementById('add-item-btn'),
            modalOverlay: document.getElementById('modal-overlay'),
            modalTitle: document.getElementById('modal-title'),
            modalClose: document.getElementById('modal-close'),
            itemForm: document.getElementById('item-form'),
            cancelBtn: document.getElementById('cancel-btn'),
            submitBtn: document.getElementById('submit-btn'),
            
            itemId: document.getElementById('item-id'),
            itemName: document.getElementById('item-name'),
            itemQuantity: document.getElementById('item-quantity'),
            itemCategory: document.getElementById('item-category'),
            itemStatus: document.getElementById('item-status'),
            
            deleteModal: document.getElementById('delete-modal'),
            deleteModalClose: document.getElementById('delete-modal-close'),
            deleteMessage: document.getElementById('delete-message'),
            deleteCancelBtn: document.getElementById('delete-cancel-btn'),
            deleteConfirmBtn: document.getElementById('delete-confirm-btn')
        };
    }

    showLoading() {
        this.elements.loadingScreen.style.display = 'flex';
        this.elements.contentWrapper.style.display = 'none';
    }

    hideLoading() {
        this.elements.loadingScreen.style.display = 'none';
        this.elements.contentWrapper.style.display = 'flex';
    }

    updateStatistics(stats) {
        this.elements.totalItems.textContent = stats.total;
        this.elements.inStockCount.textContent = stats.inStock;
        this.elements.lowStockCount.textContent = stats.lowStock;
        this.elements.orderedCount.textContent = stats.ordered;
        this.elements.discontinuedCount.textContent = stats.discontinued;
    }

    updateCategories(categories) {
        const currentValue = this.elements.categoryFilter.value;
        this.elements.categoryFilter.innerHTML = '<option value="">All Categories</option>';
        
        categories.forEach(category => {
            const option = document.createElement('option');
            option.value = category;
            option.textContent = category;
            this.elements.categoryFilter.appendChild(option);
        });
        
        if (categories.includes(currentValue)) {
            this.elements.categoryFilter.value = currentValue;
        }
    }

    renderItems(items, filteredCount, totalCount) {
        this.elements.inventoryTbody.innerHTML = '';
        
        if (items.length === 0) {
            this.elements.emptyState.style.display = 'flex';
        } else {
            this.elements.emptyState.style.display = 'none';
            items.forEach(item => {
                const row = this.createItemRow(item);
                this.elements.inventoryTbody.appendChild(row);
            });
        }
        
        this.elements.itemsCount.textContent = `Showing ${filteredCount} of ${totalCount} items`;
    }

    createItemRow(item) {
        const tr = document.createElement('tr');
        tr.dataset.itemId = item.id;
        
        const statusConfig = StatusConfig[item.status];
        
        tr.innerHTML = `
            <td><span class="item-id">${this.escapeHtml(item.id)}</span></td>
            <td><span class="item-name">${this.escapeHtml(item.name)}</span></td>
            <td><span class="item-category">${this.escapeHtml(item.category)}</span></td>
            <td><span class="item-quantity">${item.quantity}</span></td>
            <td>
                <span class="status-badge ${statusConfig.className}">
                    <span class="status-indicator"></span>
                    <span>${statusConfig.label}</span>
                </span>
            </td>
            <td>
                <div class="action-buttons">
                    <button class="btn-icon btn-edit" data-action="edit" title="Edit">
                        <span class="material-icons">edit</span>
                    </button>
                    <button class="btn-icon btn-delete" data-action="delete" title="Delete">
                        <span class="material-icons">delete</span>
                    </button>
                </div>
            </td>
        `;
        
        return tr;
    }

    showModal(title, item = null) {
        this.elements.modalTitle.textContent = title;
        
        if (item) {
            // Edit mode
            this.elements.itemId.value = item.id;
            this.elements.itemId.disabled = true;
            this.elements.itemName.value = item.name;
            this.elements.itemQuantity.value = item.quantity;
            this.elements.itemCategory.value = item.category;
            this.elements.itemStatus.value = item.status;
            
            // Update submit button for edit mode
            this.updateSubmitButton('edit');
        } else {
            // Add mode
            this.elements.itemForm.reset();
            this.elements.itemId.disabled = false;
            
            // Update submit button for add mode
            this.updateSubmitButton('add');
        }
        
        this.clearFormErrors();
        this.elements.modalOverlay.classList.add('active');
    }
    
    updateSubmitButton(mode) {
        if (mode === 'edit') {
            this.elements.submitBtn.innerHTML = '<span class="material-icons">save</span><span>Save Changes</span>';
        } else if (mode === 'add') {
            this.elements.submitBtn.innerHTML = '<span class="material-icons">add</span><span>Add Item</span>';
        } else if (mode === 'saving') {
            this.elements.submitBtn.innerHTML = '<span class="material-icons">hourglass_empty</span><span>Saving...</span>';
        }
    }

    hideModal() {
        this.elements.modalOverlay.classList.remove('active');
        this.elements.itemForm.reset();
        this.clearFormErrors();
    }

    showDeleteModal(itemName) {
        this.elements.deleteMessage.textContent = 
            `Are you sure you want to delete "${itemName}"? This action cannot be undone.`;
        this.elements.deleteModal.classList.add('active');
    }

    hideDeleteModal() {
        this.elements.deleteModal.classList.remove('active');
    }

    getFormData() {
        return {
            id: this.elements.itemId.value.trim(),
            name: this.elements.itemName.value.trim(),
            quantity: parseInt(this.elements.itemQuantity.value, 10),
            category: this.elements.itemCategory.value.trim(),
            status: this.elements.itemStatus.value
        };
    }

    validateForm() {
        this.clearFormErrors();
        let isValid = true;

        const data = this.getFormData();

        if (!data.id) {
            this.showFormError('id-error', 'ID is required');
            isValid = false;
        }

        if (!data.name) {
            this.showFormError('name-error', 'Name is required');
            isValid = false;
        }

        if (isNaN(data.quantity) || data.quantity < 0) {
            this.showFormError('quantity-error', 'Quantity must be a positive number');
            isValid = false;
        }

        if (!data.category) {
            this.showFormError('category-error', 'Category is required');
            isValid = false;
        }

        return isValid;
    }

    showFormError(elementId, message) {
        const errorElement = document.getElementById(elementId);
        if (errorElement) {
            errorElement.textContent = message;
        }
    }

    clearFormErrors() {
        ['id-error', 'name-error', 'quantity-error', 'category-error'].forEach(id => {
            const element = document.getElementById(id);
            if (element) element.textContent = '';
        });
    }

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    /**
     * Show toast notification
     * @param {string} message - The message to display
     * @param {string} type - Toast type: 'success', 'error', 'warning', 'info'
     * @param {number} duration - Duration in milliseconds (default: 3000)
     */
    showToast(message, type = 'success', duration = 3000) {
        const container = document.getElementById('toast-container');
        if (!container) return;

        // Create toast element
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        
        // Determine icon based on type
        const icons = {
            success: 'check_circle',
            error: 'error',
            warning: 'warning',
            info: 'info'
        };
        
        const titles = {
            success: 'Success',
            error: 'Error',
            warning: 'Warning',
            info: 'Information'
        };

        toast.innerHTML = `
            <div class="toast-icon">
                <span class="material-icons">${icons[type] || 'info'}</span>
            </div>
            <div class="toast-content">
                <div class="toast-title">${titles[type] || 'Notification'}</div>
                <div class="toast-message">${this.escapeHtml(message)}</div>
            </div>
            <button class="toast-close">
                <span class="material-icons">close</span>
            </button>
        `;

        // Add close button functionality
        const closeBtn = toast.querySelector('.toast-close');
        closeBtn.addEventListener('click', () => {
            this.hideToast(toast);
        });

        // Add to container
        container.appendChild(toast);

        // Auto-hide after duration
        setTimeout(() => {
            this.hideToast(toast);
        }, duration);
    }

    /**
     * Hide toast notification with animation 
     */
    hideToast(toast) {
        toast.classList.add('hiding');
        setTimeout(() => {
            if (toast.parentNode) {
                toast.parentNode.removeChild(toast);
            }
        }, 300);
    }

    /**
     * Show success toast
     */
    showSuccessToast(message) {
        this.showToast(message, 'success');
    }

    /**
     * Show error toast
     */
    showErrorToast(message) {
        this.showToast(message, 'error', 4000);
    }
}
