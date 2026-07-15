# Agents seam

The back_ai core ships **without langchain/langgraph**. Chat and embeddings use
a single OpenAI-compatible `AsyncOpenAI` client. This package is the **extension
point** for stateful, multi-step agents.

## How it works

- `base.AgentRunner` — a `Protocol` every agent backend implements.
- `runner.get_agent_runner()` — factory that returns:
  - the **stub** (`agents/stub.py`) when langgraph is not installed (default);
  - the **langgraph adapter** (`agents_langgraph/adapter.py`) when the `agents`
    extras are present.
- The factory imports the adapter **lazily**, so the lean core boots even when
    langgraph is absent.

## Enabling a real agent

```bash
pip install -e ".[agents]"
```

Then edit `agents_langgraph/`:

- `graph.py` — define your `StateGraph` (nodes, edges, tools).
- `checkpointer.py` — `AsyncPostgresSaver.from_conn_string(...)` + `await
  checkpointer.setup()` once at startup to create the checkpoint tables.
- `adapter.py` — `LangGraphAgentRunner` compiles the graph with the checkpointer.

Notes (verified July 2026):

- The Postgres checkpointer class is `AsyncPostgresSaver` at
  `langgraph.checkpoint.postgres.aio` (psycopg 3). Hold ONE instance for the app
  lifetime; do not construct per request.
- Set `LANGGRAPH_STRICT_MSGPACK=true` in production so checkpoint deserialization
  does not trust arbitrary msgpack from the DB.
- A `deepagents` agent (`create_deep_agent`) is itself a compiled langgraph
  graph, so it accepts the same `checkpointer=` and `thread_id`.

Finally, expose the runner on a route (e.g. `POST /ai/agents/run`) that calls
`get_agent_runner().run(thread_id, user_input)`.
