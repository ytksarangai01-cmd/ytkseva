import { createRoot } from "react-dom/client";
import { installCryptoPolyfill } from "@/lib/uuid";
import App from "./App.tsx";
import "./index.css";

installCryptoPolyfill();

createRoot(document.getElementById("root")!).render(<App />);
