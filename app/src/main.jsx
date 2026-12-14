import { createRoot } from "react-dom/client";

const root = createRoot(document.getElementById("root"));
const path = location.pathname.replace(/\/+$/, "");
if (path === "" || path === "/explore") {
  Promise.all([import("./App.jsx"), import("./index.css")]).then(
    ([{ default: Explorer }]) => {
      root.render(<Explorer />);
    },
  );
} else {
  import("./site/Site.jsx").then(({ default: Site }) =>
    root.render(<Site path={path} />),
  );
}
