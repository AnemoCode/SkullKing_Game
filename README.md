# Skull King

The card game Skull King in the browser: open the page, enter your name, play. There is one table for 2 to 8 players, and computer players fill empty seats.

Live at https://skullking.anemolabs.de

## Run it

```bash
npm install
npm start      # http://localhost:8080
npm test
```

## How it works

| File | What it does |
|---|---|
| `game.js` | The rules, scoring and computer players |
| `server.js` | Serves the page, runs the table over WebSockets |
| `public/app.js`, `style.css` | The page |
| `public/cards.js` | All card artwork, drawn as SVG |

The server keeps the game in memory; there is no database.

- Whoever arrives during a game watches and plays in the next one.
- Reloading the page keeps your seat.
- After 60 seconds without a move the computer plays for you until you click. It also takes over when someone leaves.
- A game without any active human ends after 30 seconds.

## Deployment

Every push to `main` runs the tests, builds an image and deploys it (`.github/workflows/deploy.yml`). A deployment ends the running game.

## Licences

The fonts Grenze Gotisch and Alegreya Sans are under the SIL Open Font License, see `public/fonts/LICENSE.txt`.
