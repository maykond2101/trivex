const pool = require('../config/database');

const list = async (req, res) => {
  try {
    const { vehicle_id, page = 1, limit = 20 } = req.query;
    const offset = (page - 1) * limit;
    const params = [req.user.company_id];
    let where = 'WHERE m.company_id = $1';
    if (vehicle_id) { where += ' AND m.vehicle_id = $2'; params.push(vehicle_id); }

    const countRes = await pool.query(`SELECT COUNT(*) FROM maintenance_logs m ${where}`, params);
    const result = await pool.query(`
      SELECT m.*, v.name as vehicle_name, v.plate
      FROM maintenance_logs m JOIN vehicles v ON m.vehicle_id = v.id
      ${where} ORDER BY m.service_date DESC
      LIMIT $${params.length + 1} OFFSET $${params.length + 2}
    `, [...params, limit, offset]);

    res.json({ data: result.rows, total: parseInt(countRes.rows[0].count), page: +page, pages: Math.ceil(countRes.rows[0].count / limit) });
  } catch (err) {
    res.status(500).json({ error: 'Erro ao listar manutenções' });
  }
};

const create = async (req, res) => {
  try {
    const { vehicle_id, service_type, parts_used, cost, service_date, provider, notes } = req.body;
    const result = await pool.query(`
      INSERT INTO maintenance_logs (company_id, vehicle_id, service_type, parts_used, cost, service_date, provider, notes)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *
    `, [req.user.company_id, vehicle_id, service_type, parts_used, cost || 0, service_date, provider, notes]);

    // Se veículo estava disponível, coloca em manutenção
    if (req.body.set_maintenance) {
      await pool.query(`UPDATE vehicles SET status = 'manutencao', updated_at = NOW() WHERE id = $1 AND company_id = $2`, [vehicle_id, req.user.company_id]);
    }

    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erro ao registrar manutenção' });
  }
};

const remove = async (req, res) => {
  try {
    await pool.query('DELETE FROM maintenance_logs WHERE id = $1 AND company_id = $2', [req.params.id, req.user.company_id]);
    res.json({ message: 'Removido' });
  } catch (err) {
    res.status(500).json({ error: 'Erro interno' });
  }
};

module.exports = { list, create, remove };
