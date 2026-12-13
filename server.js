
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
  {
    id: 1,
    title: "Review project proposal",
    completed: true,
    dueDate: "Today",
    priority: "Low"
  },
  {
    id: 2,
    title: "Reply to client emails",
    completed: true,
    dueDate: "Today",
    priority: "Medium"
  },
  {
    id: 3,
    title: "Update design system documentation",
    completed: true,
    dueDate: "Yesterday",
    priority: "High"
  },
  {
    id: 4,
    title: "Prepare presentation slides for team meeting",
    completed: false,
    dueDate: "Tomorrow",
    priority: "High"
  },
  {
    id: 5,
    title: "Schedule weekly sync with marketing",
    completed: false,
    dueDate: "Dec 15",
    priority: "Medium"
  }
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
  const validPriorities = ["Low", "Medium", "High"];

  return (
    data &&
    typeof data.title === "string" &&
    data.title.trim().length > 0 &&
    data.title.trim().length <= 200 &&
    typeof data.completed === "boolean" &&
    typeof data.dueDate === "string" &&
    data.dueDate.trim().length > 0 &&
    validPriorities.includes(data.priority)
  );
}

// ==========================================
// HTML DASHBOARD
// ==========================================

const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">

<title>My Tasks | Taskflow</title>

<style>
* {
  box-sizing: border-box;
}

body {
  margin: 0;
  min-height: 100vh;
  padding: 35px 18px;
  background: #f1f5f9;
  color: #1e293b;
  font-family: Arial, Helvetica, sans-serif;
}

.container {
  max-width: 780px;
  margin: 35px auto;
}

.dashboard {
  background: #ffffff;
  padding: 28px 22px;
  border-radius: 15px;
  box-shadow: 0 12px 35px rgba(15, 23, 42, 0.10);
}

.header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 15px;
  margin-bottom: 25px;
}

h1 {
  margin: 0;
  font-size: 25px;
  color: #111827;
}

.progress-area {
  min-width: 170px;
  text-align: right;
}

.progress-text {
  font-size: 13px;
  color: #64748b;
  margin-bottom: 7px;
}

.progress-track {
  height: 7px;
  background: #e2e8f0;
  border-radius: 20px;
  overflow: hidden;
}

.progress-bar {
  height: 100%;
  width: 0;
  background: #3b82f6;
  border-radius: 20px;
  transition: width 0.3s ease;
}

.environment {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
  margin-bottom: 22px;
}

.env-pill {
  background: #f1f5f9;
  color: #475569;
  padding: 6px 9px;
  border-radius: 6px;
  font-size: 10px;
}

.env-pill b {
  color: #0284c7;
}

.add-form {
  display: flex;
  gap: 12px;
  margin-bottom: 12px;
}

.task-input {
  flex: 1;
  min-width: 0;
  padding: 12px;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  font-size: 14px;
  outline: none;
}

.task-input:focus {
  border-color: #3b82f6;
  box-shadow: 0 0 0 2px rgba(59, 130, 246, 0.12);
}

.add-button {
  background: #2563eb;
  color: white;
  border: none;
  border-radius: 8px;
  padding: 0 20px;
  font-size: 14px;
  cursor: pointer;
  white-space: nowrap;
}

.add-button:hover {
  background: #1d4ed8;
}

.options {
  display: flex;
  gap: 10px;
  margin-bottom: 25px;
}

.options select,
.options input {
  padding: 8px;
  border: 1px solid #cbd5e1;
  border-radius: 7px;
  color: #475569;
  background: white;
  font-size: 12px;
}

.section-title {
  font-size: 17px;
  margin: 0 0 12px;
}

.task-list {
  list-style: none;
  padding: 0;
  margin: 0;
}

.task-item {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 50px;
  padding: 11px 5px;
  border-bottom: 1px solid #e5e7eb;
}

.task-item:last-child {
  border-bottom: none;
}

.task-check {
  width: 17px;
  height: 17px;
  flex-shrink: 0;
  cursor: pointer;
  accent-color: #2563eb;
}

