const http = require("node:http");
const os = require("node:os");

const PORT = Number(process.env.PORT) || 3000;
const APP_VERSION = process.env.APP_VERSION || "1.0.0";
const IMAGE_TAG = process.env.IMAGE_TAG || "latest";
const REGISTRY = process.env.REGISTRY || "Docker Hub (Multi-Registry Sync)";
const POD_NAME = process.env.HOSTNAME || os.hostname();

// ==========================================
// IN-MEMORY TASK STORAGE
// ==========================================

let tasks = [
  { id: 1, text: "Complete the Node.js CI/CD pipeline", completed: true },
  { id: 2, text: "Configure Helm chart for Kubernetes", completed: true },
  { id: 3, text: "Connect GitHub Actions with Argo CD", completed: false },
  { id: 4, text: "Implement Trivy security scanning", completed: false },
  { id: 5, text: "Deploy the application on Amazon EKS", completed: false }
];

let nextId = 6;

// ==========================================
// HELPER FUNCTIONS
// ==========================================

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";

    req.on("data", chunk => {
      body += chunk;

      if (body.length > 100000) {
        reject(new Error("Request body too large"));
        req.destroy();
      }
    });

    req.on("end", () => {
      try {
        resolve(JSON.parse(body || "{}"));
      } catch {
        reject(new Error("Invalid JSON"));
      }
    });

    req.on("error", reject);
  });
}

function sendJSON(res, status, data) {
  res.writeHead(status, {
    "Content-Type": "application/json",
    "Cache-Control": "no-store"
  });

  res.end(JSON.stringify(data));
}

function validateTask(data) {
  return (
    data &&
    typeof data.text === "string" &&
    data.text.trim().length > 0 &&
    data.text.trim().length <= 500
  );
}

// ==========================================
// HTML TODO DASHBOARD
// ==========================================

const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">

<title>Node.js Todo Taskflow</title>

<style>
* {
  box-sizing: border-box;
}

body {
  margin: 0;
  padding: 35px 18px;
  background: #0b1120;
  color: #f8fafc;
  font-family: system-ui, sans-serif;
}

.container {
  max-width: 850px;
  margin: auto;
}

.header {
  text-align: center;
  margin-bottom: 28px;
}

.badge {
  display: inline-block;
  background: #064e3b;
  color: #6ee7b7;
  padding: 6px 14px;
  border-radius: 30px;
  font-size: 12px;
}

h1 {
  margin: 14px 0 5px;
  font-size: 30px;
}

.subtitle {
  color: #94a3b8;
  font-size: 14px;
}

.env-bar {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 9px;
  margin: 22px 0 30px;
}

.pill {
  background: #1e293b;
  border: 1px solid #334155;
  padding: 7px 12px;
  border-radius: 8px;
  color: #cbd5e1;
  font-size: 11px;
  overflow-wrap: anywhere;
}

.pill b {
  color: #38bdf8;
}

.card {
  background: #1e293b;
  border: 1px solid #334155;
  border-radius: 12px;
  padding: 22px;
  margin-bottom: 20px;
}

.card h2 {
  margin-top: 0;
  font-size: 19px;
}

.task-form {
  display: flex;
  gap: 10px;
}

input {
  min-width: 0;
  flex: 1;
  padding: 12px;
  background: #0f172a;
  border: 1px solid #475569;
  border-radius: 7px;
  color: white;
  outline: none;
}

input:focus {
  border-color: #38bdf8;
}

button {
  border: 0;
  border-radius: 7px;
  padding: 10px 15px;
  cursor: pointer;
  font-weight: 600;
  color: white;
}

button:hover {
  opacity: .85;
}

.primary {
  background: #2563eb;
}

.edit {
  background: #d97706;
}

.delete {
  background: #dc2626;
}

.cancel {
  background: #475569;
}

.task-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 18px;
}

.task-header h2 {
  margin: 0;
}

