import { useEffect, useState } from "react";

import { createAuditMessage, getAuditMessages } from "../../../services/auditMessagesService";
import "./AuditMessages.css";

function AuditMessages({ auditNumber, onClose }) {
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");

  useEffect(() => {
    getAuditMessages(auditNumber).then(setMessages).catch(console.error);
  }, [auditNumber]);

  async function handleSend() {
    if (!text.trim()) return;
    const author = sessionStorage.getItem("loggedUser") || "Dr. Auditor Teste";
    const message = await createAuditMessage(auditNumber, text, author);
    setMessages((current) => [message, ...current]);
    setText("");
  }

  return (
    <div className="audit-messages-backdrop" role="presentation">
      <section
        className="audit-messages-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Mensagens da auditoria"
      >
        <header>
          <h2>Mensagens da auditoria</h2>
          <button type="button" onClick={onClose} aria-label="Fechar">
            ×
          </button>
        </header>

        <div className="audit-messages-list">
          {messages.map((message) => (
            <article key={message.id}>
              <div>
                <strong>◎ {message.author}</strong>
                <time>{message.sentAt}</time>
              </div>
              <p>{message.text}</p>
            </article>
          ))}
        </div>

        <label htmlFor="new-message">Nova mensagem</label>
        <textarea
          id="new-message"
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="Escreva uma mensagem para os demais auditores..."
        />

        <footer>
          <button type="button" onClick={onClose}>
            Fechar
          </button>
          <button
            type="button"
            className="send-message-button"
            onClick={handleSend}
          >
            Enviar
          </button>
        </footer>
      </section>
    </div>
  );
}

export default AuditMessages;
