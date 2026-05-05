const pool = require('./database');
const bcrypt = require('bcryptjs');

async function seed() {
  try {
    console.log('🌱 Seedando banco...');

    // Empresa demo
    const companyRes = await pool.query(`
      INSERT INTO companies (name, email, phone, plan, plan_expires_at)
      VALUES ('Locadora Demo', 'demo@fleetos.com', '(11) 99999-9999', 'pro', NOW() + INTERVAL '30 days')
      ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name
      RETURNING id
    `);
    const companyId = companyRes.rows[0].id;

    // Admin
    const hash = await bcrypt.hash('admin123', 10);
    await pool.query(`
      INSERT INTO users (company_id, name, email, password_hash, role)
      VALUES ($1, 'Administrador', 'admin@locadora.com', $2, 'admin')
      ON CONFLICT (email, company_id) DO NOTHING
    `, [companyId, hash]);

    // Veículos
    await pool.query(`
      INSERT INTO vehicles (company_id, name, model, plate, type, status, daily_rate, weekly_rate, monthly_rate)
      VALUES
        ($1, 'Honda CB 600', 'CB 600F Hornet', 'ABC-1234', 'moto', 'alugado', 80, 480, 1600),
        ($1, 'Yamaha MT-07', 'MT-07 ABS', 'DEF-5678', 'moto', 'disponivel', 95, 560, 1900),
        ($1, 'Toyota Corolla', 'Corolla XEi 2.0', 'GHI-9012', 'carro', 'manutencao', 150, 900, 2800),
        ($1, 'Honda Civic', 'Civic EXL 1.5T', 'JKL-3456', 'carro', 'alugado', 140, 840, 2600),
        ($1, 'Honda CG 160', 'CG 160 Fan', 'MNO-7890', 'moto', 'disponivel', 45, 270, 900)
      ON CONFLICT (plate, company_id) DO NOTHING
    `, [companyId]);

    console.log('✅ Seed concluído!');
    console.log('👤 Login: admin@locadora.com / admin123');
    process.exit(0);
  } catch (err) {
    console.error('❌ Erro no seed:', err.message);
    process.exit(1);
  }
}

seed();