.progress-text {
  color: #94a3b8;
  font-size: 12px;
}

.progress-track {
  height: 7px;
  background: #334155;
  border-radius: 20px;
  overflow: hidden;
  margin-bottom: 20px;
}

.progress-bar {
  height: 100%;
  width: 0%;
  background: #3b82f6;
  transition: width .3s;
}

.task-list {
  display: flex;
  flex-direction: column;
}

.task {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 3px;
  border-bottom: 1px solid #334155;
}

.task:last-child {
  border-bottom: none;
}

.task-checkbox {
  flex: none;
  width: 17px;
  height: 17px;
  accent-color: #3b82f6;
  cursor: pointer;
}

.task-text {
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;
  font-size: 14px;
}

.task.completed .task-text {
  color: #64748b;
  text-decoration: line-through;
}

.actions {
  display: flex;
  gap: 7px;
}

.actions button {
  padding: 7px 10px;
  font-size: 12px;
}

.empty {
  text-align: center;
  color: #94a3b8;
  padding: 25px 0;
}

.message {
  color: #6ee7b7;
  margin-top: 12px;
  font-size: 13px;
  min-height: 18px;
}

.footer {
  text-align: center;
  color: #64748b;
  font-size: 12px;
  margin-top: 25px;
}

@media (max-width: 550px) {
  .task-form {
    flex-direction: column;
  }

  .task {
    flex-wrap: wrap;
  }

  .actions {
    margin-left: 29px;
  }

  h1 {
    font-size: 25px;
  }
}
</style>
</head>

<body>

<div class="container">

  <header class="header">
    <span class="badge">● GITOPS PIPELINE ACTIVE</span>

    <h1>My Tasks</h1>

    <div class="subtitle">
      Node.js 22 · Docker · GitHub Actions · Amazon EKS · Argo CD
    </div>
  </header>

  <div class="env-bar">
    <div class="pill"><b>POD:</b> ${POD_NAME}</div>
    <div class="pill"><b>VERSION:</b> v${APP_VERSION}</div>
    <div class="pill"><b>SHA TAG:</b> ${IMAGE_TAG.slice(0, 7)}</div>
    <div class="pill"><b>REGISTRY:</b> ${REGISTRY}</div>
  </div>

  <section class="card">
    <h2 id="form-title">Add a New Task</h2>

    <form id="task-form" class="task-form">
      <input
        id="task-input"
        type="text"
        placeholder="Add a new task..."
        maxlength="500"
        required
      >

      <button type="submit" class="primary" id="submit-btn">
        + Add
      </button>

      <button
        type="button"
        class="cancel"
        id="cancel-btn"
        hidden
      >
        Cancel
      </button>
    </form>

    <div class="message" id="message"></div>
  </section>

  <section class="card">

    <div class="task-header">
      <h2>My Tasks</h2>
      <span class="progress-text" id="progress-text">
        0 of 0 completed
      </span>
    </div>

    <div class="progress-track">
      <div class="progress-bar" id="progress-bar"></div>
    </div>

    <div class="task-list" id="task-list"></div>

  </section>

  <div class="footer">
    Powered by Node.js · Deployed using GitHub Actions and Argo CD
  </div>

</div>

<script>
const form = document.getElementById("task-form");
const input = document.getElementById("task-input");
const list = document.getElementById("task-list");
const message = document.getElementById("message");
const submitBtn = document.getElementById("submit-btn");
const cancelBtn = document.getElementById("cancel-btn");

let editingId = null;

// ==========================================
// READ: LOAD ALL TASKS
// ==========================================

async function loadTasks() {
  try {
    const response = await fetch("/api/tasks");
    const tasks = await response.json();

    if (!response.ok) {
      throw new Error("Unable to fetch tasks");
    }

    renderTasks(tasks);

  } catch (error) {
    message.textContent = "Unable to load tasks. Please refresh.";
  }
}

