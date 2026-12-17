"use client";

import { useEffect, useRef, useState } from "react";

const STORAGE_KEY = "knox-ai-chat-history";

const starterQuestions = [
  "Explain a difficult topic simply.",
  "Help me write JavaScript code.",
  "Teach me defensive cybersecurity.",
  "Help me plan a project.",
];

export default function Home() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const bottomRef = useRef(null);
  const abortRef = useRef(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) setMessages(JSON.parse(saved));
    } catch {
      localStorage.removeItem(STORAGE_KEY);
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(messages));
    } catch {
      // Chat can continue if browser storage is unavailable.
    }

    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  function newChat() {
    if (loading) abortRef.current?.abort();
    setMessages([]);
    setInput("");
    setError("");
    setLoading(false);
  }

  async function sendMessage(text = input) {
    const question = text.trim();

    if (!question || loading) return;

    const updatedMessages = [
      ...messages,
      { role: "user", content: question },
    ];

    setMessages([
      ...updatedMessages,
      { role: "assistant", content: "" },
    ]);

    setInput("");
    setError("");
    setLoading(true);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: updatedMessages }),
        signal: controller.signal,
      });

      if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        throw new Error(result.error || "The AI request failed.");
      }

      if (!response.body) {
        throw new Error("No response stream was received.");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let answer = "";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });

        const events = buffer.split("\n\n");
        buffer = events.pop() || "";

        for (const event of events) {
          const dataLine = event
            .split("\n")
            .find((line) => line.startsWith("data:"));

          if (!dataLine) continue;

          const data = dataLine.slice(5).trim();

          if (data === "[DONE]") continue;

          try {
            const parsed = JSON.parse(data);
            const token = parsed.choices?.[0]?.delta?.content;

            if (typeof token === "string") {
              answer += token;

              setMessages((current) => {
                const copy = [...current];
                const last = copy.length - 1;

                copy[last] = {
                  ...copy[last],
                  content: answer,
                };

                return copy;
              });
            }
          } catch {
            // Ignore incomplete or non-JSON stream events.
          }
        }
      }

      if (!answer) {
        throw new Error("The AI returned an empty response.");
      }
    } catch (err) {
      if (err.name !== "AbortError") {
        setError(err.message || "Something went wrong.");
        setMessages((current) => {
          const last = current[current.length - 1];

          if (last?.role === "assistant" && !last.content) {
            return current.slice(0, -1);
          }

          return current;
        });
      }
    } finally {
      setLoading(false);
      abortRef.current = null;
    }
  }

  return (
    <main className="app">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">K</div>
          <div>
            <h2>KNOX AI</h2>
            <span>INTELLIGENCE SYSTEM</span>
          </div>
        </div>

        <button className="new-chat" onClick={newChat}>
          <span>＋</span> New chat
        </button>

        <div className="sidebar-section">
          <p className="section-label">WORKSPACE</p>
          <button className="side-link active">◈ AI Assistant</button>
          <button className="side-link" onClick={newChat}>
            ◷ Chat history
          </button>
        </div>

        <div className="sidebar-bottom">
          <div className="status-dot" />
          <span>AI SYSTEM</span>
          <strong>READY</strong>
        </div>
      </aside>

      <section className="main-panel">
        <header className="topbar">
          <div>
            <span className="online-dot" />
            <span className="topbar-label">KNOX AI ASSISTANT</span>
          </div>
          <button className="clear-button" onClick={newChat}>
            New conversation
          </button>
        </header>

        <div className="chat-area">
          {messages.length === 0 ? (
            <div className="welcome">
              <div className="welcome-logo">K</div>
              <p className="eyebrow">YOUR AI WORKSPACE</p>
              <h1>Welcome to <span>KNOX AI</span></h1>
              <p className="welcome-description">
                Ask questions, explore ideas, write code and learn new skills.
              </p>

              <div className="suggestions">
                {starterQuestions.map((question) => (
                  <button
                    key={question}
                    onClick={() => sendMessage(question)}
                    disabled={loading}
                  >
                    <span>✦</span>
                    {question}
                    <span className="suggestion-arrow">↗</span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="messages">
              {messages.map((message, index) => (
                <div
                  key={index}
                  className={`message-row ${message.role}`}
                >
                  <div className="message-avatar">
                    {message.role === "user" ? "U" : "K"}
                  </div>

                  <div className="message-content">
                    <div className="message-name">
                      {message.role === "user" ? "YOU" : "KNOX AI"}
                    </div>
                    <div className="message-text">
                      {message.content ||
                        (loading && index === messages.length - 1
                          ? "Thinking..."
                          : "")}
                    </div>
                  </div>
                </div>
              ))}
              <div ref={bottomRef} />
            </div>
          )}

          {error && <div className="error-message">{error}</div>}
        </div>

        <div className="composer-wrap">
          <form
            className="composer"
            onSubmit={(event) => {
              event.preventDefault();
              sendMessage();
            }}
          >
            <textarea
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  sendMessage();
                }
              }}
              placeholder="Message KNOX AI..."
              rows={1}
              disabled={loading}
            />

            <button
              className="send-button"
              type="submit"
              disabled={!input.trim() || loading}
              aria-label="Send message"
            >
              {loading ? "…" : "↑"}
            </button>
          </form>

          <p className="disclaimer">
            KNOX AI can make mistakes. Check important information.
          </p>
        </div>
      </section>
    </main>
  );
}