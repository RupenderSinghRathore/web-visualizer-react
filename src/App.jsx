import { useMemo, useState } from "react";
import "./App.css";

const GRAPH_ENDPOINT = "http://localhost:8080/graph";

function safeJsonStringify(value) {
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}

async function postGraphUrl(url, { signal } = {}) {
  const res = await fetch(GRAPH_ENDPOINT, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ url }),
    signal,
  });

  const contentType = res.headers.get("content-type") ?? "";
  const isJson = contentType.toLowerCase().includes("application/json");
  const payload = isJson ? await res.json() : await res.text();

  if (!res.ok) {
    const details =
      typeof payload === "string"
        ? payload
        : payload && typeof payload === "object"
          ? safeJsonStringify(payload)
          : String(payload);
    throw new Error(`Request failed (${res.status} ${res.statusText})${details ? `\n\n${details}` : ""}`);
  }

  return payload;
}

export default function App() {
  const [url, setUrl] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [data, setData] = useState(null);

  const canSubmit = useMemo(() => url.trim().length > 0 && !isLoading, [url, isLoading]);

  async function onSubmit(e) {
    e.preventDefault();
    const trimmed = url.trim();
    if (!trimmed || isLoading) return;

    const controller = new AbortController();
    setIsLoading(true);
    setError("");
    setData(null);

    try {
      const result = await postGraphUrl(trimmed, { signal: controller.signal });
      setData(result);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="app">
      <header className="appHeader">
        <h1 className="appTitle">Web Visualizer</h1>
        {/* <p className="appSubtitle">Paste a URL, POST it to the backend, and show the returned JSON.</p> */}
      </header>

      <main className="appMain">
        <form className="searchForm" onSubmit={onSubmit}>
          <label className="fieldLabel" htmlFor="urlInput">
            URL
          </label>
          <div className="fieldRow">
            <input
              id="urlInput"
              className="textInput"
              type="url"
              inputMode="url"
              placeholder="https://example.com"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              autoComplete="off"
              spellCheck={false}
              required
            />
            <button className="primaryButton" type="submit" disabled={!canSubmit}>
              {isLoading ? "Loading…" : "Search"}
            </button>
          </div>
          <div className="hintRow">
            {/*
            <span className="hint">
              Endpoint: <code>{GRAPH_ENDPOINT}</code>
            </span>
            */}
          </div>
        </form>

        <section className="results">
          <div className="resultsHeader">
            <h2 className="resultsTitle">Response</h2>
          </div>

          {error ? (
            <pre className="panel panelError" role="alert">
              {error}
            </pre>
          ) : data !== null ? (
            <pre className="panel panelSuccess">{safeJsonStringify(data)}</pre>
          ) : isLoading ? (
            <pre className="panel panelLoading">Crawling...</pre>
          ) : (
            <pre className="panel panelEmpty">Enter a URL above to start.</pre>
          )}
        </section>
      </main>
    </div>
  );
}
