import { InventoryItem } from '../models/InventoryItem.js';
import { InventoryService } from '../services/InventoryService.js';
import { UIController } from '../ui/UIController.js';
import { AIService } from '../services/AIService.js';
import { AuthService } from '../services/AuthService.js';

export class InventoryController {
    constructor(user = null) {
        this.user      = user || { username: 'guest', full_name: 'Guest', role: 'viewer' };
        this.service   = new InventoryService();
        this.ui        = new UIController();
        this.aiService = new AIService();
        
        this.searchQuery    = '';
        this.categoryFilter = '';
        this.statusFilter   = '';
        
        this.currentEditingId  = null;
        this.currentDeletingId = null;
    }

    async initialize() {
        this.ui.showLoading();
        
        await this.service.initialize();
        this.setupUserUI();
        this.applyRolePermissions();
        this.setupEventListeners();
        this.service.subscribe(() => this.refreshView());
        
        this.refreshView();
        this.ui.hideLoading();
    }

    setupEventListeners() {
        this.ui.elements.addItemBtn.addEventListener('click', () => this.handleAddItem());
        
        this.ui.elements.searchInput.addEventListener('input', (e) => {
            this.searchQuery = e.target.value;
            this.refreshView();
        });
        
        this.ui.elements.categoryFilter.addEventListener('change', (e) => {
            this.categoryFilter = e.target.value;
            this.refreshView();
        });
        
        this.ui.elements.statusFilter.addEventListener('change', (e) => {
            this.statusFilter = e.target.value;
            this.refreshView();
        });
        
        this.ui.elements.inventoryTbody.addEventListener('click', (e) => {
            const button = e.target.closest('[data-action]');
            if (!button) return;
            
            const row = button.closest('tr');
            const itemId = row?.dataset.itemId;
            if (!itemId) return;
            
            const action = button.dataset.action;
            if (action === 'edit') {
                this.handleEditItem(itemId);
            } else if (action === 'delete') {
                this.handleDeleteItem(itemId);
            }
        });
        
        this.ui.elements.itemForm.addEventListener('submit', (e) => {
            e.preventDefault();
            this.handleFormSubmit();
        });
        
        this.ui.elements.modalClose.addEventListener('click', () => this.ui.hideModal());
        this.ui.elements.cancelBtn.addEventListener('click', () => this.ui.hideModal());
        
        this.ui.elements.modalOverlay.addEventListener('click', (e) => {
            if (e.target === this.ui.elements.modalOverlay) {
                this.ui.hideModal();
            }
        });
        
        this.ui.elements.deleteConfirmBtn.addEventListener('click', () => this.confirmDelete());
        this.ui.elements.deleteModalClose.addEventListener('click', () => this.ui.hideDeleteModal());
        this.ui.elements.deleteCancelBtn.addEventListener('click', () => this.ui.hideDeleteModal());
        
        this.ui.elements.deleteModal.addEventListener('click', (e) => {
            if (e.target === this.ui.elements.deleteModal) {
                this.ui.hideDeleteModal();
            }
        });

        // AI Analysis button
        document.getElementById('ai-analyze-btn').addEventListener('click', () => {
            this.runAIAnalysis();
        });

        // Logout
        document.getElementById('logout-btn')?.addEventListener('click', () => this.handleLogout());

        // Export CSV
        document.getElementById('export-csv-btn')?.addEventListener('click', () => this.exportCSV());

        // Audit Log (admin only)
        document.getElementById('audit-log-btn')?.addEventListener('click', () => this.showAuditLog());
        document.getElementById('audit-modal-close')?.addEventListener('click', () => {
            document.getElementById('audit-modal').classList.remove('active');
        });
        document.getElementById('audit-modal')?.addEventListener('click', (e) => {
            if (e.target === document.getElementById('audit-modal')) {
                document.getElementById('audit-modal').classList.remove('active');
            }
        });
    }

    // ------------------------------------------------------------------
    // User UI  (name, role badge)
    // ------------------------------------------------------------------

    setupUserUI() {
        const fullNameEl  = document.getElementById('current-full-name');
        const roleBadgeEl = document.getElementById('current-role-badge');

        if (fullNameEl)  fullNameEl.textContent = this.user.full_name || this.user.username;
        if (roleBadgeEl) {
            const label = this.user.role.charAt(0).toUpperCase() + this.user.role.slice(1);
            roleBadgeEl.textContent = label;
            roleBadgeEl.className   = `role-badge role-${this.user.role}`;
        }
    }

    // ------------------------------------------------------------------
    // Role permissions  (show / hide UI elements)
    // ------------------------------------------------------------------

    applyRolePermissions() {
        const role = this.user.role;

        if (role === 'viewer') {
            // Viewers cannot add, edit, or delete
            const addBtn = document.getElementById('add-item-btn');
            if (addBtn) addBtn.style.display = 'none';
            // Mark the table so CSS can hide edit/delete buttons per row
            this.ui.elements.inventoryTbody.classList.add('role-viewer');
        }

        if (role === 'admin') {
            // Only admins see the audit log button
            const auditBtn = document.getElementById('audit-log-btn');
            if (auditBtn) auditBtn.style.display = 'inline-flex';
        }
    }

