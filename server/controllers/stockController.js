const db = require('../config/db');

exports.adjustStock = async (req, res) => {
    const { product_id, type, quantity, reason } = req.body;
    // type: 'IN' or 'OUT'

    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();

        // 1. Insert into stock_adjustments table
        await connection.query(
            'INSERT INTO stock_adjustments (product_id, type, quantity, reason) VALUES (?, ?, ?, ?)',
            [product_id, type, quantity, reason]
        );

        // 2. Update product stock level
        const adjustment = (type === 'IN') ? quantity : -quantity;
        await connection.query(
            'UPDATE products SET stock_quantity = stock_quantity + ? WHERE id = ?',
            [adjustment, product_id]
        );

        await connection.commit();
        res.status(201).json({ message: 'Stock adjusted successfully' });
    } catch (error) {
        await connection.rollback();
        res.status(500).json({ error: error.message });
    } finally {
        connection.release();
    }
};

exports.updateStockAdjustment = async (req, res) => {
    const { id } = req.params;
    const { product_id, type, quantity, reason } = req.body;

    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();

        // 1. Get old adjustment to reverse it
        const [oldAdj] = await connection.query('SELECT * FROM stock_adjustments WHERE id = ?', [id]);
        if (oldAdj.length === 0) {
            throw new Error('Adjustment not found');
        }

        const old = oldAdj[0];
        const reverseOldAdjustment = (old.type === 'IN') ? -old.quantity : old.quantity;
        await connection.query(
            'UPDATE products SET stock_quantity = stock_quantity + ? WHERE id = ?',
            [reverseOldAdjustment, old.product_id]
        );

        // 2. Apply new adjustment
        const newAdjustment = (type === 'IN') ? parseInt(quantity) : -parseInt(quantity);
        await connection.query(
            'UPDATE products SET stock_quantity = stock_quantity + ? WHERE id = ?',
            [newAdjustment, product_id]
        );

        // 3. Update adjustment record
        await connection.query(
            'UPDATE stock_adjustments SET product_id = ?, type = ?, quantity = ?, reason = ? WHERE id = ?',
            [product_id, type, quantity, reason, id]
        );

        await connection.commit();
        res.json({ message: 'Stock adjustment updated successfully' });
    } catch (error) {
        await connection.rollback();
        res.status(500).json({ error: error.message });
    } finally {
        connection.release();
    }
};

exports.deleteStockAdjustment = async (req, res) => {
    const { id } = req.params;

    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();

        // 1. Get adjustment to reverse it
        const [oldAdj] = await connection.query('SELECT * FROM stock_adjustments WHERE id = ?', [id]);
        if (oldAdj.length === 0) {
            throw new Error('Adjustment not found');
        }

        const old = oldAdj[0];
        const reverseAdjustment = (old.type === 'IN') ? -old.quantity : old.quantity;
        await connection.query(
            'UPDATE products SET stock_quantity = stock_quantity + ? WHERE id = ?',
            [reverseAdjustment, old.product_id]
        );

        // 2. Delete adjustment record
        await connection.query('DELETE FROM stock_adjustments WHERE id = ?', [id]);

        await connection.commit();
        res.json({ message: 'Stock adjustment deleted successfully' });
    } catch (error) {
        await connection.rollback();
        res.status(500).json({ error: error.message });
    } finally {
        connection.release();
    }
};

exports.getStockHistory = async (req, res) => {
    try {
        const [rows] = await db.query(`
            SELECT sa.*, p.name as product_name 
            FROM stock_adjustments sa
            JOIN products p ON sa.product_id = p.id
            ORDER BY sa.adjustment_date DESC
        `);
        res.json(rows);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.getAdjustmentDetails = async (req, res) => {
    const { id } = req.params;
    try {
        const [rows] = await db.query(`
            SELECT sa.*, p.name as product_name 
            FROM stock_adjustments sa
            JOIN products p ON sa.product_id = p.id
            WHERE sa.id = ?
        `, [id]);
        if (rows.length === 0) {
            return res.status(404).json({ error: 'Adjustment not found' });
        }
        res.json(rows[0]);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};
