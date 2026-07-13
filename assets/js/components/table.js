export class DataTable {
    constructor(containerId, columns, data, options = {}) {
        this.container = document.getElementById(containerId);
        if (!this.container) throw new Error(`Container #${containerId} not found.`);
        this.columns = columns; this.data = data;
        this.options = { selectable: options.selectable || false, actions: options.actions || false, onEdit: options.onEdit || null, onDelete: options.onDelete || null, ...options };
        this.render();
    }
    updateData(newData) { this.data = newData; this.render(); }
    render() {
        let html = `<div style="overflow-x:auto; border-radius:8px; border:1px solid var(--border-color);"><table style="width:100%; border-collapse:collapse; font-size:0.9rem;">`;
        html += `<thead style="background:var(--bg-gray); border-bottom:2px solid var(--border-color);"><tr>`;
        if (this.options.selectable) html += `<th style="padding:12px 16px; text-align:left; width:40px;"><input type="checkbox" id="select-all"></th>`;
        this.columns.forEach(col => { html += `<th style="padding:12px 16px; text-align:left; font-weight:600; color:var(--text-secondary);">${col.label}</th>`; });
        if (this.options.actions) html += `<th style="padding:12px 16px; text-align:right; font-weight:600; color:var(--text-secondary);">Actions</th>`;
        html += `</tr></thead><tbody style="background:var(--bg-white);">`;
        if (this.data.length === 0) {
            html += `<tr><td colspan="${this.columns.length + (this.options.actions ? 1 : 0) + (this.options.selectable ? 1 : 0)}" style="text-align:center; padding:40px; color:var(--text-secondary);">No records found.</td></tr>`;
        } else {
            this.data.forEach((row) => {
                html += `<tr style="border-bottom:1px solid var(--border-color); transition:background 0.2s;">`;
                if (this.options.selectable) html += `<td style="padding:12px 16px;"><input type="checkbox" class="row-select" data-id="${row.id}"></td>`;
                this.columns.forEach(col => {
                    const value = row[col.key] !== undefined ? row[col.key] : '-';
                    html += `<td style="padding:12px 16px;">${value}</td>`;
                });
                if (this.options.actions) {
                    html += `<td style="padding:12px 16px; text-align:right; display:flex; gap:8px; justify-content:flex-end;">`;
                    if (this.options.onEdit) html += `<button class="table-btn edit-btn" data-id="${row.id}" style="background:#3B82F6; color:white; border:none; padding:6px 12px; border-radius:4px; cursor:pointer;">Edit</button>`;
                    if (this.options.onDelete) html += `<button class="table-btn delete-btn" data-id="${row.id}" style="background:#EF4444; color:white; border:none; padding:6px 12px; border-radius:4px; cursor:pointer;">Delete</button>`;
                    html += `</td>`;
                }
                html += `</tr>`;
            });
        }
        html += `</tbody></table></div>`;
        this.container.innerHTML = html;
        if (this.options.onEdit) {
            this.container.querySelectorAll('.edit-btn').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    const id = e.target.dataset.id;
                    const rowData = this.data.find(r => r.id === id);
                    this.options.onEdit(rowData);
                });
            });
        }
        if (this.options.onDelete) {
            this.container.querySelectorAll('.delete-btn').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    const id = e.target.dataset.id;
                    const rowData = this.data.find(r => r.id === id);
                    this.options.onDelete(rowData);
                });
            });
        }
        const selectAll = document.getElementById('select-all');
        if (selectAll) {
            selectAll.addEventListener('change', (e) => {
                this.container.querySelectorAll('.row-select').forEach(cb => cb.checked = e.target.checked);
            });
        }
    }
}