import { app } from "./app.js";
import { config } from "./config.js";

if (config.bindHost === "127.0.0.1" || config.bindHost.toLowerCase() === "localhost") {
  console.warn(
    "[ytk-node] warning: BIND_HOST is localhost; LAN clients cannot access this server. Use BIND_HOST=0.0.0.0"
  );
}

app.listen(config.port, config.bindHost, () => {
  console.log(
    `[ytk-node] server started on http://${config.bindHost}:${config.port}${config.appBasePath}/`
  );
});