    // ------------------------------------------------------------------
    // Logout
    // ------------------------------------------------------------------

    async handleLogout() {
        try {
            await AuthService.logout();
        } catch { /* ignore network errors */ } finally {
            window.location.href = 'login.html';
        }
    }

    // ------------------------------------------------------------------
    // CSV Export
    // ------------------------------------------------------------------

    exportCSV() {
        const items = this.service.filterItems(
            this.searchQuery,
            this.categoryFilter,
            this.statusFilter
        );

        if (items.length === 0) {
            this.ui.showToast('No items to export.', 'warning');
            return;
        }

        const headers = ['ID', 'Name', 'Category', 'Quantity', 'Status'];
        const rows    = items.map(item => [
            `"${item.id}"`,
            `"${String(item.name).replace(/"/g, '""')}"`,
            `"${item.category}"`,
            item.quantity,
            item.status,
        ]);

        const csv  = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url  = URL.createObjectURL(blob);
        const a    = document.createElement('a');
        a.href     = url;
        a.download = `inventory-${new Date().toISOString().slice(0, 10)}.csv`;
        a.click();
        URL.revokeObjectURL(url);

        this.ui.showSuccessToast(`Exported ${items.length} item(s) to CSV.`);
    }

    // ------------------------------------------------------------------
    // Audit Log  (admin only)
    // ------------------------------------------------------------------

    async showAuditLog() {
        const modal = document.getElementById('audit-modal');
        const body  = document.getElementById('audit-log-body');

        modal.classList.add('active');
        body.innerHTML = '<div style="padding:2rem;text-align:center;color:var(--text-secondary)">Loading audit log…</div>';

        try {
            const res  = await fetch('api/index.php?action=audit_log');
            const data = await res.json();

            if (!data.success) throw new Error(data.error);

            if (data.data.length === 0) {
                body.innerHTML = '<div style="padding:2rem;text-align:center;color:var(--text-secondary)">No audit entries yet.</div>';
                return;
            }

            const colours = { create: '#10B981', update: '#3B82F6', delete: '#EF4444' };
            const icons   = { create: 'add_circle', update: 'edit', delete: 'delete' };

            const rows = data.data.map(entry => {
                const colour = colours[entry.action] || '#6B7280';
                const icon   = icons[entry.action]   || 'info';
                const date   = new Date(entry.created_at).toLocaleString();
                return `<tr>
                    <td>
                        <span style="color:${colour};display:flex;align-items:center;gap:4px;font-weight:500;">
                            <span class="material-icons" style="font-size:1rem;">${icon}</span>
                            ${entry.action}
                        </span>
                    </td>
                    <td><strong>${this.escapeHtml(entry.item_name || '—')}</strong></td>
                    <td><code style="font-size:0.8rem;">${this.escapeHtml(entry.item_id || '—')}</code></td>
                    <td>${this.escapeHtml(entry.username)}</td>
                    <td style="color:var(--text-secondary);font-size:0.8rem;white-space:nowrap;">${date}</td>
                </tr>`;
            }).join('');

            body.innerHTML = `
                <div class="audit-table-wrap">
                    <table class="audit-table">
                        <thead><tr>
                            <th>Action</th><th>Item Name</th><th>Item ID</th><th>User</th><th>Timestamp</th>
                        </tr></thead>
                        <tbody>${rows}</tbody>
                    </table>
                </div>`;

        } catch (err) {
            body.innerHTML = `<div style="padding:2rem;text-align:center;color:var(--danger-color)">${this.escapeHtml(err.message)}</div>`;
        }
    }

    // ------------------------------------------------------------------
    // AI Analysis
    // ------------------------------------------------------------------

