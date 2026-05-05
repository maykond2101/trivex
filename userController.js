const pool = require('../config/database');
const bcrypt = require('bcryptjs');

const list = async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT id, name, email, role, active, created_at FROM users WHERE company_id = $1 ORDER BY created_at ASC',
      [req.user.company_id]
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: 'Erro ao listar usuários' });
  }
};

const create = async (req, res) => {
  try {
    const { name, email, password, role } = req.body;
    if (!name || !email || !password) return res.status(400).json({ error: 'Nome, email e senha obrigatórios' });
    if (password.length < 6) return res.status(400).json({ error: 'Senha deve ter no mínimo 6 caracteres' });

    const hash = await bcrypt.hash(password, 10);
    const result = await pool.query(
      `INSERT INTO users (company_id, name, email, password_hash, role)
       VALUES ($1, $2, $3, $4, $5) RETURNING id, name, email, role, active, created_at`,
      [req.user.company_id, name, email.toLowerCase().trim(), hash, role || 'employee']
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ error: 'E-mail já cadastrado' });
    res.status(500).json({ error: 'Erro ao criar usuário' });
  }
};

const toggle = async (req, res) => {
  try {
    const { active } = req.body;
    if (req.params.id === req.user.id) return res.status(400).json({ error: 'Não é possível desativar a si mesmo' });
    await pool.query(
      'UPDATE users SET active = $1, updated_at = NOW() WHERE id = $2 AND company_id = $3',
      [active, req.params.id, req.user.company_id]
    );
    res.json({ message: 'Usuário atualizado' });
  } catch (err) {
    res.status(500).json({ error: 'Erro ao atualizar usuário' });
  }
};

module.exports = { list, create, toggle };
