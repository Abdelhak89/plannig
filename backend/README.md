# KEP METAL – Backend API

Serveur Express.js qui expose les données de production depuis SQL Server.

---

## Installation

```bash
cd kep-backend
npm install
```

---

## ⚠️ Configuration base de données

Ouvre **`config/database.js`** et modifie :

```js
const DB_CONFIG = {
  server:   "TON_SERVEUR_SQL",    // ex: "192.168.1.10" ou "KEP-SRV\\SQLEXPRESS"
  database: "TA_BASE",            // ex: "KTISLAXOU"
  user:     "TON_USER_SQL",
  password: "TON_MOT_DE_PASSE",
  port:     1433,
  options: {
    encrypt:                false,
    trustServerCertificate: true,
  },
};
```

Ou via variables d'environnement (crée un fichier `.env`) :

```env
DB_SERVER=192.168.1.10
DB_DATABASE=KTISLAXOU
DB_USER=sa
DB_PASSWORD=monMotDePasse
DB_PORT=1433
PORT=3001
```

---

## Démarrage

```bash
# Production
npm start

# Développement (rechargement auto)
npm run dev
```

---

## Routes disponibles

| Méthode | Route | Description |
|---------|-------|-------------|
| GET | `/health` | Test de santé du serveur |
| GET | `/encours?poste=XX` | Lancements en cours pour un poste |
| GET | `/encours/dispo?poste=XX` | Lancements disponibles (étagère) pour un poste |
| **GET** | **`/encours/pool`** | **Tous les lancements (étagère + en cours) → utilisé par le frontend** |
| GET | `/encours/status?codes=LS001,LS002` | Vérifie si des lancements sont soldés |
| GET | `/encours/alerts?poste=XX` | Alertes RAFALE (phase suivante non démarrée) |
| POST | `/encours/remarque` | Sauvegarde une remarque en mémoire |
| GET | `/encours/remarques` | Liste toutes les remarques en mémoire |

---

## Structure des fichiers

```
kep-backend/
├── config/
│   └── database.js     ← ⚠️ Config SQL Server à adapter
├── routes/
│   └── encours.js      ← Toutes les routes API
├── server.js           ← Point d'entrée Express
├── package.json
└── README.md
```

---

## Déploiement avec PM2

```bash
npm install -g pm2

# Démarrer
pm2 start server.js --name kep-backend

# Redémarrage auto au reboot serveur
pm2 startup
pm2 save

# Logs
pm2 logs kep-backend

# Status
pm2 status
```

---

## Servir le frontend depuis le même serveur (optionnel)

```bash
# 1. Builder le frontend
cd ../kep-planning
npm run build

# 2. Copier le build dans le backend
cp -r build/ ../kep-backend/public/
```

Puis décommenter dans `server.js` :
```js
const frontendPath = path.join(__dirname, "public");
app.use(express.static(frontendPath));
app.get("*", (req, res) => res.sendFile(path.join(frontendPath, "index.html")));
```

Tout est alors accessible sur `http://ton-serveur:3001`