    async runAIAnalysis() {
        const btn          = document.getElementById('ai-analyze-btn');
        const idleEl       = document.getElementById('ai-idle');
        const loadingEl    = document.getElementById('ai-loading');
        const resultsEl    = document.getElementById('ai-results');
        const errorEl      = document.getElementById('ai-error');
        const analysisText = document.getElementById('ai-analysis-text');
        const timestampEl  = document.getElementById('ai-timestamp');
        const restockList  = document.getElementById('ai-restock-list');

        // Show loading
        btn.disabled = true;
        idleEl.style.display    = 'none';
        errorEl.style.display   = 'none';
        resultsEl.style.display = 'none';
        loadingEl.style.display = 'flex';

        try {
            const data = await this.aiService.analyze();

            // Populate analysis text
            analysisText.textContent = data.analysis;

            // Format timestamp
            const ts = new Date(data.timestamp);
            timestampEl.textContent = 'Generated at ' + ts.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) +
                ' on ' + ts.toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' });

            // Populate restock list
            restockList.innerHTML = '';
            if (data.restock_recommendations && data.restock_recommendations.length > 0) {
                data.restock_recommendations.forEach(rec => {
                    const urgencyClass = rec.reason.toLowerCase().includes('out of stock') ? 'urgent'
                        : rec.reason.toLowerCase().includes('low stock') ? 'warning' : 'low';
                    const icon = urgencyClass === 'urgent' ? 'error'
                        : urgencyClass === 'warning'       ? 'warning_amber' : 'info';

                    const li = document.createElement('li');
                    li.className = `ai-restock-item ${urgencyClass}`;
                    li.innerHTML = `
                        <span class="material-icons">${icon}</span>
                        <div>
                            <div class="ai-restock-name">${this.escapeHtml(rec.name)}</div>
                            <div class="ai-restock-reason">${this.escapeHtml(rec.reason)}</div>
                        </div>`;
                    restockList.appendChild(li);
                });
            } else {
                restockList.innerHTML = '<li style="font-size:0.875rem;color:var(--text-secondary)">No urgent restock items detected.</li>';
            }

            loadingEl.style.display = 'none';
            resultsEl.style.display = 'block';

        } catch (err) {
            loadingEl.style.display = 'none';
            document.getElementById('ai-error-text').textContent = err.message;
            errorEl.style.display = 'flex';
        } finally {
            btn.disabled = false;
        }
    }

    escapeHtml(str) {
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    refreshView() {
        const stats = this.service.getStatistics();
        this.ui.updateStatistics(stats);
        
        const categories = this.service.getCategories();
        this.ui.updateCategories(categories);
        
        const filteredItems = this.service.filterItems(
            this.searchQuery,
            this.categoryFilter,
            this.statusFilter
        );
        
        this.ui.renderItems(filteredItems, filteredItems.length, stats.total);
    }

    handleAddItem() {
        this.currentEditingId = null;
        this.ui.showModal('Add New Item');
    }

    handleEditItem(itemId) {
        const items = this.service.getItems();
        const item = items.find(i => i.id === itemId);
        
        if (item) {
            this.currentEditingId = itemId;
            this.ui.showModal('Edit Item', item);
        }
    }

    handleDeleteItem(itemId) {
        const items = this.service.getItems();
        const item = items.find(i => i.id === itemId);
        
        if (item) {
            this.currentDeletingId = itemId;
            this.ui.showDeleteModal(item.name);
        }
    }

    handleFormSubmit() {
        if (!this.ui.validateForm()) {
            return;
        }
        
        const formData = this.ui.getFormData();
        
        // Disable submit button to prevent double submission
        this.ui.elements.submitBtn.disabled = true;
        this.ui.updateSubmitButton('saving');
        
        const item = new InventoryItem(
            formData.id,
            formData.name,
            formData.quantity,
            formData.category,
            formData.status
        );
        
        const isEditing = this.currentEditingId !== null;
        const savePromise = isEditing 
            ? this.service.updateItem(item)
            : this.service.addItem(item);
        
        savePromise
            .then(() => {
                this.ui.hideModal();
                this.currentEditingId = null;
                
                // Show success notification
                if (isEditing) {
                    this.ui.showSuccessToast(`Item "${formData.name}" has been updated successfully!`);
                } else {
                    this.ui.showSuccessToast(`Item "${formData.name}" has been added successfully!`);
                }
            })
            .catch(error => {
                if (error.message.includes('already exists')) {
                    this.ui.showFormError('id-error', 'Item with this ID already exists');
                } else {
                    this.ui.showErrorToast('Failed to save item: ' + error.message);
                    console.error(error);
                }
            })
            .finally(() => {
                this.ui.elements.submitBtn.disabled = false;
                // Restore button to appropriate state
                if (this.currentEditingId !== null) {
                    this.ui.updateSubmitButton('edit');
                } else {
                    this.ui.updateSubmitButton('add');
                }
            });
    }

    confirmDelete() {
        if (this.currentDeletingId) {
            // Get item name before deletion
            const items = this.service.getItems();
            const item = items.find(i => i.id === this.currentDeletingId);
            const itemName = item ? item.name : 'Item';
            
            // Disable delete button to prevent double submission
            this.ui.elements.deleteConfirmBtn.disabled = true;
            this.ui.elements.deleteConfirmBtn.innerHTML = `
                <span class="material-icons">hourglass_empty</span>
                <span>Deleting...</span>
            `;
            
            this.service.deleteItem(this.currentDeletingId)
                .then(() => {
                    this.ui.hideDeleteModal();
                    this.currentDeletingId = null;
                    
                    // Show success notification
                    this.ui.showSuccessToast(`Item "${itemName}" has been deleted successfully!`);
                })
                .catch(error => {
                    this.ui.showErrorToast('Failed to delete item: ' + error.message);
                    console.error(error);
                })
                .finally(() => {
                    this.ui.elements.deleteConfirmBtn.disabled = false;
                    this.ui.elements.deleteConfirmBtn.innerHTML = `
                        <span class="material-icons">delete</span>
                        <span>Delete</span>
                    `;
                });
        }
    }
}
