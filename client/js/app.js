import { api } from './api.js';

// DOM Elements
const sidebarLinks = document.querySelectorAll('.sidebar-nav li');
const views = document.querySelectorAll('.view');
const viewTitle = document.getElementById('view-title');
const modal = document.getElementById('modal-container');
const modalTitle = document.getElementById('modal-title');
const dynamicForm = document.getElementById('dynamic-form');
const closeModal = document.querySelector('.close-modal');

function getPlural(type) {
    if (type === 'category') return 'categories';
    if (type === 'stock-adjust') return 'stock-adjust';
    return type + 's';
}

function getEndpoint(type) {
    if (type === 'category') return '/categories';
    if (type === 'stock-adjust') return '/stock';
    return `/${type}s`;
}

// Special case for fetching the list of items (some endpoints differ from the POST/PUT/DELETE ones)
function getListEndpoint(type) {
    if (type === 'stock-adjust') return '/stock/history';
    return getEndpoint(type);
}

// Initial Load
document.addEventListener('DOMContentLoaded', () => {
    switchView('dashboard');
    loadDashboardData();
    setupEventListeners();
});

function setupEventListeners() {
    // Sidebar Navigation
    sidebarLinks.forEach(link => {
        link.addEventListener('click', () => {
            const viewName = link.getAttribute('data-view');
            switchView(viewName);
        });
    });

    // Add Button Listeners
    document.getElementById('add-product-btn').addEventListener('click', () => showForm('product'));
    document.getElementById('add-category-btn').addEventListener('click', () => showForm('category'));
    document.getElementById('add-supplier-btn').addEventListener('click', () => showForm('supplier'));
    document.getElementById('add-sale-btn').addEventListener('click', () => showForm('sale'));
    document.getElementById('add-adjust-btn').addEventListener('click', () => showForm('stock-adjust'));

    // Form Submission
    dynamicForm.addEventListener('submit', handleFormSubmit);

    // Modal Close
    closeModal.onclick = () => modal.style.display = "none";
    window.onclick = (event) => {
        if (event.target == modal) modal.style.display = "none";
    };

    // --- Event Delegation for Table Actions ---
    document.getElementById('content-area').addEventListener('click', async (e) => {
        const btn = e.target.closest('button');
        if (!btn) return;

        const id = btn.dataset.id;
        const type = btn.dataset.type;

        // View Sale
        if (btn.classList.contains('view-sale-btn')) {
            try {
                // Try fetching by ID first, if 404, fallback to finding in list
                const endpoint = getEndpoint(type);
                try {
                    const sale = await api.get(`${endpoint}/${id}`);
                    showSaleDetails(sale);
                } catch (err) {
                    const sales = await api.get(endpoint);
                    const sale = sales.find(s => s.id == id);
                    if (sale) showSaleDetails(sale);
                    else throw err;
                }
            } catch (error) {
                alert('Error loading sale details: ' + error.message);
            }
        }

        // Edit
        if (btn.classList.contains('edit-btn')) {
            try {
                const endpoint = getEndpoint(type);
                let item;
                
                // For sales and stock adjustments, fetch full details by ID to ensure we have all needed data
                if (type === 'sale' || type === 'stock-adjust') {
                    try {
                        item = await api.get(`${endpoint}/${id}`);
                    } catch (err) {
                        const items = await api.get(getListEndpoint(type));
                        item = items.find(i => i.id == id);
                    }
                } else {
                    const items = await api.get(endpoint);
                    item = items.find(i => i.id == id);
                }

                if (item) {
                    showForm(type, item);
                } else {
                    alert('Error: Item not found.');
                }
            } catch (error) {
                alert('Error loading item for edit: ' + error.message);
            }
        }

        // Delete
        if (btn.classList.contains('delete-btn')) {
            if (confirm('Are you sure you want to delete this item?')) {
                try {
                    const url = `${getEndpoint(type)}/${id}`;
                    await api.delete(url);
                    // Refresh view
                    if (type === 'sale') loadSales();
                    else if (type === 'stock-adjust') loadStockHistory();
                    else if (type === 'product') loadProducts();
                    else if (type === 'category') loadCategories();
                    else if (type === 'supplier') loadSuppliers();
                    
                    if (type === 'sale' || type === 'stock-adjust') loadDashboardData();
                } catch (error) {
                    alert('Error deleting item: ' + error.message);
                }
            }
        }
    });
}

