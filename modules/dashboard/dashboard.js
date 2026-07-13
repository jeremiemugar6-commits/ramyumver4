import { DataService } from '../../assets/js/utils/data-service.js';
import { store } from '../../assets/js/store.js';

const dataService = new DataService();

// --- RENDER FUNCTION ---
export async function renderDashboard() {
    const container = document.getElementById('appContent');
    const user = store.getState().user;

    container.innerHTML = `
        <div style="margin-bottom:24px;">
            <h1 style="font-size:1.5rem; color:var(--text-primary); margin-bottom:4px;">Welcome back${user?.name ? `, ${user.name}` : ''}!</h1>
            <p style="color:var(--text-secondary);">Here's what's happening in your store today.</p>
        </div>
        <div class="grid-4" id="dashboardStats">
            <div class="card"><p style="color:var(--text-secondary);">Total Products</p><h2 style="font-size:2rem;" id="statTotalProducts">--</h2></div>
            <div class="card"><p style="color:var(--text-secondary);">Pending Orders</p><h2 style="font-size:2rem;" id="statPendingOrders">--</h2></div>
            <div class="card"><p style="color:var(--text-secondary);">Active Users</p><h2 style="font-size:2rem;" id="statActiveUsers">--</h2></div>
            <div class="card"><p style="color:var(--text-secondary);">Low Stock Alerts</p><h2 style="font-size:2rem; color:#F59E0B;" id="statLowStock">--</h2></div>
        </div>
        <div class="card" id="lowStockCard" style="margin-top:4px;">
            <h3 style="margin-bottom:16px;">Low Stock Items</h3>
            <div id="lowStockList" style="color:var(--text-secondary);">Loading...</div>
        </div>
    `;

    await loadStats();
}

async function loadStats() {
    try {
        const [products, purchaseOrders, users] = await Promise.all([
            dataService.findAll('products'),
            dataService.findAll('purchase_orders'),
            dataService.findAll('users')
        ]);

        const totalProducts = products.length;
        const pendingOrders = purchaseOrders.filter(po => po.status === 'Draft' || po.status === 'Pending Approval').length;
        const activeUsers = users.filter(u => u.verified).length;

        const lowStockItems = products.filter(p => {
            const qty = typeof p.stock === 'object' ? Object.values(p.stock).reduce((a, b) => a + b, 0) : parseInt(p.stock || 0);
            const reorder = parseInt(p.reorderLevel || 10);
            return qty <= reorder;
        });

        document.getElementById('statTotalProducts').textContent = totalProducts;
        document.getElementById('statPendingOrders').textContent = pendingOrders;
        document.getElementById('statActiveUsers').textContent = activeUsers;
        document.getElementById('statLowStock').textContent = lowStockItems.length;

        const listEl = document.getElementById('lowStockList');
        if (lowStockItems.length === 0) {
            listEl.innerHTML = `<p>All products are sufficiently stocked.</p>`;
        } else {
            listEl.innerHTML = lowStockItems.map(p => {
                const qty = typeof p.stock === 'object' ? Object.values(p.stock).reduce((a, b) => a + b, 0) : parseInt(p.stock || 0);
                return `
                <div style="display:flex; justify-content:space-between; padding:10px 0; border-bottom:1px solid var(--border-color);">
                    <span>${p.name} <span style="color:var(--text-secondary); font-size:0.85rem;">(${p.sku || 'N/A'})</span></span>
                    <span style="font-weight:600; color:${qty === 0 ? '#EF4444' : '#F59E0B'};">${qty} left</span>
                </div>`;
            }).join('');
        }
    } catch (error) {
        console.error('Failed to load dashboard stats:', error);
        document.getElementById('lowStockList').innerHTML = `<p style="color:#EF4444;">Failed to load dashboard data.</p>`;
    }
}
