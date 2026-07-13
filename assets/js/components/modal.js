import { store } from '../store.js';

export class Modal {
    constructor() {
        this.overlay = null;
        this.modalContent = null;
        this.isOpen = false;
        this.callbacks = { onConfirm: null, onCancel: null, onOpen: null };
        this.createModalStructure();
    }

    createModalStructure() {
        this.overlay = document.createElement('div');
        this.overlay.id = 'app-modal-overlay';
        this.overlay.style.cssText = `
            position: fixed;
            top: 0; left: 0; width: 100%; height: 100%;
            background: rgba(0, 0, 0, 0.5);
            backdrop-filter: blur(4px);
            display: none;
            align-items: center;
            justify-content: center;
            z-index: 999;
            opacity: 0;
            transition: opacity 0.3s ease;
        `;

        this.modalContent = document.createElement('div');
        this.modalContent.id = 'app-modal-box';
        this.modalContent.style.cssText = `
            background: var(--bg-white);
            border-radius: 16px;
            padding: 24px;
            max-width: 500px;
            width: 90%;
            box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.1);
            transform: scale(0.9);
            transition: transform 0.3s ease;
            max-height: 90vh;
            overflow-y: auto;
            color: var(--text-primary);
            position: relative;
        `;

        this.overlay.appendChild(this.modalContent);
        document.body.appendChild(this.overlay);

        this.overlay.addEventListener('click', (e) => {
            if (e.target === this.overlay) this.close();
        });

        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && this.isOpen) this.close();
        });
    }

    open(title, bodyHTML, actions = {}) {
        this.isOpen = true;
        this.callbacks = {
            onConfirm: actions.onConfirm || null,
            onCancel: actions.onCancel || null,
            onOpen: actions.onOpen || null
        };

        const confirmText = actions.confirmText || 'Confirm';
        const cancelText = actions.cancelText || 'Cancel';
        const showFooter = actions.hideFooter !== true;

        this.modalContent.innerHTML = `
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:20px; border-bottom:1px solid var(--border-color); padding-bottom:12px;">
                <h2 style="font-size:1.25rem; margin:0; font-weight:600;">${title}</h2>
                <button id="modal-close-icon" style="background:none; border:none; font-size:1.5rem; cursor:pointer; color:var(--text-secondary);">&times;</button>
            </div>
            <div id="modal-body">${bodyHTML}</div>
            ${showFooter ? `
            <div style="display:flex; justify-content:flex-end; gap:12px; margin-top:24px; border-top:1px solid var(--border-color); padding-top:16px;">
                <button id="modal-cancel-btn" style="padding:8px 16px; background:transparent; border:1px solid var(--border-color); border-radius:6px; color:var(--text-secondary); cursor:pointer;">${cancelText}</button>
                <button id="modal-confirm-btn" style="padding:8px 16px; background:var(--primary-red); color:white; border:none; border-radius:6px; cursor:pointer; font-weight:500;">${confirmText}</button>
            </div>` : ''}
        `;

        document.getElementById('modal-close-icon')?.addEventListener('click', () => this.close());
        document.getElementById('modal-cancel-btn')?.addEventListener('click', () => {
            if (this.callbacks.onCancel) this.callbacks.onCancel();
            this.close();
        });

        const confirmBtn = document.getElementById('modal-confirm-btn');
        if (confirmBtn) {
            confirmBtn.addEventListener('click', () => {
                if (this.callbacks.onConfirm) this.callbacks.onConfirm();
            });
        }

        // Animate Open
        this.overlay.style.display = 'flex';
        requestAnimationFrame(() => {
            this.overlay.style.opacity = '1';
            this.modalContent.style.transform = 'scale(1)';
            
            // Execute onOpen callback immediately after rendering
            if (this.callbacks.onOpen) {
                this.callbacks.onOpen();
            }
        });
    }

    close() {
        if (!this.isOpen) return;
        this.isOpen = false;
        this.overlay.style.opacity = '0';
        this.modalContent.style.transform = 'scale(0.9)';
        setTimeout(() => {
            this.overlay.style.display = 'none';
            this.modalContent.innerHTML = '';
        }, 300);
    }
}

export const modal = new Modal();