function switchView(viewName) {
    // Update Sidebar
    sidebarLinks.forEach(l => l.classList.remove('active'));
    const activeLink = document.querySelector(`[data-view="${viewName}"]`);
    if (activeLink) activeLink.classList.add('active');

    // Update View Visibility
    views.forEach(v => v.classList.remove('active'));
    const activeView = document.getElementById(`${viewName}-view`);
    if (activeView) activeView.classList.add('active');

    // Update Header
    viewTitle.textContent = viewName.split('-').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');

    // Load Data based on view
    if (viewName === 'dashboard') loadDashboardData();
    if (viewName === 'products') loadProducts();
    if (viewName === 'categories') loadCategories();
    if (viewName === 'suppliers') loadSuppliers();
    if (viewName === 'sales') loadSales();
    if (viewName === 'stock-adjust') loadStockHistory();
}

// --- Form Handling ---

async function showForm(type, data = null) {
    modalTitle.textContent = (data ? 'Edit ' : 'Add New ') + type.charAt(0).toUpperCase() + type.slice(1);
    dynamicForm.innerHTML = '<div class="loading">Loading fields...</div>';
    modal.style.display = 'block';
    dynamicForm.setAttribute('data-type', type);
    if (data) dynamicForm.setAttribute('data-id', data.id);
    else dynamicForm.removeAttribute('data-id');

    let html = '';

    try {
        if (type === 'category') {
            html = `
                <div class="form-group">
                    <label>Name</label>
                    <input type="text" name="name" value="${data?.name || ''}" required>
                </div>
                <div class="form-group">
                    <label>Description</label>
                    <textarea name="description">${data?.description || ''}</textarea>
                </div>
            `;
        } else if (type === 'supplier') {
            html = `
                <div class="form-group">
                    <label>Supplier Name</label>
                    <input type="text" name="name" value="${data?.name || ''}" required>
                </div>
                <div class="form-group">
                    <label>Contact Person</label>
                    <input type="text" name="contact_person" value="${data?.contact_person || ''}">
                </div>
                <div class="form-group">
                    <label>Phone</label>
                    <input type="text" name="phone" value="${data?.phone || ''}">
                </div>
                <div class="form-group">
                    <label>Email</label>
                    <input type="email" name="email" value="${data?.email || ''}">
                </div>
            `;
        } else if (type === 'product') {
            const categories = await api.get('/categories');
            const suppliers = await api.get('/suppliers');
            html = `
                <div class="form-group">
                    <label>SKU</label>
                    <input type="text" name="sku" value="${data?.sku || ''}" required>
                </div>
                <div class="form-group">
                    <label>Product Name</label>
                    <input type="text" name="name" value="${data?.name || ''}" required>
                </div>
                <div class="form-group">
                    <label>Category</label>
                    <select name="category_id">
                        <option value="">Select Category</option>
                        ${categories.map(c => `<option value="${c.id}" ${data?.category_id == c.id ? 'selected' : ''}>${c.name}</option>`).join('')}
                    </select>
                </div>
                <div class="form-group">
                    <label>Supplier</label>
                    <select name="supplier_id">
                        <option value="">Select Supplier</option>
                        ${suppliers.map(s => `<option value="${s.id}" ${data?.supplier_id == s.id ? 'selected' : ''}>${s.name}</option>`).join('')}
                    </select>
                </div>
                <div class="form-group">
                    <label>Unit Price</label>
                    <input type="number" step="0.01" name="unit_price" value="${data?.unit_price || '0.00'}" required>
                </div>
                <div class="form-group">
                    <label>Initial Stock</label>
                    <input type="number" name="stock_quantity" value="${data?.stock_quantity || '0'}" ${data ? 'disabled' : ''}>
                </div>
                <div class="form-group">
                    <label>Reorder Level</label>
                    <input type="number" name="reorder_level" value="${data?.reorder_level || '10'}">
                </div>
            `;
        } else if (type === 'stock-adjust') {
            const products = await api.get('/products');
            html = `
                <div class="form-group">
                    <label>Product</label>
                    <select name="product_id" required>
                        <option value="">Select Product</option>
                        ${products.map(p => `<option value="${p.id}" ${data?.product_id == p.id ? 'selected' : ''}>${p.name} (Stock: ${p.stock_quantity})</option>`).join('')}
                    </select>
                </div>
                <div class="form-group">
                    <label>Type</label>
                    <select name="type" required>
                        <option value="IN" ${data?.type === 'IN' ? 'selected' : ''}>Stock In (+)</option>
                        <option value="OUT" ${data?.type === 'OUT' ? 'selected' : ''}>Stock Out (-)</option>
                    </select>
                </div>
                <div class="form-group">
                    <label>Quantity</label>
                    <input type="number" name="quantity" value="${data?.quantity || ''}" required min="1">
                </div>
                <div class="form-group">
                    <label>Reason</label>
                    <input type="text" name="reason" value="${data?.reason || ''}" placeholder="e.g., Restock, Damaged">
                </div>
            `;
        } else if (type === 'sale') {
            const products = await api.get('/products');
            const items = data?.items || [{ product_id: '', quantity: 1, unit_price: '' }];
            
            html = `
                <div class="form-group">
                    <label>Customer Name</label>
                    <input type="text" name="customer_name" value="${data?.customer_name || ''}" placeholder="Walk-in">
                </div>
                <div class="form-group">
                    <label>Payment Type</label>
                    <select name="payment_type">
                        <option value="Cash" ${data?.payment_type === 'Cash' ? 'selected' : ''}>Cash</option>
                        <option value="GCash" ${data?.payment_type === 'GCash' ? 'selected' : ''}>GCash</option>
                        <option value="Bank Transfer" ${data?.payment_type === 'Bank Transfer' ? 'selected' : ''}>Bank Transfer</option>
                    </select>
                </div>
                <div id="sale-items-container">
                    <div style="display:flex; justify-content:between; align-items:center;">
                        <h4>Sale Items</h4>
                        <button type="button" class="btn btn-sm" id="add-item-row" style="margin-left:auto;"><i class="fas fa-plus"></i> Add Item</button>
                    </div>
                    ${items.map((item, index) => `
                        <div class="sale-item-row" style="display:flex; gap:10px; margin-bottom:10px;">
                            <select name="product_id[]" required class="sale-product-select" style="flex:2;">
                                <option value="">Select Product</option>
                                ${products.map(p => `<option value="${p.id}" data-price="${p.unit_price}" ${item.product_id == p.id ? 'selected' : ''}>${p.name}</option>`).join('')}
                            </select>
                            <input type="number" name="quantity[]" placeholder="Qty" required min="1" value="${item.quantity}" class="sale-qty-input" style="flex:1;">
                            <input type="number" name="unit_price[]" placeholder="Price" step="0.01" required value="${item.unit_price}" class="sale-price-input" style="flex:1;">
                        </div>
                    `).join('')}
                </div>
            `;
        }

        html += `<button type="submit" class="btn btn-primary" style="width:100%; margin-top:20px;">Save changes</button>`;
        dynamicForm.innerHTML = html;

        // Add event listeners for dynamic elements
        if (type === 'sale') {
            const setupRowListeners = (row) => {
                const productSelect = row.querySelector('.sale-product-select');
                productSelect.addEventListener('change', (e) => {
                    const priceInput = e.target.parentElement.querySelector('.sale-price-input');
                    const selectedOption = e.target.options[e.target.selectedIndex];
                    if (selectedOption.dataset.price) {
                        priceInput.value = selectedOption.dataset.price;
                    }
                });
            };

            dynamicForm.querySelectorAll('.sale-item-row').forEach(setupRowListeners);

            const addRowBtn = document.getElementById('add-item-row');
            if (addRowBtn) {
                addRowBtn.addEventListener('click', () => {
                    const container = document.getElementById('sale-items-container');
                    const newRow = document.createElement('div');
                    newRow.className = 'sale-item-row';
                    newRow.style = 'display:flex; gap:10px; margin-bottom:10px;';
                    newRow.innerHTML = `
                        <select name="product_id[]" required class="sale-product-select" style="flex:2;">
                            <option value="">Select Product</option>
                            ${products.map(p => `<option value="${p.id}" data-price="${p.unit_price}">${p.name}</option>`).join('')}
                        </select>
                        <input type="number" name="quantity[]" placeholder="Qty" required min="1" value="1" class="sale-qty-input" style="flex:1;">
                        <input type="number" name="unit_price[]" placeholder="Price" step="0.01" required class="sale-price-input" style="flex:1;">
                    `;
                    container.appendChild(newRow);
                    setupRowListeners(newRow);
                });
            }
        }
    } catch (error) {
        dynamicForm.innerHTML = `<div class="error">Error loading form: ${error.message}</div>`;
    }
}

