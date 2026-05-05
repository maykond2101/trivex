const pool = require('../config/database');
const { validateCPF, formatCPF } = require('../utils/cpf');

const list = async (req, res) => {
  try {
    const { status, search, page = 1, limit = 20 } = req.query;
    const offset = (page - 1) * limit;
    const params = [req.user.company_id];
    let where = 'WHERE company_id = $1 AND active = true';
    let idx = 2;

    if (status) { where += ` AND status = $${idx++}`; params.push(status); }
    if (search) { where += ` AND (name ILIKE $${idx} OR cpf ILIKE $${idx} OR email ILIKE $${idx} OR phone ILIKE $${idx})`; params.push(`%${search}%`); idx++; }

    const countRes = await pool.query(`SELECT COUNT(*) FROM clients ${where}`, params);
    const result = await pool.query(`SELECT * FROM clients ${where} ORDER BY created_at DESC LIMIT $${idx} OFFSET $${idx+1}`, [...params, limit, offset]);

    res.json({ data: result.rows, total: parseInt(countRes.rows[0].count), page: +page, pages: Math.ceil(countRes.rows[0].count / limit) });
  } catch (err) {
    res.status(500).json({ error: 'Erro ao listar clientes' });
  }
};

const create = async (req, res) => {
  try {
    const { name, email, cpf, phone, address, neighborhood, city, state, zip_code, notes } = req.body;
    const cleanCPF = cpf?.replace(/\D/g, '');

    if (!validateCPF(cleanCPF)) return res.status(400).json({ error: 'CPF inválido' });

    const photo_url = req.files?.photo?.[0] ? `/uploads/clients/${req.files.photo[0].filename}` : null;
    const cnh_url = req.files?.cnh?.[0] ? `/uploads/documents/${req.files.cnh[0].filename}` : null;
    const residence_proof_url = req.files?.residence_proof?.[0] ? `/uploads/documents/${req.files.residence_proof[0].filename}` : null;
    const income_proof_url = req.files?.income_proof?.[0] ? `/uploads/documents/${req.files.income_proof[0].filename}` : null;

    const result = await pool.query(`
      INSERT INTO clients (company_id, name, email, cpf, phone, address, neighborhood, city, state, zip_code, notes, photo_url, cnh_url, residence_proof_url, income_proof_url)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15) RETURNING *
    `, [req.user.company_id, name, email, formatCPF(cleanCPF), phone, address, neighborhood, city, state, zip_code, notes, photo_url, cnh_url, residence_proof_url, income_proof_url]);

    res.status(201).json(result.rows[0]);
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ error: 'CPF já cadastrado' });
    console.error(err);
    res.status(500).json({ error: 'Erro ao criar cliente' });
  }
};

const getOne = async (req, res) => {
  try {
    const clientRes = await pool.query('SELECT * FROM clients WHERE id = $1 AND company_id = $2', [req.params.id, req.user.company_id]);
    if (!clientRes.rows[0]) return res.status(404).json({ error: 'Cliente não encontrado' });

    const rentalsRes = await pool.query(
      `SELECT r.*, v.name as vehicle_name, v.plate FROM rentals r JOIN vehicles v ON r.vehicle_id = v.id WHERE r.client_id = $1 ORDER BY r.created_at DESC`,
      [req.params.id]
    );

    res.json({ ...clientRes.rows[0], rentals: rentalsRes.rows });
  } catch (err) {
    res.status(500).json({ error: 'Erro interno' });
  }
};

const update = async (req, res) => {
  try {
    const { name, email, phone, address, neighborhood, city, state, zip_code, status, notes } = req.body;
    const result = await pool.query(`
      UPDATE clients SET name=$3, email=$4, phone=$5, address=$6, neighborhood=$7, city=$8, state=$9, zip_code=$10, status=$11, notes=$12, updated_at=NOW()
      WHERE id = $1 AND company_id = $2 RETURNING *
    `, [req.params.id, req.user.company_id, name, email, phone, address, neighborhood, city, state, zip_code, status, notes]);
    if (!result.rows[0]) return res.status(404).json({ error: 'Cliente não encontrado' });
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Erro ao atualizar cliente' });
  }
};

const remove = async (req, res) => {
  try {
    await pool.query('UPDATE clients SET active = false, updated_at = NOW() WHERE id = $1 AND company_id = $2', [req.params.id, req.user.company_id]);
    res.json({ message: 'Cliente removido' });
  } catch (err) {
    res.status(500).json({ error: 'Erro ao remover cliente' });
  }
};

module.exports = { list, create, getOne, update, remove };
