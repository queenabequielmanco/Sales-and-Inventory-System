const db = require('../config/db');

exports.getAllProducts = async (req, res) => {
    try {
        const [rows] = await db.query(`
            SELECT p.*, c.name as category_name, s.name as supplier_name 
            FROM products p
            LEFT JOIN categories c ON p.category_id = c.id
            LEFT JOIN suppliers s ON p.supplier_id = s.id
        `);
        res.json(rows);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.createProduct = async (req, res) => {
    let { category_id, supplier_id, sku, name, unit_price, stock_quantity, reorder_level } = req.body;
    
    // Handle empty strings for optional foreign keys
    category_id = category_id === '' ? null : category_id;
    supplier_id = supplier_id === '' ? null : supplier_id;

    try {
        const [result] = await db.query(
            'INSERT INTO products (category_id, supplier_id, sku, name, unit_price, stock_quantity, reorder_level) VALUES (?, ?, ?, ?, ?, ?, ?)',
            [category_id, supplier_id, sku, name, unit_price, stock_quantity, reorder_level]
        );
        res.status(201).json({ id: result.insertId, ...req.body });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.updateProduct = async (req, res) => {
    const { id } = req.params;
    let { category_id, supplier_id, sku, name, unit_price, stock_quantity, reorder_level } = req.body;

    // Handle empty strings for optional foreign keys
    category_id = category_id === '' ? null : category_id;
    supplier_id = supplier_id === '' ? null : supplier_id;

    try {
        await db.query(
            'UPDATE products SET category_id = ?, supplier_id = ?, sku = ?, name = ?, unit_price = ?, stock_quantity = ?, reorder_level = ? WHERE id = ?',
            [category_id, supplier_id, sku, name, unit_price, stock_quantity, reorder_level, id]
        );
        res.json({ id, ...req.body });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.deleteProduct = async (req, res) => {
    const { id } = req.params;
    try {
        await db.query('DELETE FROM products WHERE id = ?', [id]);
        res.status(204).end();
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};
