import { DataService } from '../../assets/js/utils/data-service.js';
import { toast } from '../../assets/js/components/toast.js';
import { store } from '../../assets/js/store.js';

const dataService = new DataService();

// --- RENDER FUNCTION ---
export async function renderReports() {
    const container = document.getElementById('appContent');

    container.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:24px; flex-wrap:wrap; gap:16px;">
            <div>
                <h1 style="font-size:1.5rem; color:var(--text-primary); margin-bottom:4px;">Reports & Analytics</h1>
                <p style="color:var(--text-secondary);">Generate operational reports for printing or export.</p>
            </div>
        </div>

        <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap:20px;" id="reportCards">
            ${createReportCard('Inventory', 'Current stock levels, values, and alerts.', 'inventory')}
            ${createReportCard('Purchase Orders', 'History of all vendor orders and costs.', 'purchase-orders')}
            ${createReportCard('Receiving', 'Inspection logs and damaged/missing goods.', 'receiving')}
            ${createReportCard('Stock Transfers', 'Multi-location movement history.', 'stock-transfer')}
            ${createReportCard('Suppliers', 'Vendor contact information and supply count.', 'suppliers')}
        </div>
        
        <!-- Dynamic Report View Area -->
        <div id="reportViewArea" style="margin-top:24px;"></div>
    `;

    // Attach Event Listeners
    document.querySelectorAll('.generate-report-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const type = e.target.dataset.type;
            generateReport(type);
        });
    });
}

// --- HELPER: REPORT CARD HTML ---
function createReportCard(title, description, type) {
    const iconMap = {
        'inventory': '<path d="M4 7h16M4 12h16M4 17h16"/>',
        'purchase-orders': '<path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"/>',
        'receiving': '<path d="M5 13h14M5 13a2 2 0 01-2-2V5a2 2 0 012-2h14a2 2 0 012 2v6a2 2 0 01-2 2M5 13v4a2 2 0 002 2h10a2 2 0 002-2v-4"/>',
        'stock-transfer': '<path d="M3 6h18M3 12h18M3 18h18"/><path d="M6 3v3M18 3v3M6 21v-3M18 21v-3"/>',
        'suppliers': '<path d="M21 16V8a2 2 0 00-1-1.73l-7-4a2 2 0 00-2 0l-7 4A2 2 0 003 8v8a2 2 0 001 1.73l7 4a2 2 0 002 0l7-4A2 2 0 0021 16z"/><path d="M3.3 7l8.7 5 8.7-5M12 22V12"/>'
    };

    return `
        <div class="card" style="display:flex; flex-direction:column; justify-content:space-between; min-height:180px;">
            <div>
                <div style="margin-bottom:12px;">
                    <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#B91C1C" stroke-width="2">${iconMap[type]}</svg>
                </div>
                <h3 style="font-size:1.1rem; margin-bottom:4px;">${title}</h3>
                <p style="font-size:0.9rem; color:var(--text-secondary);">${description}</p>
            </div>
            <button class="generate-report-btn" data-type="${type}" style="margin-top:16px; background:#1F2937; color:white; padding:8px 16px; border:none; border-radius:6px; cursor:pointer; font-weight:500; width:fit-content;">Generate Report</button>
        </div>
    `;
}

// --- MAIN REPORT GENERATOR ---
async function generateReport(type) {
    const viewArea = document.getElementById('reportViewArea');
    viewArea.innerHTML = `<div style="text-align:center; padding:40px; color:var(--text-secondary);">Generating report...</div>`;

    let html = '';

    switch (type) {
        case 'inventory':
            html = await generateInventoryReport();
            break;
        case 'purchase-orders':
            html = await generatePOReport();
            break;
        case 'receiving':
            html = await generateReceivingReport();
            break;
        case 'stock-transfer':
            html = await generateTransferReport();
            break;
        case 'suppliers':
            html = await generateSupplierReport();
            break;
        default:
            html = `<p>Invalid report type.</p>`;
    }

    viewArea.innerHTML = html;
    
    // Attach Export/Print Listeners to the newly generated report
    document.getElementById('printReportBtn')?.addEventListener('click', () => window.print());
    document.getElementById('exportCsvBtn')?.addEventListener('click', () => exportToCSV(type));
}

// --- INDIVIDUAL REPORT GENERATORS ---

async function generateInventoryReport() {
    const products = await dataService.findAll('products');
    let totalValue = 0;
    let lowStock = 0;
    let outOfStock = 0;

    const rows = products.map(p => {
        // Calculate total stock across all locations
        let totalQty = 0;
        if (typeof p.stock === 'object') {
            totalQty = Object.values(p.stock).reduce((a, b) => a + b, 0);
        } else {
            totalQty = parseInt(p.stock || 0);
        }
        
        const value = totalQty * parseFloat(p.price || 0);
        totalValue += value;

        if (totalQty === 0) outOfStock++;
        else if (totalQty <= (p.reorderLevel || 10)) lowStock++;

        return `<tr style="border-bottom:1px solid #E5E7EB;">
            <td style="padding:8px 12px; text-align:left;">${p.sku || '-'}</td>
            <td style="padding:8px 12px; text-align:left;">${p.name}</td>
            <td style="padding:8px 12px; text-align:center;">${totalQty}</td>
            <td style="padding:8px 12px; text-align:center;">${p.reorderLevel || 10}</td>
            <td style="padding:8px 12px; text-align:right;">₱${parseFloat(p.price || 0).toFixed(2)}</td>
            <td style="padding:8px 12px; text-align:right; font-weight:600;">₱${value.toFixed(2)}</td>
        </tr>`;
    }).join('');

    return `
        <div class="card" style="padding:24px;">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:24px; flex-wrap:wrap;">
                <div>
                    <h2 style="font-size:1.5rem;">Inventory Summary Report</h2>
                    <p style="color:var(--text-secondary);">Generated on ${new Date().toLocaleString()}</p>
                </div>
                <div style="display:flex; gap:8px;">
                    <button id="exportCsvBtn" style="padding:8px 12px; background:#F3F4F6; border:1px solid #E5E7EB; border-radius:6px; cursor:pointer;">Export CSV</button>
                    <button id="printReportBtn" style="padding:8px 12px; background:#B91C1C; color:white; border:none; border-radius:6px; cursor:pointer;">Print / PDF</button>
                </div>
            </div>

            <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap:16px; margin-bottom:24px; background:#F9FAFB; padding:16px; border-radius:8px;">
                <div><span style="color:var(--text-secondary);">Total Items</span><br><strong style="font-size:1.2rem;">${products.length}</strong></div>
                <div><span style="color:var(--text-secondary);">Total Value</span><br><strong style="font-size:1.2rem; color:#10B981;">₱${totalValue.toFixed(2)}</strong></div>
                <div><span style="color:var(--text-secondary);">Low Stock</span><br><strong style="font-size:1.2rem; color:#F59E0B;">${lowStock}</strong></div>
                <div><span style="color:var(--text-secondary);">Out of Stock</span><br><strong style="font-size:1.2rem; color:#EF4444;">${outOfStock}</strong></div>
            </div>

            <table style="width:100%; border-collapse:collapse; margin-top:16px;">
                <thead>
                    <tr style="background:#1F2937; color:white;">
                        <th style="padding:12px; text-align:left;">SKU</th>
                        <th style="padding:12px; text-align:left;">Product</th>
                        <th style="padding:12px; text-align:center;">Stock</th>
                        <th style="padding:12px; text-align:center;">Reorder</th>
                        <th style="padding:12px; text-align:right;">Price</th>
                        <th style="padding:12px; text-align:right;">Total Value</th>
                    </tr>
                </thead>
                <tbody>${rows}</tbody>
            </table>
        </div>
    `;
}

async function generatePOReport() {
    const pos = await dataService.findAll('purchase_orders');
    const sorted = pos.sort((a, b) => new Date(b.orderDate) - new Date(a.orderDate));

    const rows = sorted.map(po => `
        <tr style="border-bottom:1px solid #E5E7EB;">
            <td style="padding:8px 12px; text-align:left; font-weight:500;">${po.poNumber}</td>
            <td style="padding:8px 12px; text-align:left;">${po.supplier}</td>
            <td style="padding:8px 12px; text-align:center;">${new Date(po.orderDate).toLocaleDateString()}</td>
            <td style="padding:8px 12px; text-align:center;">${po.items ? po.items.reduce((sum, i) => sum + i.quantity, 0) : 0}</td>
            <td style="padding:8px 12px; text-align:right; font-weight:600;">₱${parseFloat(po.total || 0).toFixed(2)}</td>
            <td style="padding:8px 12px; text-align:center;"><span style="background:${po.status === 'Received' ? '#D1FAE5' : '#FEF3C7'}; color:${po.status === 'Received' ? '#065F46' : '#92400E'}; padding:2px 8px; border-radius:999px; font-size:0.8rem;">${po.status}</span></td>
        </tr>
    `).join('');

    return `
        <div class="card" style="padding:24px;">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:24px;">
                <div>
                    <h2 style="font-size:1.5rem;">Purchase Order History</h2>
                    <p style="color:var(--text-secondary);">Total Orders: ${sorted.length}</p>
                </div>
                <div style="display:flex; gap:8px;">
                    <button id="exportCsvBtn" style="padding:8px 12px; background:#F3F4F6; border:1px solid #E5E7EB; border-radius:6px; cursor:pointer;">Export CSV</button>
                    <button id="printReportBtn" style="padding:8px 12px; background:#B91C1C; color:white; border:none; border-radius:6px; cursor:pointer;">Print / PDF</button>
                </div>
            </div>
            <table style="width:100%; border-collapse:collapse; margin-top:16px;">
                <thead>
                    <tr style="background:#1F2937; color:white;">
                        <th style="padding:12px; text-align:left;">PO #</th>
                        <th style="padding:12px; text-align:left;">Supplier</th>
                        <th style="padding:12px; text-align:center;">Date</th>
                        <th style="padding:12px; text-align:center;">Items</th>
                        <th style="padding:12px; text-align:right;">Total</th>
                        <th style="padding:12px; text-align:center;">Status</th>
                    </tr>
                </thead>
                <tbody>${rows}</tbody>
            </table>
        </div>
    `;
}

async function generateReceivingReport() {
    const receivings = await dataService.findAll('receivings');
    const sorted = receivings.sort((a, b) => new Date(b.date) - new Date(a.date));

    const rows = sorted.map(r => `
        <tr style="border-bottom:1px solid #E5E7EB;">
            <td style="padding:8px 12px; text-align:left;">${new Date(r.date).toLocaleString()}</td>
            <td style="padding:8px 12px; text-align:left;">${r.poNumber}</td>
            <td style="padding:8px 12px; text-align:left;">${r.supplier}</td>
            <td style="padding:8px 12px; text-align:center; color:#10B981; font-weight:600;">${r.accepted}</td>
            <td style="padding:8px 12px; text-align:center; color:#EF4444; font-weight:600;">${r.damaged}</td>
            <td style="padding:8px 12px; text-align:center; color:#F59E0B; font-weight:600;">${r.missing}</td>
            <td style="padding:8px 12px; text-align:left; font-size:0.9rem;">${r.receivedBy}</td>
        </tr>
    `).join('');

    return `
        <div class="card" style="padding:24px;">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:24px;">
                <div>
                    <h2 style="font-size:1.5rem;">Receiving & Inspection Log</h2>
                    <p style="color:var(--text-secondary);">Tracking quality control and damages.</p>
                </div>
                <div style="display:flex; gap:8px;">
                    <button id="exportCsvBtn" style="padding:8px 12px; background:#F3F4F6; border:1px solid #E5E7EB; border-radius:6px; cursor:pointer;">Export CSV</button>
                    <button id="printReportBtn" style="padding:8px 12px; background:#B91C1C; color:white; border:none; border-radius:6px; cursor:pointer;">Print / PDF</button>
                </div>
            </div>
            <table style="width:100%; border-collapse:collapse; margin-top:16px;">
                <thead>
                    <tr style="background:#1F2937; color:white;">
                        <th style="padding:12px; text-align:left;">Date</th>
                        <th style="padding:12px; text-align:left;">PO #</th>
                        <th style="padding:12px; text-align:left;">Supplier</th>
                        <th style="padding:12px; text-align:center;">Accepted</th>
                        <th style="padding:12px; text-align:center;">Damaged</th>
                        <th style="padding:12px; text-align:center;">Missing</th>
                        <th style="padding:12px; text-align:left;">Inspector</th>
                    </tr>
                </thead>
                <tbody>${rows}</tbody>
            </table>
        </div>
    `;
}

async function generateTransferReport() {
    const transfers = await dataService.findAll('stock_transfers');
    const sorted = transfers.sort((a, b) => new Date(b.date) - new Date(a.date));

    const rows = sorted.map(t => `
        <tr style="border-bottom:1px solid #E5E7EB;">
            <td style="padding:8px 12px; text-align:left;">${new Date(t.date).toLocaleString()}</td>
            <td style="padding:8px 12px; text-align:left;">${t.productName}</td>
            <td style="padding:8px 12px; text-align:center;">${t.fromLocation}</td>
            <td style="padding:8px 12px; text-align:center;">${t.toLocation}</td>
            <td style="padding:8px 12px; text-align:center; font-weight:600;">${t.quantity}</td>
            <td style="padding:8px 12px; text-align:center;"><span style="background:${t.status === 'Completed' ? '#D1FAE5' : '#FEF3C7'}; color:${t.status === 'Completed' ? '#065F46' : '#92400E'}; padding:2px 8px; border-radius:999px; font-size:0.8rem;">${t.status}</span></td>
        </tr>
    `).join('');

    return `
        <div class="card" style="padding:24px;">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:24px;">
                <div>
                    <h2 style="font-size:1.5rem;">Stock Transfer History</h2>
                    <p style="color:var(--text-secondary);">Tracking movement between locations.</p>
                </div>
                <div style="display:flex; gap:8px;">
                    <button id="exportCsvBtn" style="padding:8px 12px; background:#F3F4F6; border:1px solid #E5E7EB; border-radius:6px; cursor:pointer;">Export CSV</button>
                    <button id="printReportBtn" style="padding:8px 12px; background:#B91C1C; color:white; border:none; border-radius:6px; cursor:pointer;">Print / PDF</button>
                </div>
            </div>
            <table style="width:100%; border-collapse:collapse; margin-top:16px;">
                <thead>
                    <tr style="background:#1F2937; color:white;">
                        <th style="padding:12px; text-align:left;">Date</th>
                        <th style="padding:12px; text-align:left;">Product</th>
                        <th style="padding:12px; text-align:center;">From</th>
                        <th style="padding:12px; text-align:center;">To</th>
                        <th style="padding:12px; text-align:center;">Qty</th>
                        <th style="padding:12px; text-align:center;">Status</th>
                    </tr>
                </thead>
                <tbody>${rows}</tbody>
            </table>
        </div>
    `;
}

async function generateSupplierReport() {
    const suppliers = await dataService.findAll('suppliers');

    const rows = suppliers.map(s => `
        <tr style="border-bottom:1px solid #E5E7EB;">
            <td style="padding:8px 12px; text-align:left; font-weight:500;">${s.company}</td>
            <td style="padding:8px 12px; text-align:left;">${s.contactPerson}</td>
            <td style="padding:8px 12px; text-align:left;"><a href="mailto:${s.email}" style="color:#B91C1C;">${s.email}</a></td>
            <td style="padding:8px 12px; text-align:center;">${s.phone}</td>
            <td style="padding:8px 12px; text-align:center;">${s.productCount || 0}</td>
        </tr>
    `).join('');

    return `
        <div class="card" style="padding:24px;">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:24px;">
                <div>
                    <h2 style="font-size:1.5rem;">Supplier Directory</h2>
                    <p style="color:var(--text-secondary);">Active vendors and contact details.</p>
                </div>
                <div style="display:flex; gap:8px;">
                    <button id="exportCsvBtn" style="padding:8px 12px; background:#F3F4F6; border:1px solid #E5E7EB; border-radius:6px; cursor:pointer;">Export CSV</button>
                    <button id="printReportBtn" style="padding:8px 12px; background:#B91C1C; color:white; border:none; border-radius:6px; cursor:pointer;">Print / PDF</button>
                </div>
            </div>
            <table style="width:100%; border-collapse:collapse; margin-top:16px;">
                <thead>
                    <tr style="background:#1F2937; color:white;">
                        <th style="padding:12px; text-align:left;">Company</th>
                        <th style="padding:12px; text-align:left;">Contact Person</th>
                        <th style="padding:12px; text-align:left;">Email</th>
                        <th style="padding:12px; text-align:center;">Phone</th>
                        <th style="padding:12px; text-align:center;">Products</th>
                    </tr>
                </thead>
                <tbody>${rows}</tbody>
            </table>
        </div>
    `;
}

// --- EXPORT UTILITY ---
async function exportToCSV(type) {
    let data = [];
    // Each column maps a display header to the real field name (and an optional formatter/computed value)
    let columns = [];
    let fileName = '';

    switch(type) {
        case 'inventory':
            data = await dataService.findAll('products');
            columns = [
                { header: 'SKU', key: 'sku' },
                { header: 'Name', key: 'name' },
                { header: 'Stock', value: p => typeof p.stock === 'object' ? Object.values(p.stock).reduce((a, b) => a + b, 0) : parseInt(p.stock || 0) },
                { header: 'Price', value: p => parseFloat(p.price || 0).toFixed(2) },
                { header: 'Value', value: p => {
                    const qty = typeof p.stock === 'object' ? Object.values(p.stock).reduce((a, b) => a + b, 0) : parseInt(p.stock || 0);
                    return (qty * parseFloat(p.price || 0)).toFixed(2);
                } }
            ];
            fileName = 'inventory_report';
            break;
        case 'purchase-orders':
            data = await dataService.findAll('purchase_orders');
            columns = [
                { header: 'PO #', key: 'poNumber' },
                { header: 'Supplier', key: 'supplier' },
                { header: 'Date', value: po => new Date(po.orderDate).toLocaleDateString() },
                { header: 'Total', value: po => parseFloat(po.total || 0).toFixed(2) },
                { header: 'Status', key: 'status' }
            ];
            fileName = 'po_history';
            break;
        case 'receiving':
            data = await dataService.findAll('receivings');
            columns = [
                { header: 'Date', value: r => new Date(r.date).toLocaleDateString() },
                { header: 'PO #', key: 'poNumber' },
                { header: 'Supplier', key: 'supplier' },
                { header: 'Accepted', key: 'accepted' },
                { header: 'Damaged', key: 'damaged' },
                { header: 'Missing', key: 'missing' },
                { header: 'Inspector', key: 'receivedBy' }
            ];
            fileName = 'receiving_log';
            break;
        case 'stock-transfer':
            data = await dataService.findAll('stock_transfers');
            columns = [
                { header: 'Date', value: t => new Date(t.date).toLocaleDateString() },
                { header: 'Product', key: 'productName' },
                { header: 'From', key: 'fromLocation' },
                { header: 'To', key: 'toLocation' },
                { header: 'Qty', key: 'quantity' },
                { header: 'Status', key: 'status' }
            ];
            fileName = 'transfer_history';
            break;
        case 'suppliers':
            data = await dataService.findAll('suppliers');
            columns = [
                { header: 'Company', key: 'company' },
                { header: 'Contact', key: 'contactPerson' },
                { header: 'Email', key: 'email' },
                { header: 'Phone', key: 'phone' },
                { header: 'Products', key: 'productCount' }
            ];
            fileName = 'supplier_directory';
            break;
        default:
            toast.show('Export format not supported.', 'error');
            return;
    }

    // Generate CSV String
    let csvContent = columns.map(c => c.header).join(',') + '\n';

    data.forEach(row => {
        const values = columns.map(col => {
            let val = col.value ? col.value(row) : (row[col.key] !== undefined ? row[col.key] : '');
            if (typeof val === 'string' && val.includes(',')) {
                val = `"${val}"`; // Escape commas
            }
            return val;
        });
        csvContent += values.join(',') + '\n';
    });

    // Trigger Download
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `${fileName}_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    
    toast.show('CSV file downloaded successfully!', 'success');
}