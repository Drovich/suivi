# suivi

## Tests

Navigateur simulé, horloge figée et fausse API GitHub : aucun jeton ni donnée réelle.

```
cd tests
npm install
npx playwright install chromium
npm test
```

`CHROME=/chemin/vers/chrome npm test` utilise un navigateur déjà installé.