// ==========================================
// RENDER TASKS AND PROGRESS
// ==========================================

function renderTasks(tasks) {
  list.innerHTML = "";

  const total = tasks.length;
  const completed = tasks.filter(task => task.completed).length;

  const percentage = total === 0
    ? 0
    : (completed / total) * 100;

  document.getElementById("progress-text").textContent =
    completed + " of " + total + " completed";

  document.getElementById("progress-bar").style.width =
    percentage + "%";

  if (total === 0) {
    const empty = document.createElement("div");
    empty.className = "empty";
    empty.textContent = "No tasks yet. Add your first task!";
    list.appendChild(empty);
    return;
  }

  tasks.forEach(task => {
    const row = document.createElement("div");
    row.className = task.completed ? "task completed" : "task";

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.className = "task-checkbox";
    checkbox.checked = task.completed;
    checkbox.setAttribute("aria-label", "Mark task completed");

    checkbox.addEventListener("change", () => {
      updateTaskStatus(task.id, checkbox.checked);
    });

    const text = document.createElement("span");
    text.className = "task-text";
    text.textContent = task.text;

    const actions = document.createElement("div");
    actions.className = "actions";

    const editButton = document.createElement("button");
    editButton.className = "edit";
    editButton.textContent = "Edit";

    editButton.addEventListener("click", () => {
      startEditing(task);
    });

    const deleteButton = document.createElement("button");
    deleteButton.className = "delete";
    deleteButton.textContent = "Delete";

    deleteButton.addEventListener("click", () => {
      deleteTask(task.id);
    });

    actions.appendChild(editButton);
    actions.appendChild(deleteButton);

    row.appendChild(checkbox);
    row.appendChild(text);
    row.appendChild(actions);

    list.appendChild(row);
  });
}

// ==========================================
// CREATE AND UPDATE TASK
// ==========================================

form.addEventListener("submit", async event => {
  event.preventDefault();

  const text = input.value.trim();

  if (!text) {
    message.textContent = "Please enter a task.";
    return;
  }

  const url = editingId
    ? "/api/tasks/" + editingId
    : "/api/tasks";

  const method = editingId ? "PUT" : "POST";

  try {
    const response = await fetch(url, {
      method,
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ text })
    });

    const result = await response.json();

    if (!response.ok) {
      message.textContent = result.error || "Operation failed.";
      return;
    }

    message.textContent = editingId
      ? "Task updated successfully!"
      : "Task added successfully!";

    resetForm();
    await loadTasks();

  } catch (error) {
    message.textContent = "Server error. Please try again.";
  }
});

// ==========================================
// EDIT TASK
// ==========================================

function startEditing(task) {
  editingId = task.id;
  input.value = task.text;

  document.getElementById("form-title").textContent = "Update Task";
  submitBtn.textContent = "Update Task";
  cancelBtn.hidden = false;

  input.focus();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

// ==========================================
// UPDATE TASK COMPLETION STATUS
// ==========================================

async function updateTaskStatus(id, completed) {
  try {
    const response = await fetch("/api/tasks/" + id, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ completed })
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.error || "Unable to update task");
    }

    message.textContent = completed
      ? "Task marked as completed!"
      : "Task marked as pending!";

    await loadTasks();

  } catch (error) {
    message.textContent = error.message;
    await loadTasks();
  }
}

// ==========================================
// DELETE TASK
// ==========================================

async function deleteTask(id) {
  if (!confirm("Are you sure you want to delete this task?")) {
    return;
  }

  try {
    const response = await fetch("/api/tasks/" + id, {
      method: "DELETE"
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.error || "Unable to delete task");
    }

    message.textContent = "Task deleted successfully!";

    if (editingId === id) {
      resetForm();
    }

    await loadTasks();

  } catch (error) {
    message.textContent = error.message;
  }
}

// ==========================================
// RESET FORM
// ==========================================

