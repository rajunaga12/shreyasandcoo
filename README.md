TaskFlow MongoDB • Node 22.19 or 24
Extract to a fresh folder. Start MongoDB Community Server on this computer, or copy .env.example to .env and replace the value with your Atlas driver URI. Use a dedicated database user with readWrite on taskflow, encode special characters in credentials and allow your IP in Atlas. Keep .env private.
Run npm install --omit=dev then npm start. Open http://127.0.0.1:5000 and create the first administrator with a password of 16+ characters. Add members from Members.
Database taskflow uses users and tasks. No automatic SQLite migration. Sessions expire on restart.
For Render use the same Atlas database after local setup. Allow the service outbound addresses in Atlas. Set MONGODB_URI in Render environment. Node web service build command npm install --omit=dev and start command npm start. Include dist. Public admin registration is disabled on Render.
To rebuild the frontend run npm install then npm run build.
# shreyasandcoo
# shreyasandco
