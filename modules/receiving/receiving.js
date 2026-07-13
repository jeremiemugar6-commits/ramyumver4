import { DataService } from '../../assets/js/utils/data-service.js';
import { toast } from '../../assets/js/components/toast.js';
import { modal } from '../../assets/js/components/modal.js';
import { DataTable } from '../../assets/js/components/table.js';
import { store } from '../../assets/js/store.js';

const dataService = new DataService();

// --- RENDER FUNCTION ---
export async function renderReceiving() {
    const container = document.getElementById('appContent');
    const userRole = store.getState().role;
    const canReceive = userRole === 'admin' || userRole === 'manager' || userRole === 'staff';

    container.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:24px; flex-wrap:wrap; gap:16px;">
            <div>
                <h1 style="font-size:1.5rem; color:var(--text-primary); margin-bottom:4px;">Product Receiving & Inspection</h1>
                <p style="color:var(--text-secondary);">Inspect incoming deliveries and manage damaged or missing items.</p>
            </div>
            ${canReceive ? `<button id="viewPOBtn" style="background:var(--secondary-orange); color:white; padding:10px 20px; border:none; border-radius:8px; font-weight:600; cursor:pointer; display:flex; align-items:center; gap:8px;">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14M5 12h14"/></svg>
                Receive Delivery
            </button>` : ''}
        </div>

        <!-- View Toggle -->
        <div style="display:flex; gap:8px; margin-bottom:16px; border-bottom:1px solid var(--border-color); padding-bottom:12px;">
            <button class="view-tab active" data-view="pending" style="padding:8px 16px; background:transparent; border:none; border-bottom:2px solid var(--primary-red); color:var(--primary-red); font-weight:500; cursor:pointer;">Pending Deliveries</button>
            <button class="view-tab" data-view="history" style="padding:8px 16px; background:transparent; border:none; color:var(--text-secondary); cursor:pointer;">Receiving History</button>
        </div>

        <!-- Table Container -->
        <div id="receivingDataContainer"></div>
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
                await renderHistoryView();
            } else {
                await renderPendingView();
            }
        });
    });

    document.getElementById('viewPOBtn')?.addEventListener('click', () => openInspectionModal());

    // Initial Load
    await renderPendingView();
}

// --- RENDER: PENDING DELIVERIES ---
async function renderPendingView() {
    const container = document.getElementById('receivingDataContainer');
    
    // Fetch all approved POs
    const allPOs = await dataService.findAll('purchase_orders');
    const pendingPOs = allPOs.filter(po => po.status === 'Approved');

    if (pendingPOs.length === 0) {
        container.innerHTML = `
            <div class="card" style="text-align:center; padding:40px;">
                <p style="color:var(--text-secondary); font-size:1.1rem;">No pending deliveries.</p>
                <p style="color:var(--text-secondary); font-size:0.9rem;">Approved Purchase Orders will appear here for inspection.</p>
            </div>
        `;
        return;
    }

    const columns = [
        { key: 'poNumber', label: 'PO #' },
        { key: 'supplier', label: 'Supplier' },
        { key: 'orderDate', label: 'Ordered On' },
        { key: 'total', label: 'Total Value' },
        { key: 'actions', label: '' }
    ];

    const formattedData = pendingPOs.map(po => ({
        ...po,
        orderDate: new Date(po.orderDate).toLocaleDateString(),
        total: `$${parseFloat(po.total || 0).toFixed(2)}`,
        actions: `<button class="inspect-btn" data-id="${po.id}" style="background:#B91C1C; color:white; border:none; padding:6px 12px; border-radius:4px; cursor:pointer; font-weight:500;">Inspect Delivery</button>`
    }));

    container.innerHTML = `<div id="pendingTableContainer"></div>`;
    new DataTable('pendingTableContainer', columns, formattedData, { actions: false });

    // Attach Inspect Button Listeners
    container.querySelectorAll('.inspect-btn').forEach(btn => {
        btn.addEventListener('click', async (e) => {
            const poId = e.target.dataset.id;
            const poData = await dataService.findById('purchase_orders', poId);
            openInspectionModal(poData);
        });
    });
}

