import { DataService } from '../../assets/js/utils/data-service.js';
import { toast } from '../../assets/js/components/toast.js';
import { modal } from '../../assets/js/components/modal.js';
import { DataTable } from '../../assets/js/components/table.js';
import { store } from '../../assets/js/store.js';

const dataService = new DataService();
// Pre-defined locations for the demo
const LOCATIONS = ["Main Warehouse", "Sales Floor", "Secondary Storage"];

// --- HELPER: PER-LOCATION STOCK BREAKDOWN ---
// product.stock is a single number used system-wide (Products, Inventory, Purchase Orders, Receiving, Reports).
// For location-level tracking we keep a separate `locationStock` map on the product instead of overloading
// `stock` itself, and always keep the two in sync (sum of locationStock === stock).
function getLocationStock(product) {
    if (product.locationStock && typeof product.locationStock === 'object') {
        return { ...product.locationStock };
    }
    // First time this product is touched by Stock Transfer: seed all existing stock into Main Warehouse.
    const locationStock = {};
    LOCATIONS.forEach(loc => { locationStock[loc] = 0; });
    locationStock['Main Warehouse'] = parseInt(product.stock || 0);
    return locationStock;
}

function getStockStatus(stock, reorderLevel) {
    const qty = parseInt(stock || 0);
    const reorder = parseInt(reorderLevel || 10);
    if (qty === 0) return 'Out of Stock';
    if (qty <= reorder) return 'Low Stock';
    return 'In Stock';
}