.task-title {
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;
  font-size: 13px;
  color: #334155;
}

.task-title.completed {
  text-decoration: line-through;
  color: #94a3b8;
}

.task-meta {
  display: flex;
  align-items: center;
  gap: 7px;
  flex-shrink: 0;
}

.due-date {
  background: #f1f5f9;
  color: #475569;
  padding: 5px 7px;
  border-radius: 5px;
  font-size: 11px;
  white-space: nowrap;
}

.priority {
  padding: 5px 8px;
  border-radius: 5px;
  font-size: 11px;
  white-space: nowrap;
}

.priority.Low {
  background: #e2e8f0;
  color: #475569;
}

.priority.Medium {
  background: #fef3c7;
  color: #92400e;
}

.priority.High {
  background: #fee2e2;
  color: #b91c1c;
}

.action-button {
  border: none;
  background: transparent;
  color: #64748b;
  cursor: pointer;
  font-size: 17px;
  padding: 4px;
}

.action-button:hover {
  color: #2563eb;
}

.delete-button:hover {
  color: #dc2626;
}

.empty {
  text-align: center;
  color: #94a3b8;
  padding: 35px 10px;
  font-size: 13px;
}

.message {
  min-height: 18px;
  margin: 10px 0;
  font-size: 12px;
  color: #059669;
}

.footer {
  text-align: center;
  margin-top: 22px;
  color: #94a3b8;
  font-size: 11px;
}

@media (max-width: 600px) {
  .container {
    margin: 10px auto;
  }

  .dashboard {
    padding: 20px 13px;
  }

  .header {
    align-items: flex-start;
    flex-direction: column;
  }

  .progress-area {
    width: 100%;
    text-align: left;
  }

  .add-form {
    flex-direction: column;
  }

  .add-button {
    padding: 12px;
  }

  .task-item {
    flex-wrap: wrap;
  }

  .task-title {
    flex-basis: calc(100% - 35px);
  }

  .task-meta {
    margin-left: 27px;
  }
}
</style>
</head>

<body>

<div class="container">

  <main class="dashboard">

    <header class="header">
      <h1>My Tasks</h1>

      <div class="progress-area">
        <div class="progress-text" id="progress-text">
          0 of 0 completed
        </div>

        <div class="progress-track">
          <div class="progress-bar" id="progress-bar"></div>
        </div>
      </div>
    </header>

    <div class="environment">
      <div class="env-pill"><b>POD:</b> ${POD_NAME}</div>
      <div class="env-pill"><b>VERSION:</b> v${APP_VERSION}</div>
      <div class="env-pill"><b>SHA:</b> ${IMAGE_TAG.slice(0, 7)}</div>
      <div class="env-pill"><b>REGISTRY:</b> ${REGISTRY}</div>
    </div>

    <form class="add-form" id="task-form">
      <input
        class="task-input"
        id="task-input"
        type="text"
        maxlength="200"
        placeholder="Add a new task..."
        autocomplete="off"
        required
      >

      <button class="add-button" type="submit" id="submit-button">
        + Add
      </button>
    </form>

    <div class="options">
      <input type="date" id="due-date" aria-label="Due date">

      <select id="priority" aria-label="Task priority">
        <option value="Low">Low priority</option>
        <option value="Medium" selected>Medium priority</option>
        <option value="High">High priority</option>
      </select>
    </div>

    <div class="message" id="message"></div>

    <h2 class="section-title">Your Tasks</h2>

    <ul class="task-list" id="task-list"></ul>

    <div class="footer">
      Taskflow · Node.js · Docker · Kubernetes · GitOps
    </div>

  </main>

</div>

<script>
const form = document.getElementById("task-form");
const taskInput = document.getElementById("task-input");
const taskList = document.getElementById("task-list");
const dueDateInput = document.getElementById("due-date");
const priorityInput = document.getElementById("priority");
const submitButton = document.getElementById("submit-button");
const message = document.getElementById("message");

let editingId = null;

// ==========================================
// DATE HELPERS
// ==========================================

