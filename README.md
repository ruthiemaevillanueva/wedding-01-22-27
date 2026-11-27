# SnapDrop Backend Server

A lightweight Node.js + Express backend for the SnapDrop QR photo wall. Guests can scan the QR code from their phones—even on mobile data or a different Wi-Fi network—and upload photos directly to the shared gallery.

## Option 1: Instant Public URL from Your Computer (Any Network / Mobile Data)

Use a free [Cloudflare Quick Tunnel](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/) so guests on any network can reach your laptop without deploying to the cloud or opening router ports:

1. Install [Node.js](https://nodejs.org/) (v18+) and [cloudflared](https://developers.cloudflare.com/tunnel/downloads/).
2. Unzip this folder, open a terminal inside it, and start the server:
   ```bash
   npm install
   npm start
   ```
3. In a second terminal, start a Quick Tunnel pointing to port `3000`:
   ```bash
   cloudflared tunnel --url http://localhost:3000
   ```
4. Copy the generated `https://....trycloudflare.com` URL and open it in your browser. The QR code will automatically update to that public URL so anyone on 4G/5G or another Wi-Fi can scan and upload photos.

## Option 2: Permanent Cloud Hosting on Render

1. Push this folder to a GitHub repository.
2. In the [Render Dashboard](https://render.com/docs/infrastructure-as-code), choose **New > Blueprint** and connect your repository (it uses the included `render.yaml`).
3. Open your live `https://....onrender.com` URL—guests anywhere can scan the QR code and upload photos.

*(Note: On Render's free tier, local disk files reset when the service spins down; attach a persistent disk or swap `multer.diskStorage` in `server.js` for cloud object storage if you need long-term retention.)*

## Option 3: Same-Wi-Fi Only

Run `npm install` and `npm start`, then open the **Network** IP address printed in your terminal (e.g. `http://192.168.1.25:3000`) on your computer.
