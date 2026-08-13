-- =====================================================
-- SCHEMA DE BASE DE DONNÉES - RESTAURANT QR SERVICE
-- Supabase PostgreSQL
-- =====================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- =====================================================
-- 1. TABLE: users (Utilisateurs - Serveurs & Admins)
-- =====================================================
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    role VARCHAR(50) NOT NULL CHECK (role IN ('admin_reception', 'server')),
    phone_token VARCHAR(255), -- Pour notifications push
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Index pour recherche rapide par rôle
CREATE INDEX idx_users_role ON users(role);

-- =====================================================
-- 2. TABLE: tables (Tables du restaurant)
-- =====================================================
CREATE TABLE tables (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    table_number INTEGER NOT NULL UNIQUE,
    assigned_server_id UUID REFERENCES users(id) ON DELETE SET NULL,
    qr_code_url VARCHAR(500), -- URL du QR Code généré
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Index pour trouver rapidement les tables d'un serveur
CREATE INDEX idx_tables_server ON tables(assigned_server_id);
CREATE INDEX idx_tables_number ON tables(table_number);

-- =====================================================
-- 3. TABLE: requests (Requêtes clients)
-- =====================================================
CREATE TYPE request_type AS ENUM ('order', 'bill', 'issue');
CREATE TYPE request_status AS ENUM ('pending', 'accepted', 'resolved');

CREATE TABLE requests (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    table_id UUID NOT NULL REFERENCES tables(id) ON DELETE CASCADE,
    type request_type NOT NULL,
    status request_status NOT NULL DEFAULT 'pending',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    accepted_at TIMESTAMP WITH TIME ZONE, -- Quand le serveur a accepté
    accepted_by UUID REFERENCES users(id), -- Quel serveur a accepté
    resolved_at TIMESTAMP WITH TIME ZONE, -- Quand la demande est traitée
    escalated BOOLEAN DEFAULT false, -- Si escaladé à la réception
    escalation_time TIMESTAMP WITH TIME ZONE -- Quand l'escalade a eu lieu
);

-- Index critiques pour les performances temps réel
CREATE INDEX idx_requests_table ON requests(table_id);
CREATE INDEX idx_requests_status ON requests(status);
CREATE INDEX idx_requests_created ON requests(created_at DESC);
CREATE INDEX idx_requests_pending ON requests(status, created_at) WHERE status = 'pending';
CREATE INDEX idx_requests_escalated ON requests(escalated) WHERE escalated = true;

-- =====================================================
-- 4. TABLE: notification_logs (Historique des notifications)
-- =====================================================
CREATE TABLE notification_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    request_id UUID REFERENCES requests(id) ON DELETE CASCADE,
    user_id UUID REFERENCES users(id),
    notification_type VARCHAR(50) NOT NULL, -- 'sound', 'vibration', 'push'
    sent_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    acknowledged BOOLEAN DEFAULT false
);

CREATE INDEX idx_notification_logs_request ON notification_logs(request_id);

-- =====================================================
-- 5. FONCTION: Mise à jour automatique de updated_at
-- =====================================================
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Triggers pour chaque table
CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_tables_updated_at BEFORE UPDATE ON tables
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_requests_updated_at BEFORE UPDATE ON requests
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- =====================================================
-- 6. FONCTION: Vérification automatique des escalades
--    Appelée toutes les 5 secondes via cron ou client-side
-- =====================================================
CREATE OR REPLACE FUNCTION check_escalations()
RETURNS TABLE(
    request_id UUID,
    table_id UUID,
    table_number INTEGER,
    server_id UUID,
    elapsed_seconds INTEGER
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        r.id as request_id,
        r.table_id,
        t.table_number,
        t.assigned_server_id as server_id,
        EXTRACT(EPOCH FROM (NOW() - r.created_at))::INTEGER as elapsed_seconds
    FROM requests r
    JOIN tables t ON r.table_id = t.id
    WHERE r.status = 'pending'
      AND r.escalated = false
      AND EXTRACT(EPOCH FROM (NOW() - r.created_at)) > 10;
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- 7. DONNÉES DE DÉMONSTRATION
-- =====================================================

-- Créer un admin réception
INSERT INTO users (name, email, role) VALUES 
('Admin Réception', 'admin@restaurant.com', 'admin_reception');

-- Créer des serveurs
INSERT INTO users (name, email, role) VALUES 
('Serveur 1', 'server1@restaurant.com', 'server'),
('Serveur 2', 'server2@restaurant.com', 'server'),
('Serveur 3', 'server3@restaurant.com', 'server');

-- Créer des tables (20 tables par serveur environ)
INSERT INTO tables (table_number, assigned_server_id) 
SELECT 
    n,
    (SELECT id FROM users WHERE role = 'server' ORDER BY RANDOM() LIMIT 1)
FROM generate_series(1, 60) AS n;

-- =====================================================
-- 8. ROW LEVEL SECURITY (RLS) - Supabase
-- =====================================================

-- Activer RLS
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE tables ENABLE ROW LEVEL SECURITY;
ALTER TABLE requests ENABLE ROW LEVEL SECURITY;

-- Policy: Users peuvent voir leur propre profil
CREATE POLICY "Users can view own profile" ON users
    FOR SELECT USING (auth.uid()::text = id::text OR role = 'admin_reception');

-- Policy: Serveurs voient leurs tables assignées
CREATE POLICY "Servers view assigned tables" ON tables
    FOR SELECT USING (
        assigned_server_id = auth.uid()::uuid 
        OR EXISTS (SELECT 1 FROM users WHERE users.id = auth.uid() AND users.role = 'admin_reception')
    );

-- Policy: Tout le monde peut créer des requêtes (clients via QR)
CREATE POLICY "Anyone can create requests" ON requests
    FOR INSERT WITH CHECK (true);

-- Policy: Serveurs voient les requêtes de leurs tables
CREATE POLICY "Servers view requests for their tables" ON requests
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM tables 
            WHERE tables.id = requests.table_id 
            AND (tables.assigned_server_id = auth.uid()::uuid 
                 OR EXISTS (SELECT 1 FROM users WHERE users.id = auth.uid() AND users.role = 'admin_reception'))
        )
    );

-- =====================================================
-- FIN DU SCHÉMA
-- =====================================================