function getToday() {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return year + "-" + month + "-" + day;
}

function formatDate(dateValue) {
  if (dateValue === "Today" || dateValue === "Yesterday" ||
      dateValue === "Tomorrow") {
    return dateValue;
  }

  const date = new Date(dateValue + "T00:00:00");

  if (Number.isNaN(date.getTime())) {
    return dateValue;
  }

  const today = new Date(getToday() + "T00:00:00");
  const difference = Math.round(
    (date.getTime() - today.getTime()) / 86400000
  );

  if (difference === 0) return "Today";
  if (difference === -1) return "Yesterday";
  if (difference === 1) return "Tomorrow";

  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric"
  });
}

dueDateInput.value = getToday();

// ==========================================
// MESSAGE
// ==========================================

function showMessage(text, isError) {
  message.textContent = text;
  message.style.color = isError ? "#dc2626" : "#059669";
}

// ==========================================
// API REQUEST HELPER
// ==========================================

async function apiRequest(url, options) {
  const response = await fetch(url, options || {});
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || "Request failed");
  }

  return data;
}

// ==========================================
// READ ALL TASKS
// ==========================================

async function loadTasks() {
  try {
    const data = await apiRequest("/api/tasks");

    renderTasks(data);
    updateProgress(data);

  } catch (error) {
    showMessage(error.message, true);
  }
}

// ==========================================
// RENDER TASKS
// ==========================================

function renderTasks(tasks) {
  taskList.innerHTML = "";

  if (tasks.length === 0) {
    const empty = document.createElement("li");
    empty.className = "empty";
    empty.textContent = "No tasks yet. Add your first task!";
    taskList.appendChild(empty);
    return;
  }

  tasks.forEach(task => {
    const item = document.createElement("li");
    item.className = "task-item";

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.className = "task-check";
    checkbox.checked = task.completed;
    checkbox.setAttribute("aria-label", "Mark task completed");

    checkbox.addEventListener("change", () => {
      toggleTask(task);
    });

    const title = document.createElement("span");
    title.className = "task-title";
    title.textContent = task.title;

    if (task.completed) {
      title.classList.add("completed");
    }

    const meta = document.createElement("div");
    meta.className = "task-meta";

    const dueDate = document.createElement("span");
    dueDate.className = "due-date";
    dueDate.textContent = "▦ Due: " + formatDate(task.dueDate);

    const priority = document.createElement("span");
    priority.className = "priority " + task.priority;
    priority.textContent = task.priority;

    const editButton = document.createElement("button");
    editButton.className = "action-button";
    editButton.textContent = "✎";
    editButton.title = "Edit task";
    editButton.setAttribute("aria-label", "Edit task");

    editButton.addEventListener("click", () => {
      editTask(task);
    });

    const deleteButton = document.createElement("button");
    deleteButton.className = "action-button delete-button";
    deleteButton.textContent = "♧";
    deleteButton.title = "Delete task";
    deleteButton.setAttribute("aria-label", "Delete task");

    deleteButton.addEventListener("click", () => {
      deleteTask(task.id);
    });

    meta.appendChild(dueDate);
    meta.appendChild(priority);
    meta.appendChild(editButton);
    meta.appendChild(deleteButton);

    item.appendChild(checkbox);
    item.appendChild(title);
    item.appendChild(meta);

    taskList.appendChild(item);
  });
}

// ==========================================
// PROGRESS BAR
// ==========================================

function updateProgress(tasks) {
  const total = tasks.length;
  const completed = tasks.filter(task => task.completed).length;

  const percentage = total === 0
    ? 0
    : (completed / total) * 100;

  document.getElementById("progress-text").textContent =
    completed + " of " + total + " completed";

  document.getElementById("progress-bar").style.width =
    percentage + "%";
}

// ==========================================
// CREATE TASK
// ==========================================

