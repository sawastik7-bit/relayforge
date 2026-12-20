import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { Toaster } from "sonner";
import { App } from "./App";
import { AuthProvider } from "./context/AuthContext";
import "./index.css";

const container = document.getElementById("root");
if (!container) throw new Error("Root element #root not found");

createRoot(container).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <App />
        <Toaster
          position="bottom-right"
          theme="dark"
          closeButton
          duration={4200}
          toastOptions={{
            style: {
              background: "#12151d",
              border: "1px solid #2b3141",
              color: "#eef0f6",
              fontSize: "12.5px",
              borderRadius: "10px",
            },
          }}
        />
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
);
