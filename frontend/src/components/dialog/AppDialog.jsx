import { useId } from "react";

import "./AppDialog.css";

function AppDialog({ title, children, footer, className = "", dialogRole = "dialog" }) {
  const titleId = useId();

  return (
    <div className="app-dialog-backdrop" role="presentation">
      <section
        className={`app-dialog ${className}`.trim()}
        role={dialogRole}
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <header className="app-dialog-header">
          <h2 id={titleId}>{title}</h2>
        </header>
        <div className="app-dialog-content">{children}</div>
        {footer && <footer className="app-dialog-footer">{footer}</footer>}
      </section>
    </div>
  );
}

export default AppDialog;