function resetForm() {
  form.reset();
  editingId = null;

  document.getElementById("form-title").textContent =
    "Add a New Task";

  submitBtn.textContent = "+ Add";
  cancelBtn.hidden = true;
}

cancelBtn.addEventListener("click", resetForm);

// Load tasks when dashboard opens
loadTasks();
</script>

</body>
</html>`;

// ==========================================
// HTTP SERVER AND TASK API
// ==========================================

function createServer() {
  return http.createServer(async (req, res) => {
    const pathname = new URL(req.url, "http://localhost").pathname;

    try {

      // HEALTH CHECK
      if (pathname === "/health" && req.method === "GET") {
        return sendJSON(res, 200, {
          status: "ok",
          app: "gitaction-node",
          pod: POD_NAME,
          version: APP_VERSION,
          tag: IMAGE_TAG,
          registry: REGISTRY
        });
      }

      // READ ALL TASKS
      if (pathname === "/api/tasks" && req.method === "GET") {
        return sendJSON(res, 200, tasks);
      }

      // CREATE TASK
      if (pathname === "/api/tasks" && req.method === "POST") {
        const data = await readBody(req);

        if (!validateTask(data)) {
          return sendJSON(res, 400, {
            error: "A valid task sentence is required (maximum 500 characters)."
          });
        }

        const task = {
          id: nextId++,
          text: data.text.trim(),
          completed: false
        };

        tasks.push(task);

        return sendJSON(res, 201, task);
      }

      // TASK ROUTES BY ID
      const match = pathname.match(/^\/api\/tasks\/(\d+)$/);

      if (match) {
        const id = Number(match[1]);

        const index = tasks.findIndex(task => task.id === id);

        // READ SINGLE TASK
        if (req.method === "GET") {
          if (index === -1) {
            return sendJSON(res, 404, {
              error: "Task not found."
            });
          }

          return sendJSON(res, 200, tasks[index]);
        }

        // UPDATE TASK TEXT
        if (req.method === "PUT") {
          if (index === -1) {
            return sendJSON(res, 404, {
              error: "Task not found."
            });
          }

          const data = await readBody(req);

          if (!validateTask(data)) {
            return sendJSON(res, 400, {
              error: "A valid task sentence is required."
            });
          }

          tasks[index].text = data.text.trim();

          return sendJSON(res, 200, tasks[index]);
        }

        // UPDATE COMPLETION STATUS
        if (req.method === "PATCH") {
          if (index === -1) {
            return sendJSON(res, 404, {
              error: "Task not found."
            });
          }

          const data = await readBody(req);

          if (typeof data.completed !== "boolean") {
            return sendJSON(res, 400, {
              error: "Completed must be true or false."
            });
          }

          tasks[index].completed = data.completed;

          return sendJSON(res, 200, tasks[index]);
        }

        // DELETE TASK
        if (req.method === "DELETE") {
          if (index === -1) {
            return sendJSON(res, 404, {
              error: "Task not found."
            });
          }

          tasks.splice(index, 1);

          return sendJSON(res, 200, {
            message: "Task deleted successfully."
          });
        }
      }

      // MAIN DASHBOARD
      if (pathname === "/" && req.method === "GET") {
        res.writeHead(200, {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "no-store"
        });

        return res.end(html);
      }

      // ROUTE NOT FOUND
      return sendJSON(res, 404, {
        error: "Route not found."
      });

    } catch (error) {
      const status =
        error.message === "Invalid JSON" ||
          error.message === "Request body too large"
          ? 400
          : 500;

      return sendJSON(res, status, {
        error: error.message || "Internal server error."
      });
    }
  });
}

// ==========================================
// START SERVER
// ==========================================

if (require.main === module) {
  const server = createServer();

  server.listen(PORT, "0.0.0.0", () => {
    console.log(
      `gitaction-node v${APP_VERSION} running on port ${PORT} (${POD_NAME})`
    );
  });
}

module.exports = { createServer };
