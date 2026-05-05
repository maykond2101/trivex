const pool = require('../config/database');

const list = async (req, res) => {
  try {
    const { status, page = 1, limit = 20, search } = req.query;
    const offset = (page - 1) * limit;
    const params = [req.user.company_id];
    let where = 'WHERE r.company_id = $1';
    let idx = 2;

    if (status) { where += ` AND r.status = $${idx++}`; params.push(status); }
    if (search) { where += ` AND (c.name ILIKE $${idx} OR v.plate ILIKE $${idx})`; params.push(`%${search}%`); idx++; }

    const countRes = await pool.query(`SELECT COUNT(*) FROM rentals r JOIN clients c ON r.client_id = c.id JOIN vehicles v ON r.vehicle_id = v.id ${where}`, params);

    const result = await pool.query(`
      SELECT r.*, c.name as client_name, c.email as client_email, c.phone as client_phone, c.cpf as client_cpf,
             v.name as vehicle_name, v.plate, v.type as vehicle_type, v.photo_url as vehicle_photo
      FROM rentals r
      JOIN clients c ON r.client_id = c.id
      JOIN vehicles v ON r.vehicle_id = v.id
      ${where} ORDER BY r.created_at DESC LIMIT $${idx} OFFSET $${idx+1}
    `, [...params, limit, offset]);

    res.json({ data: result.rows, total: parseInt(countRes.rows[0].count), page: +page, pages: Math.ceil(countRes.rows[0].count / limit) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erro ao listar aluguéis' });
  }
};

const create = async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { client_id, vehicle_id, start_date, due_date, agreed_value, period_type, notes } = req.body;

    // Verifica disponibilidade
    const vRes = await client.query('SELECT status FROM vehicles WHERE id = $1 AND company_id = $2', [vehicle_id, req.user.company_id]);
    if (!vRes.rows[0]) return res.status(404).json({ error: 'Veículo não encontrado' });
    if (vRes.rows[0].status !== 'disponivel') return res.status(409).json({ error: 'Veículo não disponível' });

    const rental = await client.query(`
      INSERT INTO rentals (company_id, client_id, vehicle_id, start_date, due_date, agreed_value, period_type, notes)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *
    `, [req.user.company_id, client_id, vehicle_id, start_date, due_date, agreed_value, period_type || 'mensal', notes]);

    await client.query(`UPDATE vehicles SET status = 'alugado', updated_at = NOW() WHERE id = $1`, [vehicle_id]);
    await client.query('COMMIT');

    res.status(201).json(rental.rows[0]);
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ error: 'Erro ao criar aluguel' });
  } finally {
    client.release();
  }
};

const getOne = async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT r.*, c.name as client_name, c.email as client_email, c.phone as client_phone, c.cpf,
             v.name as vehicle_name, v.plate, v.type as vehicle_type
      FROM rentals r JOIN clients c ON r.client_id = c.id JOIN vehicles v ON r.vehicle_id = v.id
      WHERE r.id = $1 AND r.company_id = $2
    `, [req.params.id, req.user.company_id]);
    if (!result.rows[0]) return res.status(404).json({ error: 'Aluguel não encontrado' });
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Erro interno' });
  }
};

const finish = async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { paid_amount } = req.body;

    const rentalRes = await client.query('SELECT * FROM rentals WHERE id = $1 AND company_id = $2', [req.params.id, req.user.company_id]);
    const rental = rentalRes.rows[0];
    if (!rental) return res.status(404).json({ error: 'Aluguel não encontrado' });

    await client.query(`UPDATE rentals SET status = 'finalizado', end_date = NOW(), paid_amount = $1, updated_at = NOW() WHERE id = $2`, [paid_amount || rental.agreed_value, rental.id]);
    await client.query(`UPDATE vehicles SET status = 'disponivel', updated_at = NOW() WHERE id = $1`, [rental.vehicle_id]);

    await client.query('COMMIT');
    res.json({ message: 'Aluguel finalizado' });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: 'Erro ao finalizar aluguel' });
  } finally {
    client.release();
  }
};

const updateStatus = async (req, res) => {
  try {
    const { status } = req.body;
    const result = await pool.query(`UPDATE rentals SET status = $1, updated_at = NOW() WHERE id = $2 AND company_id = $3 RETURNING *`, [status, req.params.id, req.user.company_id]);
    if (!result.rows[0]) return res.status(404).json({ error: 'Não encontrado' });
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Erro interno' });
  }
};

module.exports = { list, create, getOne, finish, updateStatus };
