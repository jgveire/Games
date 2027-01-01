# Hosting Games on the Statler server

Games runs next to the other apps on the server. Caddy (`Caddy` folder of the Statler repository) serves its
domain over HTTPS and forwards it to `games:8080` on the shared `proxy` network. The app stores nothing on the
server, so there is nothing to back up.

On every push to `main`, GitHub Actions runs the tests, builds the image and pushes it to
`ghcr.io/jgveire/games`. The server's update timer (`Docker` folder of the Statler repository) checks for a new
image every 5 minutes.

## Setup

Do this after the first image has been published, and in this order: Caddy can't be recreated while
`GAMES_DOMAIN` is missing from its `.env`.

1. Start the app. While the package is private, this needs root's ghcr.io login (`sudo docker login ghcr.io -u jgveire`):

   ```bash
   git clone https://github.com/jgveire/Games.git ~/games
   cd ~/games/deploy
   sudo docker compose up -d
   ```

2. Add the domain to `DOMAINS` in `~/statler/CloudflareDdns/.env`, which creates its DNS record:

   ```bash
   cd ~/statler/CloudflareDdns
   nano .env
   sudo docker compose up -d
   ```

3. Set `GAMES_DOMAIN` in Caddy's `.env`, then get the new `Caddyfile` and recreate Caddy (all sites are
   unreachable for a few seconds):

   ```bash
   cd ~/statler/Caddy
   nano .env
   git pull
   sudo docker compose up -d
   sudo docker compose logs -f caddy   # the certificate for the new domain is obtained
   ```

The `git pull` also adds Games to the update timer.

## Rolling back

Every image is also tagged with its commit. Put e.g. `GAMES_TAG=sha-1a2b3c4` in `deploy/.env` and run
`sudo docker compose up -d`. The timer keeps that version until you remove the line again.
