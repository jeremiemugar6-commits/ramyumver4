import { DataService } from '../../assets/js/utils/data-service.js';
import { Validator } from '../../assets/js/utils/validator.js';
import { toast } from '../../assets/js/components/toast.js';
import { modal } from '../../assets/js/components/modal.js';
import { DataTable } from '../../assets/js/components/table.js';
import { store } from '../../assets/js/store.js';
import { Sanitizer } from '../../assets/js/utils/sanitizer.js';

const dataService = new DataService();
let currentProducts = [];
let filteredProducts = [];
let productTable = null;

// --- RENDER FUNCTION ---
export async function renderProductCatalog() {
    const container = document.getElementById('appContent');
    const userRole = store.getState().role;
    const canEdit = userRole === 'admin' || userRole === 'manager';

    container.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:24px; flex-wrap:wrap; gap:16px;">
            <div>
                <h1 style="font-size:1.5rem; color:var(--text-primary); margin-bottom:4px;">Product Catalog</h1>
                <p style="color:var(--text-secondary);">Manage your store's product listings.</p>
            </div>
            ${canEdit ? `<button id="addProductBtn" style="background:var(--primary-red); color:white; padding:10px 20px; border:none; border-radius:8px; font-weight:600; cursor:pointer; display:flex; align-items:center; gap:8px;">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14M5 12h14"/></svg>
                Add Product
            </button>` : ''}
        </div>
        <div style="display:flex; gap:16px; margin-bottom:20px; flex-wrap:wrap;">
            <input type="text" id="productSearch" placeholder="Search by name, SKU..." style="flex:1; min-width:200px; padding:10px 14px; border:1px solid var(--border-color); border-radius:8px; background:var(--bg-white); color:var(--text-primary);">
            <select id="categoryFilter" style="padding:10px 14px; border:1px solid var(--border-color); border-radius:8px; background:var(--bg-white); color:var(--text-primary);"><option value="">All Categories</option></select>
            <select id="statusFilter" style="padding:10px 14px; border:1px solid var(--border-color); border-radius:8px; background:var(--bg-white); color:var(--text-primary);"><option value="">All Status</option><option value="In Stock">In Stock</option><option value="Low Stock">Low Stock</option><option value="Out of Stock">Out of Stock</option></select>
        </div>
        <div id="productTableContainer"></div>
    `;

    document.getElementById('addProductBtn')?.addEventListener('click', () => openProductForm());
    document.getElementById('productSearch')?.addEventListener('input', applyFilters);
    document.getElementById('categoryFilter')?.addEventListener('change', applyFilters);
    document.getElementById('statusFilter')?.addEventListener('change', applyFilters);

    await loadProducts();
}

async function loadProducts() {
    try {
        currentProducts = await dataService.findAll('products');
        const categories = await dataService.findAll('categories');
        const catFilter = document.getElementById('categoryFilter');
        categories.forEach(cat => {
            const opt = document.createElement('option');
            opt.value = cat.name;
            opt.textContent = cat.name;
            catFilter.appendChild(opt);
        });
        applyFilters();
    } catch (error) {
        toast.show('Failed to load products.', 'error');
        console.error(error);
    }
}

function applyFilters() {
    const searchTerm = document.getElementById('productSearch').value.toLowerCase();
    const category = document.getElementById('categoryFilter').value;
    const status = document.getElementById('statusFilter').value;
    
    filteredProducts = currentProducts.filter(p => {
        // Check if search term matches name, SKU, OR category name
        const matchesSearch = searchTerm === '' || 
            p.name.toLowerCase().includes(searchTerm) || 
            (p.sku || '').toLowerCase().includes(searchTerm) ||
            (p.category || '').toLowerCase().includes(searchTerm);
        
        // Check category filter
        const matchesCategory = !category || p.category === category;
        
        // Check status filter
        const matchesStatus = !status || p.status === status;
        
        return matchesSearch && matchesCategory && matchesStatus;
    });
    renderTable();
}

function renderTable() {
    const container = document.getElementById('productTableContainer');
    const userRole = store.getState().role;
    const canEdit = userRole === 'admin' || userRole === 'manager';
    const canDelete = userRole === 'admin';

    const columns = [
        { key: 'image', label: 'Image' },
        { key: 'sku', label: 'SKU' },
        { key: 'name', label: 'Name' },
        { key: 'category', label: 'Category' },
        { key: 'stock', label: 'Stock' },
        { key: 'price', label: 'Price' },
        { key: 'status', label: 'Status' }
    ];

    // Format the data for the table view
    const formattedData = filteredProducts.map(p => ({
        ...p,
        image: p.image ? `<img src="${p.image}" style="width:40px; height:40px; object-fit:cover; border-radius:4px;">` : `<div style="width:40px; height:40px; background:#E5E7EB; border-radius:4px;"></div>`,
        stock: `<span style="font-weight:600;">${p.stock || 0}</span>`,
        price: `₱${parseFloat(p.price || 0).toFixed(2)}`,
        status: `<span style="padding:4px 8px; border-radius:4px; font-size:0.8rem; font-weight:500; ${p.status === 'In Stock' ? 'background:#D1FAE5; color:#065F46;' : p.status === 'Low Stock' ? 'background:#FEF3C7; color:#92400E;' : 'background:#FEE2E2; color:#991B1B;'}">${p.status || 'Unknown'}</span>`
    }));

    if (!productTable) {
        productTable = new DataTable('productTableContainer', columns, formattedData, {
            actions: canEdit,
            onEdit: (rowData) => openProductForm(rowData),
            onDelete: canDelete ? (rowData) => confirmDelete(rowData) : null
        });
    } else {
        productTable.updateData(formattedData);
    }
}

async function openProductForm(existingProduct = null) {
    const isEdit = !!existingProduct;
    const title = isEdit ? `Edit Product: ${existingProduct.name}` : 'Add New Product';

    const formHTML = `
        <form id="productForm" style="display:grid; gap:16px;">
            <div style="display:grid; grid-template-columns:1fr 1fr; gap:16px;">
<div><label style="display:block; font-weight:500; margin-bottom:4px;">Product Name *</label><input type="text" id="p_name" value="${isEdit ? Sanitizer.sanitizeString(String(existingProduct.name ?? '')) : ''}" class="form-input" required></div>
<div><label style="display:block; font-weight:500; margin-bottom:4px;">SKU *</label><input type="text" id="p_sku" value="${isEdit ? Sanitizer.sanitizeString(String(existingProduct.sku ?? '')) : ''}" class="form-input" required></div>
<div><label style="display:block; font-weight:500; margin-bottom:4px;">Category *</label><input type="text" id="p_category" value="${isEdit ? Sanitizer.sanitizeString(String(existingProduct.category ?? '')) : ''}" class="form-input" required></div>
<div><label style="display:block; font-weight:500; margin-bottom:4px;">Price (₱) *</label><input type="number" step="0.01" id="p_price" value="${isEdit ? existingProduct.price ?? '' : ''}" class="form-input" required></div>
<div><label style="display:block; font-weight:500; margin-bottom:4px;">Stock Quantity *</label><input type="number" id="p_stock" value="${isEdit ? Sanitizer.sanitizeString(String(existingProduct.stock ?? '')) : ''}" class="form-input" required></div>
                <div><label style="display:block; font-weight:500; margin-bottom:4px;">Status</label><select id="p_status" class="form-input"><option value="In Stock" ${isEdit && existingProduct.status === 'In Stock' ? 'selected' : ''}>In Stock</option><option value="Low Stock" ${isEdit && existingProduct.status === 'Low Stock' ? 'selected' : ''}>Low Stock</option><option value="Out of Stock" ${isEdit && existingProduct.status === 'Out of Stock' ? 'selected' : ''}>Out of Stock</option></select></div>
            </div>
            <div><label style="display:block; font-weight:500; margin-bottom:4px;">Description</label><textarea id="p_description" rows="3" class="form-input" style="resize:vertical;">${isEdit ? existingProduct.description || '' : ''}</textarea></div>
        </form>
    `;

    modal.open(title, formHTML, {
        confirmText: isEdit ? 'Update Product' : 'Add Product',
        onConfirm: async () => {
            const name = document.getElementById('p_name').value.trim();
            const sku = document.getElementById('p_sku').value.trim();
            const category = document.getElementById('p_category').value.trim();
            const price = parseFloat(document.getElementById('p_price').value) || 0;
            const stock = parseInt(document.getElementById('p_stock').value) || 0;
            const status = document.getElementById('p_status').value;
            const description = document.getElementById('p_description').value.trim();

            const rules = { name: 'required', sku: 'required', category: 'required' };
            const validation = Validator.validateForm({ name, sku, category, price, stock }, rules);
            
            if (!validation.isValid) {
                toast.show(Object.values(validation.errors)[0], 'error');
                return;
            }

            try {
                let result;
                if (isEdit) {
                    result = await dataService.update('products', existingProduct.id, { name, sku, category, price, stock, status, description });
                    toast.show('Product updated!', 'success');
                } else {
                    result = await dataService.create('products', { name, sku, category, price, stock, status, description });
                    toast.show('Product added!', 'success');
                }
                
                // Explicitly close the modal first
                modal.close();
                
                // Reload the data immediately (This forces the table to update)
                await loadProducts();
                
            } catch (error) {
                console.error("Submit Error:", error);
                toast.show('Failed to save product. Check console for details.', 'error');
            }
        }
    });
}

async function confirmDelete(rowData) {
    modal.open(`Delete ${rowData.name}?`, `<p style="color:var(--text-secondary);">Are you sure you want to delete this product?</p>`, {
        confirmText: 'Delete',
        onConfirm: async () => {
            try {
                await dataService.delete('products', rowData.id);
                toast.show('Product deleted.', 'info');
                modal.close();
                await loadProducts();
            } catch (error) {
                toast.show('Failed to delete product.', 'error');
            }
        }
    });
}