import "antd/dist/reset.css";
import { createRoot } from "react-dom/client";
import { HashRouter } from "react-router-dom";
import App from "./App.tsx";
import { ErrorBoundary } from "./component/ErrorBoundary.tsx";
import { AuthProvider } from "./context/AuthContext.tsx";
import "./index.css";
createRoot(document.getElementById("root")!).render(
  <HashRouter>
    <ErrorBoundary>
      <AuthProvider>
        <App />
      </AuthProvider>
    </ErrorBoundary>
  </HashRouter>,
);