// --- RENDER: RECEIVING HISTORY ---
async function renderHistoryView() {
    const container = document.getElementById('receivingDataContainer');
    
    // For this demo, we use a simulated "receivings" collection
    // In production, this can be a separate collection or logs from inventory movements
    let history = await dataService.findAll('receivings');
    
    if (history.length === 0) {
        container.innerHTML = `
            <div class="card" style="text-align:center; padding:40px;">
                <p style="color:var(--text-secondary); font-size:1.1rem;">No receiving history yet.</p>
            </div>
        `;
        return;
    }

    history.sort((a, b) => new Date(b.date) - new Date(a.date));

    const columns = [
        { key: 'date', label: 'Received Date' },
        { key: 'poNumber', label: 'PO #' },
        { key: 'supplier', label: 'Supplier' },
        { key: 'accepted', label: 'Accepted' },
        { key: 'damaged', label: 'Damaged' },
        { key: 'missing', label: 'Missing' },
        { key: 'receivedBy', label: 'Inspected By' }
    ];

    const formattedData = history.map(h => ({
        ...h,
        date: new Date(h.date).toLocaleString(),
        accepted: `<span style="color:#10B981; font-weight:600;">${h.accepted}</span>`,
        damaged: `<span style="color:#EF4444; font-weight:600;">${h.damaged}</span>`,
        missing: `<span style="color:#F59E0B; font-weight:600;">${h.missing}</span>`
    }));

    container.innerHTML = `<div id="historyTableContainer"></div>`;
    new DataTable('historyTableContainer', columns, formattedData, { actions: false });
}

// --- CORE FEATURE: INSPECTION MODAL ---
async function openInspectionModal(existingPO = null) {
    let targetPO = existingPO;
    let suppliers = [];

    // If no specific PO is passed, show a selection dropdown
    if (!targetPO) {
        const allPOs = await dataService.findAll('purchase_orders');
        const pendingPOs = allPOs.filter(p => p.status === 'Approved');
        suppliers = await dataService.findAll('suppliers');

        if (pendingPOs.length === 0) {
            toast.show('No approved POs awaiting delivery.', 'info');
            return;
        }

        const selectHTML = `
            <div style="margin-bottom:16px;">
                <label style="display:block; font-weight:500; margin-bottom:4px;">Select Delivery to Inspect *</label>
                <select id="deliverySelect" class="form-input">
                    <option value="">-- Select PO --</option>
                    ${pendingPOs.map(po => `
                        <option value="${po.id}">${po.poNumber} - ${po.supplier} ($${parseFloat(po.total).toFixed(2)})</option>
                    `).join('')}
                </select>
            </div>
        `;

        // Open a quick selector modal first
        modal.open('Select Delivery', selectHTML, {
            confirmText: 'Start Inspection',
            onConfirm: async () => {
                const selectedId = document.getElementById('deliverySelect').value;
                if (!selectedId) { toast.show('Please select a PO.', 'error'); return; }
                const poData = await dataService.findById('purchase_orders', selectedId);
                modal.close(); // Close selection modal
                renderInspectionForm(poData);
            }
        });
    } else {
        renderInspectionForm(targetPO);
    }
}

