
const http = require("node:http");
const os = require("node:os");

const PORT = Number(process.env.PORT) || 3000;
const APP_VERSION = process.env.APP_VERSION || "1.0.0";
const IMAGE_TAG = process.env.IMAGE_TAG || "latest";
const REGISTRY = process.env.REGISTRY || "Docker Hub (Multi-Registry Sync)";
const POD_NAME = process.env.HOSTNAME || os.hostname();

// ==========================================
// IN-MEMORY STUDENT STORAGE
// ==========================================

let students = [
  { id: 1, name: "Rahul Sharma", email: "rahul@gmail.com", course: "BCA" },
  { id: 2, name: "Priya Patil", email: "priya@gmail.com", course: "BBA" },
  { id: 3, name: "Amit Verma", email: "amit@gmail.com", course: "BCA" }
];

let nextId = 4;

// ==========================================
// HELPER FUNCTIONS
// ==========================================

// Read request body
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

// Send JSON response
function sendJSON(res, status, data) {
  res.writeHead(status, {
    "Content-Type": "application/json"
  });

  res.end(JSON.stringify(data));
}

// Validate student data
function validateStudent(data) {
  return (
    data &&
    typeof data.name === "string" &&
    typeof data.email === "string" &&
    typeof data.course === "string" &&
    data.name.trim() &&
    data.email.trim() &&
    data.course.trim()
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

<title>Student Management System</title>

<style>
* {
  box-sizing: border-box;
}

body {
  margin: 0;
  padding: 30px 18px;
  background: #0b1120;
  color: #f8fafc;
  font-family: system-ui, sans-serif;
}

.container {
  max-width: 1000px;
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
}

.subtitle {
  color: #94a3b8;
  font-size: 14px;
}

.env-bar {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 10px;
  margin: 22px 0 30px;
}

.pill {
  background: #1e293b;
  border: 1px solid #334155;
  padding: 7px 12px;
  border-radius: 8px;
  color: #cbd5e1;
  font-size: 12px;
}

.pill b {
  color: #38bdf8;
}

.card {
  background: #1e293b;
  border: 1px solid #334155;
  border-radius: 12px;
  padding: 22px;
  margin-bottom: 22px;
}

.card h2 {
  margin-top: 0;
  font-size: 19px;
}

.form-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 14px;
}

input {
  width: 100%;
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

.primary {
  background: #2563eb;
}

.edit {
  background: #d97706;
}

.delete {
  background: #dc2626;
}

button:hover {
  opacity: .85;
}

.actions {
  display: flex;
  gap: 8px;
}

.table-wrapper {
  overflow-x: auto;
}

table {
  width: 100%;
  border-collapse: collapse;
  min-width: 550px;
}

th, td {
  text-align: left;
  padding: 14px 12px;
  border-bottom: 1px solid #334155;
  font-size: 13px;
}

th {
  color: #38bdf8;
}

.empty {
  color: #94a3b8;
  text-align: center;
  padding: 25px;
}

.message {
  color: #6ee7b7;
  margin-top: 12px;
  font-size: 13px;
}

.footer {
  text-align: center;
  color: #64748b;
  font-size: 12px;
  margin-top: 25px;
}
</style>
</head>

<body>

<div class="container">

  <header class="header">
    <span class="badge">● GITOPS PIPELINE ACTIVE</span>
    <h1>Student Management System</h1>

    <div class="subtitle">
      Node.js 22 · Docker · GitHub Actions · AWS EC2
    </div>
  </header>

  <div class="env-bar">
    <div class="pill"><b>POD:</b> ${POD_NAME}</div>
    <div class="pill"><b>VERSION:</b> v${APP_VERSION}</div>
    <div class="pill"><b>SHA TAG:</b> ${IMAGE_TAG.slice(0, 7)}</div>
    <div class="pill"><b>REGISTRY:</b> ${REGISTRY}</div>
  </div>

  <section class="card">
    <h2 id="form-title">Add New Student</h2>

    <form id="student-form">
      <div class="form-grid">
        <input id="name" placeholder="Student Name" required>

        <input
          id="email"
          type="email"
          placeholder="Email Address"
          required
        >

        <input
          id="course"
          placeholder="Course (e.g. BCA)"
          required
        >

        <button type="submit" class="primary" id="submit-btn">
          Add Student
        </button>
      </div>
    </form>

    <div class="message" id="message"></div>
  </section>

  <section class="card">
    <h2>Student Records</h2>

    <div class="table-wrapper">
      <table>
        <thead>
          <tr>
            <th>ID</th>
            <th>Name</th>
            <th>Email</th>
            <th>Course</th>
            <th>Actions</th>
          </tr>
        </thead>

        <tbody id="student-list"></tbody>
      </table>
    </div>
  </section>

  <div class="footer">
    Powered by Node.js · Deployed using GitHub Actions CI/CD
  </div>

</div>

<script>
const form = document.getElementById("student-form");
const list = document.getElementById("student-list");
const message = document.getElementById("message");

let editingId = null;

// ==========================================
// READ: GET ALL STUDENTS
// ==========================================

async function loadStudents() {
  try {
    const response = await fetch("/api/students");
    const data = await response.json();

    if (!response.ok) {
      throw new Error("Unable to fetch students");
    }

    list.innerHTML = "";

    if (data.length === 0) {
      const row = document.createElement("tr");
      const cell = document.createElement("td");

      cell.colSpan = 5;
      cell.className = "empty";
      cell.textContent = "No students found.";

      row.appendChild(cell);
      list.appendChild(row);

      return;
    }

    data.forEach(student => {
      const row = document.createElement("tr");

      const values = [
        student.id,
        student.name,
        student.email,
        student.course
      ];

      values.forEach(value => {
        const cell = document.createElement("td");
        cell.textContent = value;
        row.appendChild(cell);
      });

      const actionCell = document.createElement("td");
      const actions = document.createElement("div");

      actions.className = "actions";

      const editButton = document.createElement("button");
      editButton.className = "edit";
      editButton.textContent = "Edit";
      editButton.dataset.action = "edit";
      editButton.dataset.id = student.id;

      const deleteButton = document.createElement("button");
      deleteButton.className = "delete";
      deleteButton.textContent = "Delete";
      deleteButton.dataset.action = "delete";
      deleteButton.dataset.id = student.id;

      actions.appendChild(editButton);
      actions.appendChild(deleteButton);

      actionCell.appendChild(actions);
      row.appendChild(actionCell);

      list.appendChild(row);
    });

  } catch (error) {
    message.textContent = "Unable to load students.";
  }
}

// ==========================================
// CREATE AND UPDATE STUDENT
// ==========================================

form.addEventListener("submit", async event => {
  event.preventDefault();

  const student = {
    name: document.getElementById("name").value.trim(),
    email: document.getElementById("email").value.trim(),
    course: document.getElementById("course").value.trim()
  };

  if (!student.name || !student.email || !student.course) {
    message.textContent = "Please fill in all fields.";
    return;
  }

  const url = editingId
    ? "/api/students/" + editingId
    : "/api/students";

  const method = editingId ? "PUT" : "POST";

  try {
    const response = await fetch(url, {
      method,
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(student)
    });

    const result = await response.json();

    if (!response.ok) {
      message.textContent = result.error || "Operation failed.";
      return;
    }

    message.textContent = editingId
      ? "Student updated successfully!"
      : "Student added successfully!";

    resetForm();
    await loadStudents();

  } catch (error) {
    message.textContent = "Server error. Please try again.";
  }
});

// ==========================================
// EDIT AND DELETE STUDENT
// ==========================================

list.addEventListener("click", async event => {
  const button = event.target.closest("button[data-action]");

  if (!button) {
    return;
  }

  const id = Number(button.dataset.id);
  const action = button.dataset.action;

  try {

    // EDIT STUDENT
    if (action === "edit") {
      const response = await fetch("/api/students/" + id);
      const student = await response.json();

      if (!response.ok) {
        message.textContent = student.error;
        return;
      }

      document.getElementById("name").value = student.name;
      document.getElementById("email").value = student.email;
      document.getElementById("course").value = student.course;

      editingId = id;

      document.getElementById("form-title").textContent =
        "Update Student";

      document.getElementById("submit-btn").textContent =
        "Update Student";

      window.scrollTo({
        top: 0,
        behavior: "smooth"
      });
    }

    // DELETE STUDENT
    if (action === "delete") {
      if (!confirm("Are you sure you want to delete this student?")) {
        return;
      }

      const response = await fetch("/api/students/" + id, {
        method: "DELETE"
      });

      const result = await response.json();

      if (!response.ok) {
        message.textContent = result.error;
        return;
      }

      message.textContent = result.message;

      if (editingId === id) {
        resetForm();
      }

      await loadStudents();
    }

  } catch (error) {
    message.textContent = "Server error. Please try again.";
  }
});

// ==========================================
// RESET FORM
// ==========================================

function resetForm() {
  form.reset();
  editingId = null;

  document.getElementById("form-title").textContent =
    "Add New Student";

  document.getElementById("submit-btn").textContent =
    "Add Student";
}

// Load students when page opens
loadStudents();
</script>

</body>
</html>`;

// ==========================================
// HTTP SERVER AND CRUD API
// ==========================================

function createServer() {
  return http.createServer(async (req, res) => {
    const pathname = (req.url || "/").split("?")[0];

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

      // READ ALL STUDENTS
      if (pathname === "/api/students" && req.method === "GET") {
        return sendJSON(res, 200, students);
      }

      // CREATE STUDENT
      if (pathname === "/api/students" && req.method === "POST") {
        const data = await readBody(req);

        if (!validateStudent(data)) {
          return sendJSON(res, 400, {
            error: "Name, email and course are required."
          });
        }

        const student = {
          id: nextId++,
          name: data.name.trim(),
          email: data.email.trim(),
          course: data.course.trim()
        };

        students.push(student);

        return sendJSON(res, 201, student);
      }

      // FIND STUDENT BY ID
      const match = pathname.match(/^\/api\/students\/(\d+)$/);

      if (match) {
        const id = Number(match[1]);

        const index = students.findIndex(
          student => student.id === id
        );

        // READ SINGLE STUDENT
        if (req.method === "GET") {
          if (index === -1) {
            return sendJSON(res, 404, {
              error: "Student not found."
            });
          }

          return sendJSON(res, 200, students[index]);
        }

        // UPDATE STUDENT
        if (req.method === "PUT") {
          if (index === -1) {
            return sendJSON(res, 404, {
              error: "Student not found."
            });
          }

          const data = await readBody(req);

          if (!validateStudent(data)) {
            return sendJSON(res, 400, {
              error: "Name, email and course are required."
            });
          }

          students[index] = {
            id,
            name: data.name.trim(),
            email: data.email.trim(),
            course: data.course.trim()
          };

          return sendJSON(res, 200, students[index]);
        }

        // DELETE STUDENT
        if (req.method === "DELETE") {
          if (index === -1) {
            return sendJSON(res, 404, {
              error: "Student not found."
            });
          }

          students.splice(index, 1);

          return sendJSON(res, 200, {
            message: "Student deleted successfully."
          });
        }
      }

      // MAIN DASHBOARD
      if (pathname === "/" && req.method === "GET") {
        res.writeHead(200, {
          "Content-Type": "text/html; charset=utf-8"
        });

        return res.end(html);
      }

      // ROUTE NOT FOUND
      return sendJSON(res, 404, {
        error: "Route not found."
      });

    } catch (error) {
      const status = error.message === "Invalid JSON" ||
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
