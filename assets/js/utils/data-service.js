import { Sanitizer } from './sanitizer.js';

export class DataService {
    constructor() { this.dbKey = 'ramYumDB'; this.initializeDB(); }
    
    initializeDB() {
        if (!localStorage.getItem(this.dbKey)) {
            const seedData = {
                users: [
                    { id: 'u1', name: 'Admin User', email: 'admin@ramyum.com', username: 'admin', password: 'bXlzZWN1cmVwYXNz', role: 'admin', verified: true },
                    { id: 'u2', name: 'Staff User', email: 'staff@ramyum.com', username: 'staff', password: 'c3RhZmZwYXNz', role: 'staff', verified: true }
                ],
                suppliers: [
                    { id: 's1', company: 'Seoul Trading Co.', contactPerson: 'Minji Kim', email: 'minji@seoultrade.co.kr', phone: '+82 10 1234 5678', address: '123 Gangnam-daero, Seoul, South Korea', taxId: '123-45-67890', paymentTerms: 'Net 30', notes: 'Primary supplier for Korean snacks.', productCount: 2 },
                    { id: 's2', company: 'Osaka Premium Imports', contactPerson: 'Taro Tanaka', email: 'taro@osakapremium.jp', phone: '+81 6 1234 5678', address: '45 Namba, Osaka, Japan', taxId: 'JP-87654321', paymentTerms: 'Net 15', notes: 'High quality rice and seafood.', productCount: 1 }
                ],
                products: [
                    { id: 'p1', name: 'Kimchi Ramen', sku: 'KR-001', category: 'Noodles', price: 5.99, stock: 45, reorderLevel: 20, status: 'In Stock', description: 'Spicy fermented cabbage ramen', image: '', lastUpdated: new Date().toISOString(), supplierId: 's1' },
                    { id: 'p2', name: 'Premium Sushi Rice', sku: 'SR-002', category: 'Rice', price: 12.50, stock: 8, reorderLevel: 15, status: 'Low Stock', description: 'High quality short grain rice', image: '', lastUpdated: new Date().toISOString(), supplierId: 's2' }
                ],
                inventory_movements: [],
                purchase_orders: [],
                stock_transfers: [],
                stock_adjustments: [],
                receivings: [],
                categories: []
            };
            localStorage.setItem(this.dbKey, JSON.stringify(seedData));
        }
    }
    getDB() { return JSON.parse(localStorage.getItem(this.dbKey)); }
    saveDB(db) { localStorage.setItem(this.dbKey, JSON.stringify(db)); }
    async findAll(collection) { return new Promise((resolve) => { setTimeout(() => { const db = this.getDB(); resolve(db[collection] || []); }, 100); }); }
    async findById(collection, id) { return new Promise((resolve) => { setTimeout(() => { const db = this.getDB(); const item = db[collection].find(record => record.id === id); resolve(item || null); }, 100); }); }
    
    async create(collection, data) {
        return new Promise((resolve) => {
            setTimeout(() => {
                const db = this.getDB();
                const sanitizedData = Sanitizer.sanitizeObject(data);
                sanitizedData.id = `${collection}_${Date.now()}`;
                // Force numeric safety on save
                if (sanitizedData.price !== undefined) sanitizedData.price = parseFloat(sanitizedData.price);
                if (sanitizedData.stock !== undefined && typeof sanitizedData.stock !== 'object') sanitizedData.stock = parseInt(sanitizedData.stock);
                
                db[collection].push(sanitizedData);
                this.saveDB(db);
                resolve(sanitizedData);
            }, 150);
        });
    }

    async update(collection, id, data) {
        return new Promise((resolve, reject) => {
            setTimeout(() => {
                const db = this.getDB();
                const index = db[collection].findIndex(record => record.id === id);
                if (index === -1) return reject(new Error('Record not found'));

                const sanitizedData = Sanitizer.sanitizeObject(data);
                // Force numeric safety on save
                if (sanitizedData.price !== undefined) sanitizedData.price = parseFloat(sanitizedData.price);
                if (sanitizedData.stock !== undefined && typeof sanitizedData.stock !== 'object') sanitizedData.stock = parseInt(sanitizedData.stock);

                db[collection][index] = { ...db[collection][index], ...sanitizedData };
                this.saveDB(db);
                resolve(db[collection][index]);
            }, 150);
        });
    }
    
    async delete(collection, id) {
        return new Promise((resolve, reject) => {
            setTimeout(() => {
                const db = this.getDB();
                const index = db[collection].findIndex(record => record.id === id);
                if (index === -1) return reject(new Error('Record not found'));
                db[collection].splice(index, 1);
                this.saveDB(db);
                resolve(true);
            }, 150);
        });
    }
}

