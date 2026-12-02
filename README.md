# MIRADOR — ERP pour PME & Startups

**MIRADOR** est une application ERP complète construite avec **AdonisJS**, **Lucid ORM**, **Edge.js**, **Alpine.js** et **TypeScript**, conçue pour centraliser la gestion commerciale, les achats, les stocks, la finance, les ressources humaines et la traçabilité d'entreprise (optimisée par défaut pour le **FCFA / XAF** sans centimes, et compatible avec d'autres devises).

---

## Stack technique

- **Backend** : Node.js (`>= 24`), TypeScript, AdonisJS (`@adonisjs/core`, `@adonisjs/lucid`, `@adonisjs/auth`, `@adonisjs/bouncer`, `@vinejs/vine`)
- **Frontend** : Edge.js, Alpine.js, Vite, icônes Lucide (`edge-iconify`), thème Clair / Sombre
- **Base de données** : SQLite (`better-sqlite3` en local / tests) & PostgreSQL (`pg`, compatible Neon Serverless en production)
- **Documents & Sécurité** : Génération PDF via Chromium headless (`--print-to-pdf`), QR Codes anti-fraude (`qrcode` + `HMAC-SHA256`)
- **Tests** : Japa (`@japa/runner`, `@japa/assert`)

---

## Fonctionnalités détaillées

