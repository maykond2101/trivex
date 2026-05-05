const pool = require('../config/database');

const summary = async (req, res) => {
  try {
    const cid = req.user.company_id;

    const [vehicles, clients, rentals, revenue, maintenance] = await Promise.all([
      pool.query(`SELECT status, COUNT(*) as count FROM vehicles WHERE company_id = $1 AND active = true GROUP BY status`, [cid]),
      pool.query(`SELECT status, COUNT(*) as count FROM clients WHERE company_id = $1 AND active = true GROUP BY status`, [cid]),
      pool.query(`SELECT status, COUNT(*) as count FROM rentals WHERE company_id = $1 GROUP BY status`, [cid]),
      pool.query(`SELECT COALESCE(SUM(agreed_value),0) as total FROM rentals WHERE company_id = $1 AND status != 'cancelado'`, [cid]),
      pool.query(`SELECT COALESCE(SUM(cost),0) as total FROM maintenance_logs WHERE company_id = $1`, [cid]),
    ]);

    const vMap = Object.fromEntries(vehicles.rows.map(r => [r.status, +r.count]));
    const cMap = Object.fromEntries(clients.rows.map(r => [r.status, +r.count]));
    const rMap = Object.fromEntries(rentals.rows.map(r => [r.status, +r.count]));

    const totalRevenue = parseFloat(revenue.rows[0].total);
    const totalMaintenance = parseFloat(maintenance.rows[0].total);

    res.json({
      vehicles: {
        total: Object.values(vMap).reduce((a, b) => a + b, 0),
        disponivel: vMap['disponivel'] || 0,
        alugado: vMap['alugado'] || 0,
        manutencao: vMap['manutencao'] || 0,
      },
      clients: {
        total: Object.values(cMap).reduce((a, b) => a + b, 0),
        ativo: cMap['ativo'] || 0,
        inadimplente: cMap['inadimplente'] || 0,
      },
      rentals: {
        ativo: rMap['ativo'] || 0,
        atrasado: rMap['atrasado'] || 0,
        finalizado: rMap['finalizado'] || 0,
      },
      finance: {
        total_revenue: totalRevenue,
        total_maintenance: totalMaintenance,
        net_profit: totalRevenue - totalMaintenance,
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erro no dashboard' });
  }
};

const alerts = async (req, res) => {
  try {
    const cid = req.user.company_id;
    const today = new Date().toISOString().split('T')[0];

    const overdue = await pool.query(`
      SELECT r.*, c.name as client_name, c.email, c.phone, v.name as vehicle_name, v.plate
      FROM rentals r JOIN clients c ON r.client_id = c.id JOIN vehicles v ON r.vehicle_id = v.id
      WHERE r.company_id = $1 AND r.status = 'atrasado'
      ORDER BY r.due_date ASC
    `, [cid]);

    const nearDue = await pool.query(`
      SELECT r.*, c.name as client_name, c.email, c.phone, v.name as vehicle_name, v.plate,
             (r.due_date::date - NOW()::date) as days_left
      FROM rentals r JOIN clients c ON r.client_id = c.id JOIN vehicles v ON r.vehicle_id = v.id
      WHERE r.company_id = $1 AND r.status = 'ativo' AND r.due_date::date <= NOW()::date + INTERVAL '5 days'
      ORDER BY r.due_date ASC
    `, [cid]);

    res.json({ overdue: overdue.rows, near_due: nearDue.rows });
  } catch (err) {
    res.status(500).json({ error: 'Erro ao buscar alertas' });
  }
};

const revenuePerVehicle = async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT v.id, v.name, v.plate, v.type,
        COALESCE(SUM(r.agreed_value) FILTER (WHERE r.status != 'cancelado'), 0) as total_revenue,
        COALESCE((SELECT SUM(cost) FROM maintenance_logs m WHERE m.vehicle_id = v.id), 0) as total_maintenance
      FROM vehicles v LEFT JOIN rentals r ON r.vehicle_id = v.id
      WHERE v.company_id = $1 AND v.active = true
      GROUP BY v.id ORDER BY total_revenue DESC
    `, [req.user.company_id]);

    res.json(result.rows.map(v => ({
      ...v,
      net_profit: parseFloat(v.total_revenue) - parseFloat(v.total_maintenance),
      margin: v.total_revenue > 0 ? Math.round((v.total_revenue - v.total_maintenance) / v.total_revenue * 100) : 0,
    })));
  } catch (err) {
    res.status(500).json({ error: 'Erro interno' });
  }
};

module.exports = { summary, alerts, revenuePerVehicle };
