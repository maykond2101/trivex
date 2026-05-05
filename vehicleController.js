const pool = require('../config/database');

const list = async (req, res) => {
  try {
    const { status, type, search, page = 1, limit = 20 } = req.query;
    const offset = (page - 1) * limit;
    const params = [req.user.company_id];
    let where = 'WHERE v.company_id = $1 AND v.active = true';
    let idx = 2;

    if (status) { where += ` AND v.status = $${idx++}`; params.push(status); }
    if (type) { where += ` AND v.type = $${idx++}`; params.push(type); }
    if (search) { where += ` AND (v.name ILIKE $${idx} OR v.plate ILIKE $${idx} OR v.model ILIKE $${idx})`; params.push(`%${search}%`); idx++; }

    const countRes = await pool.query(`SELECT COUNT(*) FROM vehicles v ${where}`, params);
    const total = parseInt(countRes.rows[0].count);

    const result = await pool.query(`
      SELECT v.*,
        COALESCE(SUM(r.agreed_value) FILTER (WHERE r.status != 'cancelado'), 0) as total_revenue,
        COALESCE((SELECT SUM(cost) FROM maintenance_logs WHERE vehicle_id = v.id), 0) as total_maintenance
      FROM vehicles v
      LEFT JOIN rentals r ON r.vehicle_id = v.id
      ${where}
      GROUP BY v.id
      ORDER BY v.created_at DESC
      LIMIT $${idx} OFFSET $${idx+1}
    `, [...params, limit, offset]);

    res.json({ data: result.rows, total, page: +page, pages: Math.ceil(total / limit) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erro ao listar veículos' });
  }
};

const create = async (req, res) => {
  try {
    const { name, model, plate, type, status, daily_rate, weekly_rate, monthly_rate, year, color, notes } = req.body;
    const photo_url = req.file ? `/uploads/vehicles/${req.file.filename}` : null;

    const result = await pool.query(`
      INSERT INTO vehicles (company_id, name, model, plate, type, status, daily_rate, weekly_rate, monthly_rate, photo_url, year, color, notes)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING *
    `, [req.user.company_id, name, model, plate.toUpperCase(), type || 'moto', status || 'disponivel', daily_rate || 0, weekly_rate || 0, monthly_rate || 0, photo_url, year, color, notes]);

    res.status(201).json(result.rows[0]);
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ error: 'Placa já cadastrada' });
    console.error(err);
    res.status(500).json({ error: 'Erro ao criar veículo' });
  }
};

const getOne = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT v.*,
        COALESCE(SUM(r.agreed_value) FILTER (WHERE r.status != 'cancelado'), 0) as total_revenue,
        COALESCE((SELECT SUM(cost) FROM maintenance_logs WHERE vehicle_id = v.id), 0) as total_maintenance
       FROM vehicles v LEFT JOIN rentals r ON r.vehicle_id = v.id
       WHERE v.id = $1 AND v.company_id = $2 GROUP BY v.id`,
      [req.params.id, req.user.company_id]
    );
    if (!result.rows[0]) return res.status(404).json({ error: 'Veículo não encontrado' });
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Erro interno' });
  }
};

const update = async (req, res) => {
  try {
    const { name, model, plate, type, status, daily_rate, weekly_rate, monthly_rate, year, color, notes } = req.body;
    const photo_url = req.file ? `/uploads/vehicles/${req.file.filename}` : undefined;

    const fields = { name, model, plate, type, status, daily_rate, weekly_rate, monthly_rate, year, color, notes, updated_at: 'NOW()' };
    if (photo_url) fields.photo_url = photo_url;

    const keys = Object.keys(fields).filter(k => fields[k] !== undefined && fields[k] !== 'NOW()');
    const sets = keys.map((k, i) => `${k} = $${i + 3}`).join(', ');
    const values = keys.map(k => fields[k]);

    const result = await pool.query(
      `UPDATE vehicles SET ${sets}, updated_at = NOW() WHERE id = $1 AND company_id = $2 RETURNING *`,
      [req.params.id, req.user.company_id, ...values]
    );
    if (!result.rows[0]) return res.status(404).json({ error: 'Veículo não encontrado' });
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erro ao atualizar veículo' });
  }
};

const remove = async (req, res) => {
  try {
    await pool.query('UPDATE vehicles SET active = false, updated_at = NOW() WHERE id = $1 AND company_id = $2', [req.params.id, req.user.company_id]);
    res.json({ message: 'Veículo removido' });
  } catch (err) {
    res.status(500).json({ error: 'Erro ao remover veículo' });
  }
};

module.exports = { list, create, getOne, update, remove };
