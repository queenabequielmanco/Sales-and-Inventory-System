const db = require('../config/db');

exports.getAllSuppliers = async (req, res) => {
    try {
        const [rows] = await db.query('SELECT * FROM suppliers');
        res.json(rows);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.createSupplier = async (req, res) => {
    const { name, contact_person, phone, email } = req.body;
    try {
        const [result] = await db.query('INSERT INTO suppliers (name, contact_person, phone, email) VALUES (?, ?, ?, ?)', [name, contact_person, phone, email]);
        res.status(201).json({ id: result.insertId, name, contact_person, phone, email });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.updateSupplier = async (req, res) => {
    const { id } = req.params;
    const { name, contact_person, phone, email } = req.body;
    try {
        await db.query('UPDATE suppliers SET name = ?, contact_person = ?, phone = ?, email = ? WHERE id = ?', [name, contact_person, phone, email, id]);
        res.json({ id, name, contact_person, phone, email });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.deleteSupplier = async (req, res) => {
    const { id } = req.params;
    try {
        await db.query('DELETE FROM suppliers WHERE id = ?', [id]);
        res.status(204).end();
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};
