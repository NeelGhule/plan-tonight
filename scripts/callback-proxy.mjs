// Fallback only: if Swiggy rejects http://localhost:3000/api/auth/callback,
// set SWIGGY_REDIRECT_URI=http://localhost/callback (whitelisted by Swiggy)
// and run `npm run callback-proxy`. This forwards the OAuth redirect on
// port 80 to the app on port 3000. It never sees or stores tokens.
import http from "node:http";

const target = process.env.APP_URL ?? "http://localhost:3000";
http
  .createServer((req, res) => {
    const url = new URL(req.url ?? "/", "http://localhost");
    if (url.pathname === "/callback") {
      res.writeHead(302, { location: `${target}/api/auth/callback${url.search}` });
    } else {
      res.writeHead(404);
    }
    res.end();
  })
  .listen(80, () => console.log(`OAuth callback proxy: http://localhost/callback -> ${target}/api/auth/callback`));
