const db = require('../config/db');

exports.createSale = async (req, res) => {
    const { customer_name, payment_type, items } = req.body;
    // items is an array of { product_id, quantity, unit_price }

    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();

        // 1. Calculate total amount
        let total_amount = 0;
        items.forEach(item => {
            total_amount += item.quantity * item.unit_price;
        });

        // 2. Insert into sales table
        const [saleResult] = await connection.query(
            'INSERT INTO sales (total_amount, payment_type, customer_name) VALUES (?, ?, ?)',
            [total_amount, payment_type, customer_name]
        );
        const sale_id = saleResult.insertId;

        // 3. Insert sale items and update stock
        for (const item of items) {
            const subtotal = item.quantity * item.unit_price;
            await connection.query(
                'INSERT INTO sale_items (sale_id, product_id, quantity, unit_price, subtotal) VALUES (?, ?, ?, ?, ?)',
                [sale_id, item.product_id, item.quantity, item.unit_price, subtotal]
            );

            // Update product stock
            await connection.query(
                'UPDATE products SET stock_quantity = stock_quantity - ? WHERE id = ?',
                [item.quantity, item.product_id]
            );
        }

        await connection.commit();
        res.status(201).json({ sale_id, total_amount, message: 'Sale processed successfully' });
    } catch (error) {
        await connection.rollback();
        res.status(500).json({ error: error.message });
    } finally {
        connection.release();
    }
};

exports.updateSale = async (req, res) => {
    const { id } = req.params;
    const { customer_name, payment_type, items } = req.body;

    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();

        // 1. Get original items to reverse stock
        const [oldItems] = await connection.query('SELECT product_id, quantity FROM sale_items WHERE sale_id = ?', [id]);
        for (const item of oldItems) {
            await connection.query(
                'UPDATE products SET stock_quantity = stock_quantity + ? WHERE id = ?',
                [item.quantity, item.product_id]
            );
        }

        // 2. Delete old items
        await connection.query('DELETE FROM sale_items WHERE sale_id = ?', [id]);

        // 3. Calculate new total amount and insert new items
        let total_amount = 0;
        for (const item of items) {
            const subtotal = item.quantity * item.unit_price;
            total_amount += subtotal;
            
            await connection.query(
                'INSERT INTO sale_items (sale_id, product_id, quantity, unit_price, subtotal) VALUES (?, ?, ?, ?, ?)',
                [id, item.product_id, item.quantity, item.unit_price, subtotal]
            );

            // Update product stock
            await connection.query(
                'UPDATE products SET stock_quantity = stock_quantity - ? WHERE id = ?',
                [item.quantity, item.product_id]
            );
        }

        // 4. Update sales table
        await connection.query(
            'UPDATE sales SET total_amount = ?, payment_type = ?, customer_name = ? WHERE id = ?',
            [total_amount, payment_type, customer_name, id]
        );

        await connection.commit();
        res.json({ message: 'Sale updated successfully' });
    } catch (error) {
        await connection.rollback();
        res.status(500).json({ error: error.message });
    } finally {
        connection.release();
    }
};

exports.deleteSale = async (req, res) => {
    const { id } = req.params;

    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();

        // 1. Get items to reverse stock
        const [items] = await connection.query('SELECT product_id, quantity FROM sale_items WHERE sale_id = ?', [id]);
        for (const item of items) {
            await connection.query(
                'UPDATE products SET stock_quantity = stock_quantity + ? WHERE id = ?',
                [item.quantity, item.product_id]
            );
        }

        // 2. Delete sale (cascades to sale_items)
        await connection.query('DELETE FROM sales WHERE id = ?', [id]);

        await connection.commit();
        res.json({ message: 'Sale deleted successfully' });
    } catch (error) {
        await connection.rollback();
        res.status(500).json({ error: error.message });
    } finally {
        connection.release();
    }
};

exports.getAllSales = async (req, res) => {
    try {
        const [rows] = await db.query('SELECT * FROM sales ORDER BY sale_date DESC');
        res.json(rows);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.getSaleDetails = async (req, res) => {
    const { id } = req.params;
    try {
        const [sale] = await db.query('SELECT * FROM sales WHERE id = ?', [id]);
        const [items] = await db.query(`
            SELECT si.*, p.name as product_name 
            FROM sale_items si
            JOIN products p ON si.product_id = p.id
            WHERE si.sale_id = ?
        `, [id]);
        res.json({ ...sale[0], items });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};
