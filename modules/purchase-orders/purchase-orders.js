import { DataService } from '../../assets/js/utils/data-service.js';
import { Validator } from '../../assets/js/utils/validator.js';
import { toast } from '../../assets/js/components/toast.js';
import { modal } from '../../assets/js/components/modal.js';
import { DataTable } from '../../assets/js/components/table.js';
import { store } from '../../assets/js/store.js';

const dataService = new DataService();

// --- RENDER FUNCTION ---
export async function renderPurchaseOrders() {
    const container = document.getElementById('appContent');
    const userRole = store.getState().role;
    const canApprove = userRole === 'admin' || userRole === 'manager';
    const canCreate = userRole === 'admin' || userRole === 'manager' || userRole === 'staff';

    container.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:24px; flex-wrap:wrap; gap:16px;">
            <div>
                <h1 style="font-size:1.5rem; color:var(--text-primary); margin-bottom:4px;">Purchase Orders</h1>
                <p style="color:var(--text-secondary);">Manage vendor orders, track approvals, and receive stock.</p>
            </div>
            ${canCreate ? `<button id="createPoBtn" style="background:var(--primary-red); color:white; padding:10px 20px; border:none; border-radius:8px; font-weight:600; cursor:pointer; display:flex; align-items:center; gap:8px;">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14M5 12h14"/></svg>
                Create PO
            </button>` : ''}
        </div>

        <!-- PO Status Summary Cards -->
        <div class="grid-4" id="poSummary" style="margin-bottom:24px;">
            <div class="card" style="border-left: 4px solid #9CA3AF;">
                <p style="color:var(--text-secondary); font-size:0.9rem;">Draft</p>
                <h3 style="font-size:1.5rem;" id="draftCount">0</h3>
            </div>
            <div class="card" style="border-left: 4px solid #F59E0B;">
                <p style="color:var(--text-secondary); font-size:0.9rem;">Pending Approval</p>
                <h3 style="font-size:1.5rem;" id="pendingCount">0</h3>
            </div>
            <div class="card" style="border-left: 4px solid #3B82F6;">
                <p style="color:var(--text-secondary); font-size:0.9rem;">Approved</p>
                <h3 style="font-size:1.5rem;" id="approvedCount">0</h3>
            </div>
            <div class="card" style="border-left: 4px solid #10B981;">
                <p style="color:var(--text-secondary); font-size:0.9rem;">Received</p>
                <h3 style="font-size:1.5rem;" id="receivedCount">0</h3>
            </div>
        </div>

        <!-- Filters -->
        <div style="display:flex; gap:16px; margin-bottom:20px; flex-wrap:wrap;">
            <input type="text" id="poSearch" placeholder="Search by PO #, Supplier..." style="flex:1; min-width:200px; padding:10px 14px; border:1px solid var(--border-color); border-radius:8px; background:var(--bg-white); color:var(--text-primary);">
            <select id="statusFilter" style="padding:10px 14px; border:1px solid var(--border-color); border-radius:8px; background:var(--bg-white); color:var(--text-primary);">
                <option value="">All Statuses</option>
                <option value="Draft">Draft</option>
                <option value="Pending Approval">Pending Approval</option>
                <option value="Approved">Approved</option>
                <option value="Received">Received</option>
            </select>
        </div>

        <!-- Table Container -->
        <div id="poTableContainer"></div>
    `;

    // --- LOAD DATA ---
    await loadPOs();

    // --- EVENT LISTENERS ---
    document.getElementById('createPoBtn')?.addEventListener('click', () => openPoForm());
    document.getElementById('poSearch')?.addEventListener('input', filterPOData);
    document.getElementById('statusFilter')?.addEventListener('change', filterPOData);
}

// --- STATE & DATA ---
let currentPOs = [];
let poTable = null;

async function loadPOs() {
    try {
        currentPOs = await dataService.findAll('purchase_orders');
        updateSummaryStats();
        renderPOTable();
    } catch (error) {
        toast.show('Failed to load purchase orders.', 'error');
        console.error(error);
    }
}

// --- UI HELPERS ---
function getStatusBadge(status) {
    const colorMap = {
        'Draft': 'background:#E5E7EB; color:#374151;',
        'Pending Approval': 'background:#FEF3C7; color:#92400E; animation: pulse-border 1.5s infinite;',
        'Approved': 'background:#DBEAFE; color:#1E40AF;',
        'Received': 'background:#D1FAE5; color:#065F46;'
    };
    return `<span style="padding:4px 10px; border-radius:999px; font-size:0.8rem; font-weight:500; ${colorMap[status] || ''}">${status}</span>`;
}

function updateSummaryStats() {
    document.getElementById('draftCount').textContent = currentPOs.filter(p => p.status === 'Draft').length;
    document.getElementById('pendingCount').textContent = currentPOs.filter(p => p.status === 'Pending Approval').length;
    document.getElementById('approvedCount').textContent = currentPOs.filter(p => p.status === 'Approved').length;
    document.getElementById('receivedCount').textContent = currentPOs.filter(p => p.status === 'Received').length;
}

// --- RENDER TABLE ---
function renderPOTable(filteredData = null) {
    const dataToRender = filteredData || currentPOs;
    const container = document.getElementById('poTableContainer');
    const userRole = store.getState().role;
    const canApprove = userRole === 'admin' || userRole === 'manager';
    const canDelete = userRole === 'admin';

    const columns = [
        { key: 'poNumber', label: 'PO #' },
        { key: 'supplier', label: 'Supplier' },
        { key: 'orderDate', label: 'Date' },
        { key: 'total', label: 'Total Cost' },
        { key: 'status', label: 'Status' }
    ];

    // Map data for table
    const formattedData = dataToRender.map(po => ({
        ...po,
        orderDate: new Date(po.orderDate).toLocaleDateString(),
        total: `<span style="font-weight:600;">$${parseFloat(po.total || 0).toFixed(2)}</span>`,
        status: getStatusBadge(po.status)
    }));

    // Define available actions based on status and role
    let actionsConfig = { actions: true };

    if (canApprove || canDelete) {
        actionsConfig.onEdit = (rowData) => handlePOWorkflow(rowData);
        if (canDelete) {
            actionsConfig.onDelete = (rowData) => {
                if (rowData.status === 'Draft' || rowData.status === 'Pending Approval') {
                    confirmDelete(rowData);
                } else {
                    toast.show('Cannot delete an order that has been processed.', 'warning');
                }
            };
        }
    }

    if (!poTable) {
        poTable = new DataTable('poTableContainer', columns, formattedData, actionsConfig);
    } else {
        poTable.updateData(formattedData);
    }
}

// --- FILTER DATA ---
function filterPOData() {
    const searchTerm = document.getElementById('poSearch').value.toLowerCase();
    const statusFilter = document.getElementById('statusFilter').value;

    const filtered = currentPOs.filter(po => {
        const matchesSearch = po.poNumber.toLowerCase().includes(searchTerm) || 
                              po.supplier.toLowerCase().includes(searchTerm);
        const matchesStatus = !statusFilter || po.status === statusFilter;
        return matchesSearch && matchesStatus;
    });

    renderPOTable(filtered);
}

// --- CRUD: CREATE PO FORM ---
async function openPoForm() {
    const title = 'Create Purchase Order';
    const suppliers = await dataService.findAll('suppliers');

    // Step 1 HTML (Select Supplier)
    const formHTML = `
        <form id="poForm" style="display:grid; gap:16px;">
            <div>
                <label style="display:block; font-weight:500; margin-bottom:4px;">Select Supplier *</label>
                <select id="po_supplier" class="form-input" style="width:100%;">
                    <option value="">-- Select Supplier --</option>
                    ${suppliers.map(s => `<option value="${s.id}">${s.company}</option>`).join('')}
                </select>
            </div>
            
            <div id="poItemsContainer" style="display:none; margin-top:16px; border-top:1px solid var(--border-color); padding-top:16px;">
                <h4 style="margin-bottom:12px;">Order Items</h4>
                <div id="poItemsList"></div>
                <button type="button" id="addItemBtn" style="margin-top:8px; padding:6px 12px; background:transparent; border:1px solid var(--border-color); border-radius:4px; color:var(--text-secondary); cursor:pointer;">+ Add Item</button>
                <div style="margin-top:12px; text-align:right; font-weight:700; font-size:1.2rem;">
                    Total: $<span id="poTotalDisplay">0.00</span>
                </div>
            </div>
        </form>
    `;

    modal.open(title, formHTML, {
        confirmText: 'Submit for Approval',
        onConfirm: async () => {
            const supplierId = document.getElementById('po_supplier').value;
            const items = collectPOItems();
            
            if (!supplierId) { toast.show('Please select a supplier.', 'error'); return; }
            if (items.length === 0) { toast.show('Please add at least one item to the order.', 'error'); return; }

            const supplierData = suppliers.find(s => s.id === supplierId);
            const total = items.reduce((sum, item) => sum + (item.quantity * item.unitCost), 0);

            const poData = {
                poNumber: `PO-${Date.now().toString().slice(-6)}`,
                supplier: supplierData.company,
                supplierId: supplierId,
                items: items,
                total: total,
                orderDate: new Date().toISOString(),
                status: 'Pending Approval',
                notes: ''
            };

            try {
                await dataService.create('purchase_orders', poData);
                toast.show('Purchase Order created and sent for approval!', 'success');
                modal.close();
                await loadPOs();
            } catch (error) {
                toast.show('Failed to create Purchase Order.', 'error');
            }
        }
    });

    // Attach Event Listeners for Dynamic Item Addition
    document.getElementById('po_supplier').addEventListener('change', async (e) => {
        const container = document.getElementById('poItemsContainer');
        const list = document.getElementById('poItemsList');
        
        if (e.target.value) {
            container.style.display = 'block';
            list.innerHTML = ''; // Clear previous items
            addPOItemRow(list); // Add initial row
        } else {
            container.style.display = 'none';
        }
    });

    document.getElementById('addItemBtn').addEventListener('click', () => {
        const list = document.getElementById('poItemsList');
        addPOItemRow(list);
    });
}

function addPOItemRow(container) {
    const row = document.createElement('div');
    row.className = 'po-item-row';
    row.style.cssText = `
        display: grid; grid-template-columns: 2fr 1fr 1fr 60px; gap: 8px; margin-bottom: 8px;
        align-items: center;
    `;
    
    // Since we don't have real product mapping by supplier in the frontend yet, we allow text input for Demo
    // In production, this would be a dropdown <select> linked to the supplier's products
    row.innerHTML = `
        <input type="text" class="po-item-name" placeholder="Product Name" style="padding:8px; border:1px solid var(--border-color); border-radius:4px;">
        <input type="number" class="po-item-qty" placeholder="Qty" min="1" value="1" style="padding:8px; border:1px solid var(--border-color); border-radius:4px;">
        <input type="number" class="po-item-cost" placeholder="Unit Cost" step="0.01" min="0" value="0.00" style="padding:8px; border:1px solid var(--border-color); border-radius:4px;">
        <button type="button" class="po-remove-item" style="background:#FEE2E2; color:#991B1B; border:none; border-radius:4px; cursor:pointer; padding:8px;">&times;</button>
    `;

    container.appendChild(row);

    // Add Live Update for Total Cost
    const inputs = row.querySelectorAll('input');
    inputs.forEach(input => {
        input.addEventListener('input', updateTotalDisplay);
    });

    // Remove Item
    row.querySelector('.po-remove-item').addEventListener('click', () => {
        row.remove();
        updateTotalDisplay();
    });
}

function collectPOItems() {
    const rows = document.querySelectorAll('.po-item-row');
    const items = [];
    rows.forEach(row => {
        const name = row.querySelector('.po-item-name').value.trim();
        const qty = parseInt(row.querySelector('.po-item-qty').value) || 0;
        const cost = parseFloat(row.querySelector('.po-item-cost').value) || 0;
        if (name && qty > 0 && cost > 0) {
            items.push({ productName: name, quantity: qty, unitCost: cost });
        }
    });
    return items;
}

function updateTotalDisplay() {
    const items = collectPOItems();
    const total = items.reduce((sum, item) => sum + (item.quantity * item.unitCost), 0);
    document.getElementById('poTotalDisplay').textContent = total.toFixed(2);
}

// --- CRUD: WORKFLOW & APPROVAL ---
async function handlePOWorkflow(rowData) {
    const userRole = store.getState().role;
    
    // Renders the modal based on status
    const title = `Purchase Order: ${rowData.poNumber}`;
    let actions = { confirmText: 'Close', onConfirm: () => modal.close() };
    let bodyHTML = `
        <div style="display:grid; gap:12px; margin-bottom:16px;">
            <p><strong>Supplier:</strong> ${rowData.supplier}</p>
            <p><strong>Date:</strong> ${new Date(rowData.orderDate).toLocaleString()}</p>
            <p><strong>Status:</strong> ${getStatusBadge(rowData.status)}</p>
        </div>
        <div style="border-top:1px solid var(--border-color); padding-top:16px;">
            <h4 style="margin-bottom:8px;">Items</h4>
            ${rowData.items.map(item => `
                <div style="display:flex; justify-content:space-between; padding:4px 0; border-bottom:1px solid var(--border-color); font-size:0.9rem;">
                    <span>${item.productName}</span>
                    <span>${item.quantity} x $${item.unitCost.toFixed(2)}</span>
                </div>
            `).join('')}
            <div style="text-align:right; font-weight:bold; margin-top:8px;">Total: $${parseFloat(rowData.total).toFixed(2)}</div>
        </div>
    `;

    // Workflow Actions (Admin / Manager Only)
    if (userRole === 'admin' || userRole === 'manager') {
        if (rowData.status === 'Pending Approval') {
            actions = {
                confirmText: 'Approve & Order',
                cancelText: 'Reject',
                onConfirm: async () => {
                    await dataService.update('purchase_orders', rowData.id, { status: 'Approved' });
                    toast.show('PO Approved! Notify the supplier to ship.', 'success');
                    modal.close();
                    await loadPOs();
                },
                onCancel: async () => {
                    await dataService.update('purchase_orders', rowData.id, { status: 'Draft' });
                    toast.show('PO Rejected. Moved back to Draft.', 'info');
                    modal.close();
                    await loadPOs();
                }
            };
        } else if (rowData.status === 'Approved') {
            actions = {
                confirmText: 'Mark as Received',
                onConfirm: async () => {
                    // 1. Update PO Status to Received
                    await dataService.update('purchase_orders', rowData.id, { status: 'Received' });
                    
                    // 2. Trigger Inventory Update (Add Stock for each item)
                    // In a real system, we check if the product exists in catalog.
                    // For demo, we just log the stock increment.
                    const allProducts = await dataService.findAll('products');
                    
                    for (let item of rowData.items) {
                        // Search for matching product by Name or SKU (simplified for demo)
                        const existingProduct = allProducts.find(p => p.name.toLowerCase() === item.productName.toLowerCase() || p.sku === item.productName);
                        if (existingProduct) {
                            const newStock = parseInt(existingProduct.stock) + item.quantity;
                            await dataService.update('products', existingProduct.id, {
                                stock: newStock,
                                status: newStock > (existingProduct.reorderLevel || 10) ? 'In Stock' : 'Low Stock'
                            });
                        }
                    }
                    
                    toast.show('Stock Received! Inventory updated.', 'success');
                    modal.close();
                    await loadPOs();
                }
            };
        }
    }

    modal.open(title, bodyHTML, actions);
}

// --- CRUD: DELETE ---
async function confirmDelete(rowData) {
    modal.open(
        `Delete PO #${rowData.poNumber}?`, 
        `<p style="color:var(--text-secondary);">Are you sure you want to delete this draft/pending order? This action cannot be undone.</p>`,
        {
            confirmText: 'Delete Order',
            onConfirm: async () => {
                try {
                    await dataService.delete('purchase_orders', rowData.id);
                    toast.show('Purchase Order removed.', 'info');
                    modal.close();
                    await loadPOs();
                } catch (error) {
                    toast.show('Failed to delete order.', 'error');
                }
            }
        }
    );
}