function renderInspectionForm(poData) {
    const title = `Inspect Delivery: ${poData.poNumber}`;

    // Build dynamic inspection items form
    let itemsHTML = poData.items.map((item, index) => `
        <div class="inspection-item" style="display:grid; grid-template-columns:2fr 1fr 1fr 1fr; gap:8px; padding:12px; border:1px solid var(--border-color); border-radius:8px; margin-bottom:8px; align-items:center;">
            <div style="font-weight:500;">${item.productName}</div>
            <div>
                <label style="font-size:0.8rem; display:block;">Accept</label>
                <input type="number" class="ins-accept" min="0" max="${item.quantity}" value="${item.quantity}" style="width:60px; padding:4px; border:1px solid var(--border-color); border-radius:4px;">
            </div>
            <div>
                <label style="font-size:0.8rem; display:block;">Damaged</label>
                <input type="number" class="ins-damaged" min="0" max="${item.quantity}" value="0" style="width:60px; padding:4px; border:1px solid var(--border-color); border-radius:4px;">
            </div>
            <div>
                <label style="font-size:0.8rem; display:block;">Missing</label>
                <input type="number" class="ins-missing" min="0" max="${item.quantity}" value="0" style="width:60px; padding:4px; border:1px solid var(--border-color); border-radius:4px;">
            </div>
        </div>
    `).join('');

    const formHTML = `
        <div style="margin-bottom:16px;">
            <p style="color:var(--text-secondary);">Supplier: <strong>${poData.supplier}</strong></p>
            <p style="color:var(--text-secondary);">Expected Delivery: ${new Date().toLocaleDateString()}</p>
        </div>
        
        <div style="border-top:1px solid var(--border-color); padding-top:16px;">
            <h4 style="margin-bottom:8px;">Inspect Items</h4>
            <p style="font-size:0.8rem; color:var(--text-secondary); margin-bottom:8px;">Adjust quantities as necessary. The system will automatically update inventory.</p>
            <div id="inspectionItemsContainer">
                ${itemsHTML}
            </div>
        </div>

        <div style="margin-top:16px;">
            <label style="display:block; font-weight:500; margin-bottom:4px;">Inspection Notes</label>
            <textarea id="inspectionNotes" rows="2" class="form-input" style="resize:vertical;" placeholder="Any remarks about the delivery..."></textarea>
        </div>
    `;

    modal.open(title, formHTML, {
        confirmText: 'Complete Receiving',
        onConfirm: async () => {
            const itemRows = document.querySelectorAll('.inspection-item');
            let totalAccepted = 0;
            let totalDamaged = 0;
            let totalMissing = 0;
            let updatesRequired = [];

            let valid = true;

            itemRows.forEach((row, index) => {
                const item = poData.items[index];
                const accept = parseInt(row.querySelector('.ins-accept').value) || 0;
                const damaged = parseInt(row.querySelector('.ins-damaged').value) || 0;
                const missing = parseInt(row.querySelector('.ins-missing').value) || 0;

                // Validation: Accept + Damaged + Missing must equal the original PO quantity
                if ((accept + damaged + missing) !== item.quantity) {
                    valid = false;
                    toast.show(`Item "${item.productName}" totals do not match PO quantity.`, 'error');
                }

                totalAccepted += accept;
                totalDamaged += damaged;
                totalMissing += missing;

                // Prepare inventory updates
                if (accept > 0) {
                    updatesRequired.push({
                        productName: item.productName,
                        quantityToAdd: accept
                    });
                }
            });

            if (!valid) return;

            // --- PROCESS DATABASE UPDATES ---
            try {
                // 1. Update Inventory via DataService
                const allProducts = await dataService.findAll('products');
                
                for (let update of updatesRequired) {
                    const prod = allProducts.find(p => p.name.toLowerCase() === update.productName.toLowerCase());
                    if (prod) {
                        const newStock = parseInt(prod.stock) + update.quantityToAdd;
                        await dataService.update('products', prod.id, {
                            stock: newStock,
                            status: newStock > (prod.reorderLevel || 10) ? 'In Stock' : 'Low Stock'
                        });
                    }
                }

                // 2. Mark Purchase Order as 'Received'
                await dataService.update('purchase_orders', poData.id, { status: 'Received' });

                // 3. Log into Receiving History
                const historyEntry = {
                    poId: poData.id,
                    poNumber: poData.poNumber,
                    supplier: poData.supplier,
                    date: new Date().toISOString(),
                    accepted: totalAccepted,
                    damaged: totalDamaged,
                    missing: totalMissing,
                    notes: document.getElementById('inspectionNotes').value.trim(),
                    receivedBy: store.getState().user?.name || 'System'
                };
                await dataService.create('receivings', historyEntry);

                toast.show('Delivery received and inspected successfully!', 'success');
                modal.close();
                await renderPendingView();

            } catch (error) {
                console.error(error);
                toast.show('Failed to complete receiving process.', 'error');
            }
        }
    });
}