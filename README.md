# COD Order Tester

Outil de test de commandes Cash on Delivery pour vos sites e-commerce.

## Installation

```bash
npm install
npx playwright install chromium
```

## Lancement

```bash
npm start
```

Ouvrir : http://localhost:3000

## Utilisation

1. Entrer l'URL de la page checkout de votre site
2. Choisir le nombre de commandes
3. Configurer le delai entre chaque commande
4. Activer/desactiver la soumission reelle du formulaire
5. Lancer

## Plateformes supportees

- WooCommerce
- Shopify
- Sites custom (detection automatique des champs)

## Note

Cet outil est destine uniquement aux tests sur vos propres sites ou avec autorisation explicite du proprietaire.