async function handleFormSubmit(e) {
    e.preventDefault();
    const type = dynamicForm.getAttribute('data-type');
    const id = dynamicForm.getAttribute('data-id');
    const formData = new FormData(dynamicForm);
    let payload = {};

    if (type === 'sale') {
        const pids = formData.getAll('product_id[]');
        const qtys = formData.getAll('quantity[]');
        const prices = formData.getAll('unit_price[]' );
        payload = {
            customer_name: formData.get('customer_name') || 'Walk-in',
            payment_type: formData.get('payment_type'),
            items: pids.map((pid, i) => ({
                product_id: pid,
                quantity: parseInt(qtys[i]),
                unit_price: parseFloat(prices[i])
            })).filter(item => item.product_id)
        };
    } else {
        payload = Object.fromEntries(formData.entries());
    }

    try {
        let result;
        const endpoint = getEndpoint(type);
        
        if (id) {
            result = await api.put(`${endpoint}/${id}`, payload);
        } else {
            // Fix: Stock adjustments use /adjust for POST
            const postEndpoint = (type === 'stock-adjust') ? `${endpoint}/adjust` : endpoint;
            result = await api.post(postEndpoint, payload);
        }

        if (result.error) throw new Error(result.error);

        modal.style.display = 'none';
        switchView(getPlural(type));
        if (type === 'sale' || type === 'stock-adjust') loadDashboardData(); 
    } catch (error) {
        console.error(`Error in handleFormSubmit for ${type} (ID: ${id}):`, error);
        alert('Error: ' + error.message);
    }
}

