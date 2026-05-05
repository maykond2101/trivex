const cron = require('node-cron');
const pool = require('../config/database');
const { sendEmail, templates } = require('../utils/email');

// Roda todo dia às 08:00
const startAlertCron = () => {
  cron.schedule('0 8 * * *', async () => {
    console.log('⏰ Cron alertas rodando...');
    await checkDueSoon();
    await checkOverdue();
    await autoMarkOverdue();
  }, { timezone: 'America/Sao_Paulo' });

  console.log('✅ Cron de alertas iniciado (08:00 diário)');
};

async function checkDueSoon() {
  try {
    const days = [5, 3, 1];
    for (const d of days) {
      const result = await pool.query(`
        SELECT r.id, r.due_date, r.agreed_value, c.name as client_name, c.email,
               v.name as vehicle_name
        FROM rentals r
        JOIN clients c ON r.client_id = c.id
        JOIN vehicles v ON r.vehicle_id = v.id
        WHERE r.status = 'ativo'
          AND r.due_date::date = NOW()::date + INTERVAL '${d} days'
          AND NOT EXISTS (
            SELECT 1 FROM alert_logs al
            WHERE al.rental_id = r.id AND al.type = $1 AND al.sent_at::date = NOW()::date
          )
      `, [`due_${d}d`]);

      for (const row of result.rows) {
        if (!row.email) continue;
        const tpl = templates.dueSoon({ name: row.client_name }, row.vehicle_name, d, row.due_date);
        const { success, error } = await sendEmail(row.email, tpl.subject, tpl.html);
        await pool.query(`
          INSERT INTO alert_logs (company_id, rental_id, type, sent_to, success, error_msg)
          SELECT r.company_id, $1, $2, $3, $4, $5 FROM rentals r WHERE r.id = $1
        `, [row.id, `due_${d}d`, row.email, success, error || null]);
      }
    }
  } catch (err) {
    console.error('❌ Erro checkDueSoon:', err.message);
  }
}

async function checkOverdue() {
  try {
    const result = await pool.query(`
      SELECT r.id, r.due_date, r.agreed_value, c.name as client_name, c.email,
             v.name as vehicle_name, r.company_id
      FROM rentals r
      JOIN clients c ON r.client_id = c.id
      JOIN vehicles v ON r.vehicle_id = v.id
      WHERE r.status = 'atrasado'
        AND NOT EXISTS (
          SELECT 1 FROM alert_logs al
          WHERE al.rental_id = r.id AND al.type = 'overdue' AND al.sent_at::date = NOW()::date
        )
    `);

    for (const row of result.rows) {
      if (!row.email) continue;
      const dueStr = new Date(row.due_date).toLocaleDateString('pt-BR');
      const tpl = templates.overdue({ name: row.client_name }, row.vehicle_name, dueStr, row.agreed_value);
      const { success, error } = await sendEmail(row.email, tpl.subject, tpl.html);
      await pool.query(`
        INSERT INTO alert_logs (company_id, rental_id, type, sent_to, success, error_msg)
        VALUES ($1, $2, $3, $4, $5, $6)
      `, [row.company_id, row.id, 'overdue', row.email, success, error || null]);
    }
  } catch (err) {
    console.error('❌ Erro checkOverdue:', err.message);
  }
}

async function autoMarkOverdue() {
  try {
    const result = await pool.query(`
      UPDATE rentals SET status = 'atrasado', updated_at = NOW()
      WHERE status = 'ativo' AND due_date < NOW()::date
      RETURNING client_id
    `);

    if (result.rows.length > 0) {
      const clientIds = result.rows.map(r => r.client_id);
      await pool.query(`UPDATE clients SET status = 'inadimplente' WHERE id = ANY($1)`, [clientIds]);
      console.log(`📌 ${result.rows.length} aluguel(is) marcado(s) como atrasado`);
    }
  } catch (err) {
    console.error('❌ Erro autoMarkOverdue:', err.message);
  }
}

module.exports = { startAlertCron };