form.addEventListener("submit", async event => {
  event.preventDefault();

  const task = {
    title: taskInput.value.trim(),
    completed: false,
    dueDate: dueDateInput.value,
    priority: priorityInput.value
  };

  if (!task.title) {
    showMessage("Please enter a task.", true);
    return;
  }

  if (!task.dueDate) {
    showMessage("Please select a due date.", true);
    return;
  }

  try {
    if (editingId !== null) {
      await apiRequest("/api/tasks/" + editingId, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          ...task,
          completed: currentEditingCompleted
        })
      });

      showMessage("Task updated successfully!", false);

    } else {
      await apiRequest("/api/tasks", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(task)
      });

      showMessage("Task added successfully!", false);
    }

    resetForm();
    await loadTasks();

  } catch (error) {
    showMessage(error.message, true);
  }
});

let currentEditingCompleted = false;

// ==========================================
// EDIT TASK
// ==========================================

function editTask(task) {
  editingId = task.id;
  currentEditingCompleted = task.completed;

  taskInput.value = task.title;

  
dueDateInput.value = /^\\d{4}-\\d{2}-\\d{2}$/.test(task.dueDate)
    ? task.dueDate
    : getToday();

  priorityInput.value = task.priority;

  submitButton.textContent = "Update";

  showMessage("Editing task #" + task.id, false);

  taskInput.focus();
  window.scrollTo({
    top: 0,
    behavior: "smooth"
  });
}

// ==========================================
// TOGGLE TASK COMPLETION
// ==========================================

async function toggleTask(task) {
  try {
    await apiRequest("/api/tasks/" + task.id, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        ...task,
        completed: !task.completed
      })
    });

    await loadTasks();

  } catch (error) {
    showMessage(error.message, true);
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
    await apiRequest("/api/tasks/" + id, {
      method: "DELETE"
    });

    if (editingId === id) {
      resetForm();
    }

    showMessage("Task deleted successfully!", false);

    await loadTasks();

  } catch (error) {
    showMessage(error.message, true);
  }
}

// ==========================================
// RESET FORM
// ==========================================

function resetForm() {
  form.reset();

  editingId = null;
  currentEditingCompleted = false;

  dueDateInput.value = getToday();
  priorityInput.value = "Medium";

  submitButton.textContent = "+ Add";
}

// ==========================================
// INITIAL LOAD
// ==========================================

loadTasks();
</script>

</body>
</html>`;

// ==========================================
// HTTP SERVER AND REST API
// ==========================================

function createServer() {
  return http.createServer(async (req, res) => {
    const pathname = new URL(
      req.url || "/",
      "http://localhost"
    ).pathname;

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
            error: "Valid task title, due date and priority are required."
          });
        }

        const task = {
          id: nextId++,
          title: data.title.trim(),
          completed: false,
          dueDate: data.dueDate,
          priority: data.priority
        };

        tasks.push(task);

        return sendJSON(res, 201, task);
      }

      // TASK-SPECIFIC ROUTES
      const taskPrefix = "/api/tasks/";
      const taskIdText = pathname.startsWith(taskPrefix)
        ? pathname.slice(taskPrefix.length)
        : "";

      if (taskIdText && /^[0-9]+$/.test(taskIdText)) {
        const id = Number(taskIdText);
        const index = tasks.findIndex(task => task.id === id);

        // FIND TASK
        if (req.method === "GET") {
          if (index === -1) {
            return sendJSON(res, 404, {
              error: "Task not found."
            });
          }

          return sendJSON(res, 200, tasks[index]);
        }

        // UPDATE TASK
        if (req.method === "PUT") {
          if (index === -1) {
            return sendJSON(res, 404, {
              error: "Task not found."
            });
          }

          const data = await readBody(req);

          if (!validateTask(data)) {
            return sendJSON(res, 400, {
              error: "Valid task title, due date and priority are required."
            });
          }

          tasks[index] = {
            id,
            title: data.title.trim(),
            completed: data.completed,
            dueDate: data.dueDate,
            priority: data.priority
          };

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

      if (!res.headersSent && !res.destroyed) {
        return sendJSON(res, status, {
          error: error.message || "Internal server error."
        });
      }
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
