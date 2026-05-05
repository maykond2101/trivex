const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: parseInt(process.env.SMTP_PORT),
  secure: false,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

const templates = {
  dueSoon: (client, vehicle, daysLeft, dueDate) => ({
    subject: `⚠️ Vencimento em ${daysLeft} dia(s) — ${vehicle}`,
    html: `
      <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; background: #f8f9fa; padding: 20px; border-radius: 12px;">
        <div style="background: #6366f1; padding: 24px; border-radius: 8px; text-align: center; margin-bottom: 20px;">
          <h1 style="color: white; margin: 0; font-size: 22px;">FleetOS</h1>
          <p style="color: rgba(255,255,255,0.8); margin: 4px 0 0;">Lembrete de Vencimento</p>
        </div>
        <h2 style="color: #1a1a2e;">Olá, ${client.name}!</h2>
        <p style="color: #555;">Seu aluguel do veículo <strong>${vehicle}</strong> vence em <strong>${daysLeft} dia(s)</strong> — <strong>${dueDate}</strong>.</p>
        <div style="background: #fff3cd; border: 1px solid #ffc107; padding: 16px; border-radius: 8px; margin: 20px 0;">
          <p style="margin: 0; color: #856404;">⏰ Entre em contato para renovar ou devolver o veículo.</p>
        </div>
        <p style="color: #888; font-size: 12px; text-align: center;">FleetOS — Sistema de Gestão de Frotas</p>
      </div>
    `,
  }),

  overdue: (client, vehicle, dueDate, amount) => ({
    subject: `🔴 Pagamento em Atraso — ${vehicle}`,
    html: `
      <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; background: #f8f9fa; padding: 20px; border-radius: 12px;">
        <div style="background: #ef4444; padding: 24px; border-radius: 8px; text-align: center; margin-bottom: 20px;">
          <h1 style="color: white; margin: 0; font-size: 22px;">FleetOS</h1>
          <p style="color: rgba(255,255,255,0.8); margin: 4px 0 0;">Aviso de Atraso</p>
        </div>
        <h2 style="color: #1a1a2e;">Olá, ${client.name}!</h2>
        <p style="color: #555;">Seu aluguel do veículo <strong>${vehicle}</strong> venceu em <strong>${dueDate}</strong> e o pagamento de <strong>R$ ${amount}</strong> está em aberto.</p>
        <div style="background: #fee2e2; border: 1px solid #ef4444; padding: 16px; border-radius: 8px; margin: 20px 0;">
          <p style="margin: 0; color: #991b1b;">❗ Por favor, regularize sua situação imediatamente para evitar cobranças adicionais.</p>
        </div>
        <p style="color: #888; font-size: 12px; text-align: center;">FleetOS — Sistema de Gestão de Frotas</p>
      </div>
    `,
  }),
};

const sendEmail = async (to, subject, html) => {
  if (!process.env.SMTP_USER) return { success: false, error: 'SMTP não configurado' };
  try {
    await transporter.sendMail({
      from: `"FleetOS" <${process.env.SMTP_USER}>`,
      to, subject, html,
    });
    return { success: true };
  } catch (err) {
    console.error('❌ Email error:', err.message);
    return { success: false, error: err.message };
  }
};

module.exports = { sendEmail, templates };
