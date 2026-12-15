# Tongits Club

A three-seat multiplayer Tongits game with private rooms and optional solo practice. HTML, CSS, JavaScript and Node.js. No npm dependencies or build step.

## Play on your computer

1. Install Node.js 22 or 24. Extract the ZIP.
2. Open a terminal in the folder containing package.json and run `npm start`.
3. Open http://localhost:3000 in your browser. Keep the terminal running. Opening index.html directly will not run the multiplayer server.
4. Enter your display name and choose **Create private room**. Share the six-character code with two friends. On the same Wi-Fi, they can use your computer’s LAN address with port 3000, such as http://192.168.1.10:3000 if that is your computer's address. Allow local connections only on a trusted network.
5. Each friend enters a name and the code and selects **Join room**. The deal starts automatically. To test alone, open three independently created tabs or separate browsers. Duplicating a tab may copy its seat. You can also choose **Practice with bots**.

Without Redis the local server holds games in memory. Restarting it clears rooms.

## Put the game online with GitHub and Vercel

1. Create a new GitHub repository. Upload the extracted contents, keeping api/ and public/ intact. The repository root should contain package.json, vercel.json and engine.js. Keep secrets out of GitHub.
2. Import that repository into Vercel. Use the repository root, framework **Other**, no build command and output directory **public**. The API lives at /api/game. GitHub Pages alone cannot run this server.
3. Create an Upstash Redis database and connect it to your Vercel project. In the project environment variables, set **UPSTASH_REDIS_REST_URL** and **UPSTASH_REDIS_REST_TOKEN** to the HTTPS REST endpoint and read/write token from the database dashboard. The alternative pair **KV_REST_API_URL** and **KV_REST_API_TOKEN** also works. Do not use a read-only token or a redis:// connection string.
4. Apply the variables to Production and any Preview environment you plan to test. Redeploy after changing variables. Open the deployment URL, create a room, then share the URL and code with your two friends.

## House rules

The first seat deals first. The last round's winner deals next. The dealer starts with 13 cards and skips the first draw. Everyone else receives 12. Take the stock or use the newest discard immediately in a new meld. A set has three or four of one rank. A run has three or more consecutive ranks of the same suit, ace low. Sapaw adds one card to an exposed meld. Discard one card to end your turn.

The server awards Tongits when your hand empties or all remaining cards form melds after a move. The point display uses the lowest unmatched total across possible meld combinations. Ace is 1, number cards use their value and faces are 10. A player with an exposed meld can call a draw before picking up if nobody has added to their meld since their previous turn. Other exposed players fight or fold. Ties favor challengers in turn order. The final stock card allows a full turn. Then the lowest exposed score wins, with ties favoring the final player followed by the previous player. If nobody exposed, all players are eligible at stock exhaustion. Each win counts once. No wagers or payouts.

## Limits and tests

The browser checks for changes about every two seconds while visible. Redis rooms expire six hours after the last change. Keep your tab open. Refreshing it restores your seat. There is no account recovery, timeout substitution or player replacement. If someone permanently leaves, create another room. For small groups of friends. Monitor hosting and database quotas before sharing widely.

Run `npm test` locally with Redis variables unset for a simulated three-player round, private hand checks, turn validation, rematch, practice and draw checks.

Platform documentation: https://vercel.com/docs/functions/runtimes/node-js and https://upstash.com/docs/redis/features/restapi