// --- Data Loading Functions ---

async function loadDashboardData() {
    try {
        const sales = await api.get('/sales');
        const products = await api.get('/products');

        // Stats
        const totalAmount = Array.isArray(sales) ? sales.reduce((sum, s) => sum + parseFloat(s.total_amount), 0) : 0;
        document.getElementById('total-sales-amount').textContent = `₱${totalAmount.toLocaleString(undefined, {minimumFractionDigits: 2})}`;
        document.getElementById('total-sales-count').textContent = Array.isArray(sales) ? sales.length : 0;

        const lowStock = Array.isArray(products) ? products.filter(p => p.stock_quantity <= p.reorder_level) : [];
        document.getElementById('low-stock-count').textContent = lowStock.length;

        // Recent Sales Table
        const tbody = document.querySelector('#recent-sales-table tbody');
        if (Array.isArray(sales)) {
            tbody.innerHTML = sales.slice(0, 5).map(s => `
                <tr>
                    <td>${new Date(s.sale_date).toLocaleDateString()}</td>
                    <td>${s.customer_name || 'Walk-in'}</td>
                    <td>₱${parseFloat(s.total_amount).toFixed(2)}</td>
                    <td>${s.payment_type}</td>
                </tr>
            `).join('');
        }
    } catch (error) {
        console.error('Error loading dashboard:', error);
    }
}

async function loadProducts() {
    const tbody = document.querySelector('#products-table tbody');
    tbody.innerHTML = '<tr><td colspan="6">Loading...</td></tr>';
    try {
        const products = await api.get('/products');
        if (Array.isArray(products)) {
            tbody.innerHTML = products.map(p => `
                <tr>
                    <td>${p.sku}</td>
                    <td>${p.name}</td>
                    <td>${p.category_name || 'N/A'}</td>
                    <td>₱${parseFloat(p.unit_price).toFixed(2)}</td>
                    <td class="${p.stock_quantity <= p.reorder_level ? 'text-danger' : ''}">${p.stock_quantity}</td>
                    <td>
                        <button class="btn-icon edit-btn" data-type="product" data-id="${p.id}"><i class="fas fa-edit"></i></button>
                        <button class="btn-icon text-danger delete-btn" data-type="product" data-id="${p.id}"><i class="fas fa-trash"></i></button>
                    </td>
                </tr>
            `).join('');
        }
    } catch (error) {
        console.error('Error loading products:', error);
    }
}

async function loadCategories() {
    const tbody = document.querySelector('#categories-table tbody');
    tbody.innerHTML = '<tr><td colspan="3">Loading...</td></tr>';
    try {
        const categories = await api.get('/categories');
        if (Array.isArray(categories)) {
            tbody.innerHTML = categories.map(c => `
                <tr>
                    <td>${c.name}</td>
                    <td>${c.description || ''}</td>
                    <td>
                        <button class="btn-icon edit-btn" data-type="category" data-id="${c.id}"><i class="fas fa-edit"></i></button>
                        <button class="btn-icon text-danger delete-btn" data-type="category" data-id="${c.id}"><i class="fas fa-trash"></i></button>
                    </td>
                </tr>
            `).join('');
        }
    } catch (error) {
        console.error('Error loading categories:', error);
    }
}

