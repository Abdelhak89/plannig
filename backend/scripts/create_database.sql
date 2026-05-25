-- À exécuter UNE SEULE FOIS par un administrateur SQL Server
-- Serveur cible : KEPBI\SQLEXPRESS
-- Via SSMS connecté en sa / Windows auth sur KEPBI\SQLEXPRESS

-- ── 1. Créer le login applicatif ─────────────────────────────────────────────
IF NOT EXISTS (SELECT 1 FROM sys.server_principals WHERE name = N'kep_app')
BEGIN
  CREATE LOGIN [kep_app] WITH PASSWORD = N'KepComex2026',
    CHECK_POLICY = OFF, CHECK_EXPIRATION = OFF;
  PRINT 'Login kep_app créé.';
END
ELSE
  PRINT 'Login kep_app déjà existant.';
GO

-- ── 2. Créer la base KEP_PLANNING ────────────────────────────────────────────
IF NOT EXISTS (SELECT name FROM sys.databases WHERE name = N'KEP_PLANNING')
BEGIN
  CREATE DATABASE [KEP_PLANNING];
  PRINT 'Base KEP_PLANNING créée.';
END
ELSE
  PRINT 'Base KEP_PLANNING déjà existante.';
GO

-- ── 3. Créer l'utilisateur dans la base et lui donner les droits ─────────────
USE [KEP_PLANNING];
GO

IF NOT EXISTS (SELECT 1 FROM sys.database_principals WHERE name = N'kep_app')
BEGIN
  CREATE USER [kep_app] FOR LOGIN [kep_app];
  PRINT 'Utilisateur kep_app créé dans KEP_PLANNING.';
END
GO

ALTER ROLE db_owner ADD MEMBER [kep_app];
GO

PRINT 'Droits db_owner accordés à kep_app sur KEP_PLANNING.';
PRINT '';
PRINT 'Terminé. Lancer ensuite : node scripts/migrate.js';