// --- RENDER FUNCTION ---
export async function renderStockTransfer() {
    const container = document.getElementById('appContent');
    const userRole = store.getState().role;
    const canRequest = userRole === 'admin' || userRole === 'manager' || userRole === 'staff';
    const canApprove = userRole === 'admin' || userRole === 'manager';

    container.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:24px; flex-wrap:wrap; gap:16px;">
            <div>
                <h1 style="font-size:1.5rem; color:var(--text-primary); margin-bottom:4px;">Stock Transfer & Adjustment</h1>
                <p style="color:var(--text-secondary);">Move stock between locations and perform manual cycle count adjustments.</p>
            </div>
            <div style="display:flex; gap:12px;">
                ${canRequest ? `
                <button id="requestTransferBtn" style="background:#3B82F6; color:white; padding:10px 20px; border:none; border-radius:8px; font-weight:600; cursor:pointer; display:flex; align-items:center; gap:8px;">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M7 7h10v10M7 17L17 7"/></svg>
                    Request Transfer
                </button>
                <button id="adjustStockBtn" style="background:#F59E0B; color:white; padding:10px 20px; border:none; border-radius:8px; font-weight:600; cursor:pointer; display:flex; align-items:center; gap:8px;">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
                    Cycle Count
                </button>
                ` : ''}
            </div>
        </div>

        <!-- View Toggle -->
        <div style="display:flex; gap:8px; margin-bottom:16px; border-bottom:1px solid var(--border-color); padding-bottom:12px;">
            <button class="view-tab active" data-view="pending" style="padding:8px 16px; background:transparent; border:none; border-bottom:2px solid var(--primary-red); color:var(--primary-red); font-weight:500; cursor:pointer;">Pending Transfers</button>
            <button class="view-tab" data-view="history" style="padding:8px 16px; background:transparent; border:none; color:var(--text-secondary); cursor:pointer;">Transfer History</button>
            <button class="view-tab" data-view="adjustments" style="padding:8px 16px; background:transparent; border:none; color:var(--text-secondary); cursor:pointer;">Adjustment Log</button>
        </div>

        <!-- Data Area -->
        <div id="transferDataContainer"></div>
    `;

    // Attach Tab Event Listeners
    document.querySelectorAll('.view-tab').forEach(btn => {
        btn.addEventListener('click', async (e) => {
            document.querySelectorAll('.view-tab').forEach(b => {
                b.style.borderBottom = 'none';
                b.style.color = 'var(--text-secondary)';
                b.classList.remove('active');
            });
            
            const target = e.target;
            target.style.borderBottom = '2px solid var(--primary-red)';
            target.style.color = 'var(--primary-red)';
            target.classList.add('active');

            if (target.dataset.view === 'history') {
                await renderHistoryView('transfers');
            } else if (target.dataset.view === 'adjustments') {
                await renderHistoryView('adjustments');
            } else {
                await renderPendingView();
            }
        });
    });

    // Attach Buttons
    document.getElementById('requestTransferBtn')?.addEventListener('click', () => openTransferModal());
    document.getElementById('adjustStockBtn')?.addEventListener('click', () => openAdjustmentModal());

    // Initial Load
    await renderPendingView();
}

// --- RENDER: PENDING TRANSFERS ---
async function renderPendingView() {
    const container = document.getElementById('transferDataContainer');
    
    const allTransfers = await dataService.findAll('stock_transfers');
    const pending = allTransfers.filter(t => t.status === 'Pending');
    const userRole = store.getState().role;
    const canApprove = userRole === 'admin' || userRole === 'manager';

    if (pending.length === 0) {
        container.innerHTML = `
            <div class="card" style="text-align:center; padding:40px;">
                <p style="color:var(--text-secondary); font-size:1.1rem;">No pending stock transfers.</p>
            </div>
        `;
        return;
    }

    const columns = [
        { key: 'productName', label: 'Product' },
        { key: 'fromLocation', label: 'From' },
        { key: 'toLocation', label: 'To' },
        { key: 'quantity', label: 'Quantity' },
        { key: 'status', label: 'Status' }
    ];

    const formattedData = pending.map(t => ({
        ...t,
        quantity: `<span style="font-weight:600;">${t.quantity}</span>`,
        status: `<span style="padding:4px 10px; border-radius:999px; font-size:0.8rem; font-weight:500; background:#FEF3C7; color:#92400E; animation: pulse-border 1.5s infinite;">Pending</span>`
    }));

    let actionsConfig = { actions: false };
    if (canApprove) {
        actionsConfig = {
            actions: true,
            onEdit: (rowData) => approveTransfer(rowData)
        };
    }

    container.innerHTML = `<div id="pendingTableContainer"></div>`;
    new DataTable('pendingTableContainer', columns, formattedData, actionsConfig);
}

// --- RENDER: HISTORY/LOG ---
async function renderHistoryView(type) {
    const container = document.getElementById('transferDataContainer');
    let data = [];
    let title = '';
    let columns = [];

    if (type === 'transfers') {
        data = await dataService.findAll('stock_transfers');
        data = data.filter(t => t.status !== 'Pending');
        title = 'Transfer History';
        columns = [
            { key: 'date', label: 'Date' },
            { key: 'productName', label: 'Product' },
            { key: 'fromLocation', label: 'From' },
            { key: 'toLocation', label: 'To' },
            { key: 'quantity', label: 'Qty' },
            { key: 'status', label: 'Status' }
        ];
    } else {
        data = await dataService.findAll('stock_adjustments');
        title = 'Adjustment / Cycle Count Log';
        columns = [
            { key: 'date', label: 'Date' },
            { key: 'productName', label: 'Product' },
            { key: 'location', label: 'Location' },
            { key: 'previousStock', label: 'Previous' },
            { key: 'newStock', label: 'New' },
            { key: 'reason', label: 'Reason' }
        ];
    }

    if (data.length === 0) {
        container.innerHTML = `
            <div class="card" style="text-align:center; padding:40px;">
                <p style="color:var(--text-secondary); font-size:1.1rem;">No ${title.toLowerCase()} found.</p>
            </div>
        `;
        return;
    }

    const formattedData = data.map(d => ({
        ...d,
        date: new Date(d.date).toLocaleString(),
        status: d.status ? `<span style="padding:2px 8px; border-radius:4px; font-size:0.8rem; background:#D1FAE5; color:#065F46;">${d.status}</span>` : '-'
    }));

    container.innerHTML = `
        <div class="card">
            <h3 style="margin-bottom:16px;">${title}</h3>
            <div id="historyTableContainer"></div>
        </div>
    `;
    new DataTable('historyTableContainer', columns, formattedData, { actions: false });
}

// --- FEATURE: TRANSFER MODAL ---
async function openTransferModal() {
    const allProducts = await dataService.findAll('products');

    const formHTML = `
        <form id="transferForm" style="display:grid; gap:16px;">
            <div>
                <label style="display:block; font-weight:500; margin-bottom:4px;">Product *</label>
                <select id="tf_product" class="form-input">
                    <option value="">-- Select Product --</option>
                    ${allProducts.map(p => `<option value="${p.id}">${p.name}</option>`).join('')}
                </select>
            </div>

            <div style="display:grid; grid-template-columns:1fr 1fr; gap:16px;">
                <div>
                    <label style="display:block; font-weight:500; margin-bottom:4px;">From Location *</label>
                    <select id="tf_from" class="form-input">
                        <option value="">-- Select --</option>
                        ${LOCATIONS.map(l => `<option value="${l}">${l}</option>`).join('')}
                    </select>
                </div>
                <div>
                    <label style="display:block; font-weight:500; margin-bottom:4px;">To Location *</label>
                    <select id="tf_to" class="form-input">
                        <option value="">-- Select --</option>
                        ${LOCATIONS.map(l => `<option value="${l}">${l}</option>`).join('')}
                    </select>
                </div>
            </div>

            <div>
                <label style="display:block; font-weight:500; margin-bottom:4px;">Quantity *</label>
                <input type="number" id="tf_qty" class="form-input" min="1" placeholder="Enter quantity" required>
            </div>
        </form>
    `;

    modal.open('Request Stock Transfer', formHTML, {
        confirmText: 'Request Transfer',
        onConfirm: async () => {
            const productId = document.getElementById('tf_product').value;
            const from = document.getElementById('tf_from').value;
            const to = document.getElementById('tf_to').value;
            const qty = parseInt(document.getElementById('tf_qty').value);

            if (!productId || !from || !to || !qty) {
                toast.show('Please fill in all fields.', 'error');
                return;
            }
            if (from === to) {
                toast.show('Source and destination cannot be the same.', 'error');
                return;
            }

            const product = await dataService.findById('products', productId);
            // Compute per-location breakdown without touching product.stock (used elsewhere as a plain number)
            const locationStock = getLocationStock(product);

            if ((locationStock[from] || 0) < qty) {
                toast.show(`Insufficient stock at ${from}. Available: ${locationStock[from] || 0}`, 'error');
                return;
            }

            const transferData = {
                productId: product.id,
                productName: product.name,
                fromLocation: from,
                toLocation: to,
                quantity: qty,
                status: 'Pending',
                date: new Date().toISOString()
            };

            await dataService.create('stock_transfers', transferData);
            toast.show('Transfer request submitted for approval!', 'success');
            modal.close();
            await renderPendingView();
        }
    });
}

// --- FEATURE: APPROVE TRANSFER ---
async function approveTransfer(rowData) {
    modal.open(
        `Approve Transfer for ${rowData.productName}?`, 
        `<p style="color:var(--text-secondary);">This will move <strong>${rowData.quantity}</strong> units from <strong>${rowData.fromLocation}</strong> to <strong>${rowData.toLocation}</strong>.</p>`,
        {
            confirmText: 'Approve & Execute',
            onConfirm: async () => {
                // 1. Update product's per-location stock records (total stock is unchanged — it's a move, not an add/remove)
                const product = await dataService.findById('products', rowData.productId);
                const locationStock = getLocationStock(product);
                locationStock[rowData.fromLocation] = (locationStock[rowData.fromLocation] || 0) - rowData.quantity;
                locationStock[rowData.toLocation] = (locationStock[rowData.toLocation] || 0) + rowData.quantity;

                await dataService.update('products', product.id, { locationStock });

                // 2. Update transfer status
                await dataService.update('stock_transfers', rowData.id, { 
                    status: 'Completed',
                    completedDate: new Date().toISOString()
                });

                toast.show(`Successfully transferred ${rowData.quantity} units.`, 'success');
                modal.close();
                await renderPendingView();
            }
        }
    );
}

// --- FEATURE: ADJUSTMENT MODAL (CYCLE COUNT) ---
async function openAdjustmentModal() {
    const allProducts = await dataService.findAll('products');

    const formHTML = `
        <form id="adjustmentForm" style="display:grid; gap:16px;">
            <div>
                <label style="display:block; font-weight:500; margin-bottom:4px;">Product *</label>
                <select id="adj_product" class="form-input">
                    <option value="">-- Select Product --</option>
                    ${allProducts.map(p => `<option value="${p.id}">${p.name}</option>`).join('')}
                </select>
            </div>

            <div>
                <label style="display:block; font-weight:500; margin-bottom:4px;">Location *</label>
                <select id="adj_location" class="form-input">
                    <option value="">-- Select --</option>
                    ${LOCATIONS.map(l => `<option value="${l}">${l}</option>`).join('')}
                </select>
            </div>

            <div>
                <label style="display:block; font-weight:500; margin-bottom:4px;">New Count (Physical Audit) *</label>
                <input type="number" id="adj_count" class="form-input" min="0" placeholder="Enter actual stock counted" required>
            </div>

            <div>
                <label style="display:block; font-weight:500; margin-bottom:4px;">Reason for Adjustment *</label>
                <select id="adj_reason" class="form-input">
                    <option value="Cycle Count">Cycle Count (Scheduled Audit)</option>
                    <option value="Spoilage">Spoilage / Expired</option>
                    <option value="Theft">Theft / Shrinkage</option>
                    <option value="System Correction">System Data Correction</option>
                </select>
            </div>
        </form>
    `;

    modal.open('Manual Cycle Count / Adjustment', formHTML, {
        confirmText: 'Apply Adjustment',
        onConfirm: async () => {
            const productId = document.getElementById('adj_product').value;
            const location = document.getElementById('adj_location').value;
            const newCount = parseInt(document.getElementById('adj_count').value);
            const reason = document.getElementById('adj_reason').value;

            if (!productId || !location || isNaN(newCount)) {
                toast.show('Please fill in all fields.', 'error');
                return;
            }

            const product = await dataService.findById('products', productId);
            const locationStock = getLocationStock(product);
            const previousStock = locationStock[location] || 0;

            locationStock[location] = newCount;
            // Keep the system-wide total stock (used by Products, Inventory, Purchase Orders, Reports) in sync
            const newTotal = Object.values(locationStock).reduce((a, b) => a + b, 0);
            await dataService.update('products', product.id, {
                locationStock,
                stock: newTotal,
                status: getStockStatus(newTotal, product.reorderLevel),
                lastUpdated: new Date().toISOString()
            });

            // Log the adjustment
            await dataService.create('stock_adjustments', {
                productId: product.id,
                productName: product.name,
                location: location,
                previousStock: previousStock,
                newStock: newCount,
                reason: reason,
                date: new Date().toISOString(),
                user: store.getState().user?.name || 'System'
            });

            toast.show(`Stock updated for ${product.name} at ${location}.`, 'success');
            modal.close();
            await renderPendingView();
        }
    });
}