async function loadSuppliers() {
    const tbody = document.querySelector('#suppliers-table tbody');
    tbody.innerHTML = '<tr><td colspan="5">Loading...</td></tr>';
    try {
        const suppliers = await api.get('/suppliers');
        if (Array.isArray(suppliers)) {
            tbody.innerHTML = suppliers.map(s => `
                <tr>
                    <td>${s.name}</td>
                    <td>${s.contact_person || ''}</td>
                    <td>${s.phone || ''}</td>
                    <td>${s.email || ''}</td>
                    <td>
                        <button class="btn-icon edit-btn" data-type="supplier" data-id="${s.id}"><i class="fas fa-edit"></i></button>
                        <button class="btn-icon text-danger delete-btn" data-type="supplier" data-id="${s.id}"><i class="fas fa-trash"></i></button>
                    </td>
                </tr>
            `).join('');
        }
    } catch (error) {
        console.error('Error loading suppliers:', error);
    }
}

async function loadSales() {
    const tbody = document.querySelector('#sales-table tbody');
    tbody.innerHTML = '<tr><td colspan="5">Loading...</td></tr>';
    try {
        const sales = await api.get('/sales');
        if (Array.isArray(sales)) {
            tbody.innerHTML = sales.map(s => `
                <tr>
                    <td>${new Date(s.sale_date).toLocaleString()}</td>
                    <td>${s.customer_name || 'Walk-in'}</td>
                    <td>₱${parseFloat(s.total_amount).toFixed(2)}</td>
                    <td>${s.payment_type}</td>
                    <td>
                        <button class="btn-icon view-sale-btn" data-type="sale" data-id="${s.id}"><i class="fas fa-eye"></i></button>
                        <button class="btn-icon edit-btn" data-type="sale" data-id="${s.id}"><i class="fas fa-edit"></i></button>
                        <button class="btn-icon text-danger delete-btn" data-type="sale" data-id="${s.id}"><i class="fas fa-trash"></i></button>
                    </td>
                </tr>
            `).join('');
        }
    } catch (error) {
        console.error('Error loading sales:', error);
    }
}

function showSaleDetails(sale) {
    modalTitle.textContent = 'Sale Details';
    modal.style.display = 'block';
    dynamicForm.innerHTML = `
        <div class="sale-details">
            <p><strong>Date:</strong> ${new Date(sale.sale_date).toLocaleString()}</p>
            <p><strong>Customer:</strong> ${sale.customer_name || 'Walk-in'}</p>
            <p><strong>Payment:</strong> ${sale.payment_type}</p>
            <p><strong>Total Amount:</strong> ₱${parseFloat(sale.total_amount).toFixed(2)}</p>
            <hr>
            <h4>Items</h4>
            <table>
                <thead>
                    <tr>
                        <th>Product</th>
                        <th>Qty</th>
                        <th>Price</th>
                        <th>Subtotal</th>
                    </tr>
                </thead>
                <tbody>
                    ${sale.items.map(item => `
                        <tr>
                            <td>${item.product_name}</td>
                            <td>${item.quantity}</td>
                            <td>₱${parseFloat(item.unit_price).toFixed(2)}</td>
                            <td>₱${parseFloat(item.subtotal).toFixed(2)}</td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        </div>
    `;
}

async function loadStockHistory() {
    const tbody = document.querySelector('#stock-adjust-table tbody');
    tbody.innerHTML = '<tr><td colspan="5">Loading...</td></tr>';
    try {
        const history = await api.get('/stock/history');
        if (Array.isArray(history)) {
            tbody.innerHTML = history.map(h => `
                <tr>
                    <td>${new Date(h.adjustment_date).toLocaleString()}</td>
                    <td>${h.product_name}</td>
                    <td><span class="badge ${h.type === 'IN' ? 'bg-success' : 'bg-danger'}">${h.type}</span></td>
                    <td>${h.quantity}</td>
                    <td>${h.reason || ''}</td>
                    <td>
                        <button class="btn-icon edit-btn" data-type="stock-adjust" data-id="${h.id}"><i class="fas fa-edit"></i></button>
                        <button class="btn-icon text-danger delete-btn" data-type="stock-adjust" data-id="${h.id}"><i class="fas fa-trash"></i></button>
                    </td>
                </tr>
            `).join('');
        }
    } catch (error) {
        console.error('Error loading stock history:', error);
    }
}
