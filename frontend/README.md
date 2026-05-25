# KEP METAL – Application Planification Production

Application React pour organiser et planifier les ordres de fabrication sur les îlots de production.

---

## Structure du projet

```
kep-planning/
├── public/
│   └── index.html
├── src/
│   ├── components/
│   │   ├── AssignmentModal.jsx   ← Modale d'affectation lancement → machine
│   │   ├── Badge.jsx             ← Badge coloré réutilisable
│   │   ├── LancementCard.jsx     ← Carte draggable d'un lancement
│   │   ├── MachineDropZone.jsx   ← Zone de dépôt sur une machine
│   │   ├── ProgressBar.jsx       ← Barre de progression
│   │   └── Sidebar.jsx           ← Liste des lancements (gauche)
│   ├── hooks/
│   │   └── usePool.js            ← Appel API /encours/pool + refresh auto
│   ├── views/
│   │   ├── ConfigEquipe.jsx      ← Écran sélection 3x8 / 2x8 / Journée
│   │   ├── IlotsView.jsx         ← Carte des îlots avec drag & drop
│   │   ├── PlanningView.jsx      ← Gantt semaine
│   │   └── RecapView.jsx         ← Charge machines + tableau récap
│   ├── App.jsx                   ← Composant principal
│   ├── config.js                 ← ⚠️ À ADAPTER (URL API, îlots, machines)
│   ├── index.js                  ← Point d'entrée React
│   └── utils.js                  ← Fonctions utilitaires partagées
└── package.json
```

---

## Installation

### Prérequis
- Node.js ≥ 16
- npm ≥ 8
- Ton serveur Express KEP METAL qui tourne (port 3001 par défaut)

### 1. Installer les dépendances

```bash
cd kep-planning
npm install
```

### 2. Configurer l'application

Ouvre **`src/config.js`** et adapte :

```js
// URL de ton serveur Express Node.js
export const API_BASE = "http://localhost:3001";
// Exemples :
// export const API_BASE = "http://192.168.1.50:3001";
// export const API_BASE = "http://kep-srv:3001";
```

Puis configure tes îlots et machines réels (champ `poste` = CodeRubrique de ta table LCTC) :

```js
export const ILOTS_CONFIG = [
  {
    id: "ilot-A",
    nom: "Îlot A – Tournage CNC",
    couleur: "#0ea5e9",
    postesDeCharge: ["TC01", "TC02"],   // ← tes CodeRubrique LCTC
    machines: [
      { id: "mA1", nom: "Mazak QT-250", type: "Tour CNC", poste: "TC01", disponible: true },
      ...
    ],
    operateurs: ["Karim B.", "Sofiane M."],
  },
  ...
];
```

### 3. Lancer l'application

```bash
npm start
```

L'application s'ouvre sur **http://localhost:3000**

---

## Fonctionnement

### Écran de démarrage
Choix de la configuration équipe :
- **3×8 continu** : Matin 6h–14h · Après-midi 14h–22h · Nuit 22h–6h (24h/jour)
- **2×8** : Matin 6h–14h · Après-midi 14h–22h (16h/jour)
- **Journée** : 7h–17h (10h/jour)

### Vue Îlots (principal)
1. La sidebar gauche charge automatiquement les lancements depuis `/encours/pool`
2. Section **📦 Étagère** : lancements disponibles prêts à être lancés
3. Section **⚙️ En cours ERP** : lancements déjà pointés en production
4. **Glisser-déposer** un lancement sur une machine → ouvre la modale d'affectation

### Modale d'affectation
- Affiche les données ERP : article, phase, poste, temps prévu
- **Cadence (pc/h)** calculée uniquement sur le temps d'exécution (TpsUnitaireTotal), réglage exclu
- Ajuster la quantité à planifier (production partielle possible)
- Choisir la date de début
- Sélectionner les opérateurs de l'îlot
- Ajouter des notes / consignes

### Vue Planning (Gantt)
- Grille jour par jour de 7 à 28 jours
- Barres colorées par îlot
- Week-ends grisés, aujourd'hui surligné en bleu

### Vue Récap
- Charge par machine (%) avec barre rouge si > 90%
- KPIs : lancements planifiés, machines utilisées, charge totale, opérateurs mobilisés
- Tableau récapitulatif de toutes les affectations

---

## API utilisée

L'application consomme **une seule route** :

| Route | Description |
|-------|-------------|
| `GET /encours/pool` | Retourne tous les lancements (étagère + en cours) avec `Statut = 'DISPO' | 'ACTIF'` |

Rafraîchissement automatique toutes les **2 minutes**.

### Champs SQL utilisés

| Champ SQL | Utilisation dans l'UI |
|-----------|----------------------|
| `CodeLancement` | ID du lancement |
| `CodeArticle` | Désignation |
| `PosteDeCharge` | Poste de charge (filtre sidebar) |
| `Phase` | Phase de la gamme |
| `Statut` | `DISPO` → Étagère · `ACTIF` → En cours |
| `TpsUnitaireTotal` | Calcul pc/h = 1 / TpsUnitaireTotal |
| `QuantiteLancee` | Quantité OF |
| `TempsPrevu` | Durée totale en minutes |
| `TempsTermine` | Avancement % (en cours) |
| `DispoDepuis` | Date depuis laquelle la pièce est dispo |
| `SourceDate` | `POINTAGE` ou `MAGASIN` |
| `IsRafale` | Badge ⚡ RAFALE |
| `RafalePostes` | Liste des postes de la gamme rafale |
| `OperateurLabel` | Opérateur actuel (en cours) |
| `Remarque` | Note affichée sur la carte |

---

## Build pour déploiement

```bash
npm run build
```

Génère un dossier `build/` à déployer avec Nginx ou directement servi par Express :

```js
// Dans ton serveur Express, ajoute :
app.use(express.static(path.join(__dirname, 'kep-planning/build')));
app.get('*', (req, res) => res.sendFile(path.join(__dirname, 'kep-planning/build/index.html')));
```
