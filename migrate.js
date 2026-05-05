const pool = require('./database');

const schema = `
-- Empresas (multi-tenant)
CREATE TABLE IF NOT EXISTS companies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(255) NOT NULL,
  email VARCHAR(255) UNIQUE NOT NULL,
  phone VARCHAR(20),
  document VARCHAR(20) UNIQUE,
  plan VARCHAR(50) DEFAULT 'basic',
  plan_expires_at TIMESTAMP,
  active BOOLEAN DEFAULT true,
  logo_url TEXT,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Usuários
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL,
  email VARCHAR(255) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role VARCHAR(50) DEFAULT 'admin' CHECK (role IN ('superadmin', 'admin', 'employee')),
  active BOOLEAN DEFAULT true,
  avatar_url TEXT,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(email, company_id)
);

-- Veículos
CREATE TABLE IF NOT EXISTS vehicles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL,
  model VARCHAR(255) NOT NULL,
  plate VARCHAR(20) NOT NULL,
  type VARCHAR(20) DEFAULT 'moto' CHECK (type IN ('moto', 'carro')),
  status VARCHAR(30) DEFAULT 'disponivel' CHECK (status IN ('disponivel', 'alugado', 'manutencao')),
  daily_rate DECIMAL(10,2) NOT NULL DEFAULT 0,
  weekly_rate DECIMAL(10,2) DEFAULT 0,
  monthly_rate DECIMAL(10,2) DEFAULT 0,
  photo_url TEXT,
  year INTEGER,
  color VARCHAR(50),
  notes TEXT,
  active BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(plate, company_id)
);

-- Clientes
CREATE TABLE IF NOT EXISTS clients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL,
  email VARCHAR(255),
  cpf VARCHAR(14) NOT NULL,
  phone VARCHAR(20),
  address TEXT,
  neighborhood VARCHAR(100),
  city VARCHAR(100),
  state VARCHAR(2),
  zip_code VARCHAR(10),
  status VARCHAR(30) DEFAULT 'ativo' CHECK (status IN ('ativo', 'inadimplente', 'inativo')),
  photo_url TEXT,
  cnh_url TEXT,
  residence_proof_url TEXT,
  income_proof_url TEXT,
  notes TEXT,
  active BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(cpf, company_id)
);

-- Aluguéis
CREATE TABLE IF NOT EXISTS rentals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
  client_id UUID REFERENCES clients(id) ON DELETE RESTRICT,
  vehicle_id UUID REFERENCES vehicles(id) ON DELETE RESTRICT,
  start_date DATE NOT NULL,
  due_date DATE NOT NULL,
  end_date DATE,
  agreed_value DECIMAL(10,2) NOT NULL,
  paid_amount DECIMAL(10,2) DEFAULT 0,
  period_type VARCHAR(20) DEFAULT 'mensal' CHECK (period_type IN ('diario', 'semanal', 'mensal')),
  status VARCHAR(30) DEFAULT 'ativo' CHECK (status IN ('ativo', 'atrasado', 'finalizado', 'cancelado')),
  notes TEXT,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Manutenções
CREATE TABLE IF NOT EXISTS maintenance_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
  vehicle_id UUID REFERENCES vehicles(id) ON DELETE CASCADE,
  service_type VARCHAR(255) NOT NULL,
  parts_used TEXT,
  cost DECIMAL(10,2) NOT NULL DEFAULT 0,
  service_date DATE NOT NULL,
  provider VARCHAR(255),
  notes TEXT,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Log de alertas enviados
CREATE TABLE IF NOT EXISTS alert_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
  rental_id UUID REFERENCES rentals(id) ON DELETE CASCADE,
  type VARCHAR(50) NOT NULL,
  sent_to VARCHAR(255),
  sent_at TIMESTAMP DEFAULT NOW(),
  success BOOLEAN DEFAULT true,
  error_msg TEXT
);

-- Planos de assinatura
CREATE TABLE IF NOT EXISTS subscription_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(100) NOT NULL,
  price DECIMAL(10,2) NOT NULL,
  max_vehicles INTEGER DEFAULT 10,
  max_users INTEGER DEFAULT 3,
  features JSONB DEFAULT '{}',
  active BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT NOW()
);

-- Índices
CREATE INDEX IF NOT EXISTS idx_rentals_company ON rentals(company_id);
CREATE INDEX IF NOT EXISTS idx_rentals_status ON rentals(status);
CREATE INDEX IF NOT EXISTS idx_rentals_due_date ON rentals(due_date);
CREATE INDEX IF NOT EXISTS idx_vehicles_company ON vehicles(company_id);
CREATE INDEX IF NOT EXISTS idx_clients_company ON clients(company_id);
CREATE INDEX IF NOT EXISTS idx_maintenance_vehicle ON maintenance_logs(vehicle_id);
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);

-- Planos padrão
INSERT INTO subscription_plans (name, price, max_vehicles, max_users, features)
VALUES
  ('Basic', 97.00, 10, 2, '{"alerts": true, "reports": false, "api": false}'),
  ('Pro', 197.00, 50, 10, '{"alerts": true, "reports": true, "api": false}'),
  ('Enterprise', 397.00, 999, 999, '{"alerts": true, "reports": true, "api": true}')
ON CONFLICT DO NOTHING;
`;

async function migrate() {
  try {
    console.log('🔄 Rodando migrations...');
    await pool.query(schema);
    console.log('✅ Schema criado com sucesso!');
    process.exit(0);
  } catch (err) {
    console.error('❌ Erro na migration:', err.message);
    process.exit(1);
  }
}

migrate();
