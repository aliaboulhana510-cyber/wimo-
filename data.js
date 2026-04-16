// Catalogue de produits de demonstration
const PRODUCTS = [
  {
    id: 1,
    name: "Smartphone X Pro",
    price: 45000,
    image: "https://placehold.co/300x300/6c63ff/white?text=📱+Smartphone",
    category: "Electronique",
    description: "Ecran 6.5\", 128GB, Double camera",
    badge: "Populaire"
  },
  {
    id: 2,
    name: "Ecouteurs Bluetooth",
    price: 3500,
    image: "https://placehold.co/300x300/ff6584/white?text=🎧+Ecouteurs",
    category: "Electronique",
    description: "Autonomie 20h, Reduction de bruit",
    badge: null
  },
  {
    id: 3,
    name: "Montre Connectee",
    price: 12000,
    image: "https://placehold.co/300x300/43b89c/white?text=⌚+Montre",
    category: "Electronique",
    description: "GPS, Frequence cardiaque, Etanche",
    badge: "Nouveau"
  },
  {
    id: 4,
    name: "T-Shirt Premium",
    price: 1800,
    image: "https://placehold.co/300x300/f5a623/white?text=👕+T-Shirt",
    category: "Vetements",
    description: "100% Coton, Disponible en S/M/L/XL",
    badge: null
  },
  {
    id: 5,
    name: "Chaussures Sport",
    price: 5500,
    image: "https://placehold.co/300x300/e74c3c/white?text=👟+Chaussures",
    category: "Vetements",
    description: "Running, Semelle amortissante",
    badge: "Solde"
  },
  {
    id: 6,
    name: "Sac a Dos",
    price: 2800,
    image: "https://placehold.co/300x300/3498db/white?text=🎒+Sac",
    category: "Accessoires",
    description: "30L, Compartiment ordinateur 15\"",
    badge: null
  },
  {
    id: 7,
    name: "Parfum Luxe",
    price: 4200,
    image: "https://placehold.co/300x300/9b59b6/white?text=🌸+Parfum",
    category: "Beaute",
    description: "100ml, Longue tenue 24h",
    badge: null
  },
  {
    id: 8,
    name: "Livre: Apprendre Python",
    price: 900,
    image: "https://placehold.co/300x300/2ecc71/white?text=📚+Livre",
    category: "Livres",
    description: "400 pages, Exercices pratiques",
    badge: null
  }
];

// Statuts possibles pour les commandes
const ORDER_STATUSES = ["En attente", "Confirmee", "En livraison", "Livree", "Annulee"];

// Couleurs des badges de statut
const STATUS_COLORS = {
  "En attente":   "#f39c12",
  "Confirmee":    "#3498db",
  "En livraison": "#9b59b6",
  "Livree":       "#27ae60",
  "Annulee":      "#e74c3c"
};