### 1. CRM & Tiers (Clients / Fournisseurs)
- **Référentiel unifié (`Party`)** : gestion des clients (`CLI-xxxx`), fournisseurs (`FOU-xxxx`) et partenaires mixtes (`both`), avec attribution par commercial.
- **Historique & relances CRM (`CrmActivity`)** : suivi des appels, notes, e-mails et rendez-vous directement sur la fiche tiers, avec échéances et marquage terminé/rouvert.
- **Pipeline d'opportunités (`Opportunity`)** : vue Kanban par étape (`prospect`, `proposal`, `negotiation`, `won`, `lost`), conversion directe en devis, et passage automatique à `won` lors de la facturation.
- **Espace commercial** : KPIs dédiés (chiffre d'affaires, encaissements, valeur du pipeline, taux de conversion).

### 2. Ventes, Facturation, Bons de livraison & Avoirs
- **Chaîne documentaire complète** :
  - **Devis (`DEV-YYYY-xxxx`)** : statuts `draft`, `sent`, `accepted`, `rejected`, `cancelled`.
  - **Commandes (`CMD-YYYY-xxxx`)** : statuts `draft`, `confirmed`, `prepared`, `cancelled`.
  - **Bons de livraison (`BL-YYYY-xxxx`)** : générés depuis une commande avec déstockage automatique.
  - **Factures (`FAC-YYYY-xxxx`)** : statuts `unpaid`, `partial`, `paid`, `credited`, `cancelled` + détection automatique des retards (`isOverdue`) et filtre dédié.
  - **Avoirs (`AV-YYYY-xxxx`)** : **avoir total ou partiel** (sélection des quantités par ligne), avec réintégration proportionnelle en stock et contrôle du cumul par rapport au montant facturé.
- **Remises & marges** : remises par ligne (`%`), remise globale (`%`) et capture du prix de revient (`costPriceSnapshot`) au moment de la vente.
- **Règlements clients** : paiements partiels ou complets (Espèces, Mobile Money, Virement, Chèque, Carte) ; blocage de l'annulation d'une facture ayant déjà reçu un règlement.
- **Numérotation atomique** : séquences protégées contre les accès concurrents (`ON CONFLICT ... DO UPDATE ... RETURNING`).

### 3. Achats & Approvisionnements
- **Cycle fournisseur complet** :
  - **Commandes fournisseurs (`BCF-YYYY-xxxx`)**
  - **Bons de réception (`REC-YYYY-xxxx`)** avec entrée automatique en stock
  - **Factures fournisseurs (`FAF-YYYY-xxxx`)** et suivi des règlements sortants (`SupplierPayment`).

### 4. Catalogue, Stock réservé & Inventaires physiques
- **Catalogue Produits & Services (`Product`)** : SKU auto-généré (`PRD-`, `SRV-`), prix de vente, prix d'achat, TVA et seuil d'alerte (`stockAlertThreshold`).
- **Stock physique vs disponible** : réservation automatique (`reservedQuantity`) lors de la confirmation de commande client, libération au déstockage / bon de livraison / annulation, et calcul du disponible (`availableStock`).
- **Mouvements de stock (`StockMovement`)** : journal des entrées (`in`), sorties (`out`) et ajustements (`adjustment`) avec verrouillage transactionnel (`.forUpdate()` sur PostgreSQL).
- **Sessions d'inventaire physique (`InventoryCount`, `INV-YYYY-xxxx`)** : saisie des quantités comptées par lot et validation transactionnelle générant les ajustements de stock.

### 5. Finance, Trésorerie & Exports CSV
- **Balance âgée (`/finance/aging`)** : répartition des créances clients impayées en 4 tranches (*À échoir*, *1 à 30 j*, *31 à 60 j*, *+ 60 j*).
- **Trésorerie (`/finance/cashflow`)** : comparatif mensuel sur 6 mois entre encaissements clients et décaissements (paie & règlements fournisseurs).
- **Exports CSV (UTF-8 BOM pour Excel)** : disponibles sur les listes Ventes (`/sales/export`), Mouvements de stock (`/stock-movements/export`) et Paie (`/hr/payroll/export`).

### 6. Ressources humaines & Paie
- **Annuaire & comptes employés** : création, modification, attribution des rôles et activation/désactivation (avec déconnexion immédiate via `ActiveUserMiddleware`).
- **Congés (`LeaveRequest`)** : calcul automatique en **jours ouvrés** (hors week-ends), détection de chevauchements sur les demandes en attente/approuvées, et décompte automatique du solde annuel (`annualLeaveBalance`).
- **Présences (`Attendance`)** : pointage arrivée/départ journalier (`checkIn` / `checkOut`) et gestion d'équipe.
- **Paie & Avances (`PayrollEntry`)** : récapitulatif mensuel sans N+1 (salaire de base, primes, avances, déjà versé, reste à payer, absences et retards de la période) et génération de **bulletins de paie PDF**.

### 7. Sécurité, Anti-Fraude & Expérience Utilisateur
- **RBAC (6 rôles)** : `admin`, `manager`, `sales` (cloisonné sur ses clients/ventes/opportunités), `warehouse`, `accountant`, `staff`.
- **Impressions & PDF officiels avec signatures** : gabarits HTML & PDF A4 dotés d'encadrés *Cachet & Signature* adaptés à chaque type de document (Devis, Commande, BL, Facture, Avoir, Bulletin de paie).
- **QR Code anti-fraude** : chaque document imprimé/PDF intègre un QR Code généré via `qrcode` signé par **HMAC-SHA256** (`APP_KEY`) pointant vers la page publique `/verify/:number` pour vérifier l'authenticité et détecter toute altération ou annulation.
- **Journal d'audit intégral (`/settings/audit-logs`)** : strictement réservé à `admin` (`viewAuditLogs`), enregistre toutes les actions métier critiques ainsi que toute requête mutante (`POST`, `PUT`, `PATCH`, `DELETE`) via `AuditMiddleware`.
- **Recherche globale (`Ctrl+K`)** : palette de recherche instantanée (`/search`) respectant les permissions de l'utilisateur connecté.
- **Tutoriel interactif d'accueil** : visite guidée avec effet *spotlight* déclenchée automatiquement à la création du compte (et relançable depuis le menu utilisateur).
- **Pagination** : listes paginées sur les modules Tiers, Catalogue, Ventes, Achats, Inventaires, Mouvements de stock, Employés et Journal d'audit.

---

## Installation & Lancement en local

### Prérequis
- **Node.js** `>= 24`
- **Chromium** (`/usr/bin/chromium` ou variable `CHROMIUM_PATH`) pour l'export PDF

### 1. Installer les dépendances
```bash
npm install
```

### 2. Configurer l'environnement
Copiez `.env.example` vers `.env` et générez une clé d'application si nécessaire :
```bash
cp .env.example .env
node ace generate:key
```

Pour lancer en local avec **SQLite** (même si `.env` contient une `DATABASE_URL` de production) :
```bash
# Appliquer les migrations sur tmp/db.sqlite3
DB_CONNECTION=sqlite DB_DATABASE=db.sqlite3 node ace migration:run --force

# Démarrer le serveur de développement (HMR)
NODE_ENV=development DB_CONNECTION=sqlite DB_DATABASE=db.sqlite3 npm run dev
```

Accédez ensuite à `http://localhost:3333` et créez le premier utilisateur sur `/signup` : **le premier compte créé reçoit automatiquement le rôle `admin`**.

---

## Tests & Vérifications

Les tests s'exécutent hors ligne sur une base SQLite dédiée configurée dans `.env.test` (`DB_CONNECTION=sqlite`, `DB_DATABASE=test.sqlite3`) :

```bash
# Vérification TypeScript
npm run typecheck

# Suite de tests fonctionnels (Japa)
npm test

# Linter & build de production
npm run lint
npm run build
```

---

## Structure du projet

```text
app/
├── abilities/        # Permissions Bouncer (manageSettings, managePurchases, viewAuditLogs...)
├── controllers/      # Contrôleurs HTTP (Ventes, Achats, Finance, Stock, RH, Audit, Verify...)
├── middleware/       # Auth, ActiveUser, AuditMiddleware...
├── models/           # Modèles Lucid ORM
├── policies/         # Policies Bouncer (SalesDocument, PurchaseDocument, Party, Opportunity)
├── services/         # Logique métier transactionnelle (SalesWorkflow, PurchaseWorkflow, Stock, PDF, QR...)
└── validators/       # Schémas de validation VineJS
database/
├── migrations/       # Migrations SQL (24 migrations)
└── schema.ts         # Schémas générés par Lucid
resources/
├── css/              # Styles applicatifs & landing page
├── js/               # Alpine.js (alert, themeToggle, globalSearch, onboardingTour)
└── views/            # Templates Edge.js (pages, layouts, composants)
tests/
└── functional/       # Tests fonctionnels Japa (RH, RBAC, Ventes/Stock, Achats/Inventaire)
```

