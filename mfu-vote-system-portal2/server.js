import express from "express";
import mysql from "mysql2/promise";
import bcrypt from "bcryptjs";
import dotenv from "dotenv";
import path from "path";
import { createServer as createViteServer } from "vite";

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ limit: '10mb', extended: true }));

// Request Logging Middleware
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} - ${req.method} ${req.url}`);
  next();
});

// MySQL Connection Pool
const pool = mysql.createPool({
  host: process.env.DB_HOST || "localhost",
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME || "mfu_vote",
  port: parseInt(process.env.DB_PORT || "3306"),
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  connectTimeout: 10000
});

// Initialize Database Tables
async function initDB() {
  try {
    const connection = await pool.getConnection();
    console.log("Connected to MySQL database");

    await connection.execute(`
      CREATE TABLE IF NOT EXISTS registration_keys (
        id VARCHAR(255) PRIMARY KEY,
        code VARCHAR(50) UNIQUE NOT NULL,
        type ENUM('Voter', 'Candidate') NOT NULL,
        used BOOLEAN DEFAULT FALSE,
        used_by VARCHAR(255),
        used_at DATETIME,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Check if 'type' column exists (in case table was created by older version)
    const [cols] = await connection.execute("SHOW COLUMNS FROM registration_keys");
    const colNames = cols.map(c => c.Field);
    
    if (!colNames.includes('type')) {
      console.log("Adding 'type' column to registration_keys table...");
      await connection.execute("ALTER TABLE registration_keys ADD COLUMN type ENUM('Voter', 'Candidate') NOT NULL AFTER code");
    }
    if (!colNames.includes('used')) {
      await connection.execute("ALTER TABLE registration_keys ADD COLUMN used BOOLEAN DEFAULT FALSE AFTER type");
    }
    if (!colNames.includes('used_by')) {
      await connection.execute("ALTER TABLE registration_keys ADD COLUMN used_by VARCHAR(255) AFTER used");
    }
    if (!colNames.includes('used_at')) {
      await connection.execute("ALTER TABLE registration_keys ADD COLUMN used_at DATETIME AFTER used_by");
    }
    if (!colNames.includes('created_at')) {
      await connection.execute("ALTER TABLE registration_keys ADD COLUMN created_at DATETIME DEFAULT CURRENT_TIMESTAMP AFTER used_at");
    }

    await connection.execute(`
      CREATE TABLE IF NOT EXISTS users (
        id VARCHAR(255) PRIMARY KEY,
        username VARCHAR(255) UNIQUE NOT NULL,
        name VARCHAR(255) NOT NULL,
        password VARCHAR(255) NOT NULL,
        type ENUM('Admin', 'Voter', 'Candidate') NOT NULL,
        status ENUM('Active', 'Inactive') DEFAULT 'Active',
        citizen_id VARCHAR(20),
        laser_id VARCHAR(20),
        registered_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Check if columns exist in users table
    const [userCols] = await connection.execute("SHOW COLUMNS FROM users");
    const userColNames = userCols.map(c => c.Field);
    
    if (!userColNames.includes('status')) {
      await connection.execute("ALTER TABLE users ADD COLUMN status ENUM('Active', 'Inactive') DEFAULT 'Active' AFTER type");
    }
    if (!userColNames.includes('citizen_id')) {
      await connection.execute("ALTER TABLE users ADD COLUMN citizen_id VARCHAR(20) AFTER status");
    }
    if (!userColNames.includes('laser_id')) {
      await connection.execute("ALTER TABLE users ADD COLUMN laser_id VARCHAR(20) AFTER citizen_id");
    }
    if (!userColNames.includes('registered_at')) {
      await connection.execute("ALTER TABLE users ADD COLUMN registered_at DATETIME DEFAULT CURRENT_TIMESTAMP AFTER laser_id");
    }

    await connection.execute(`
      CREATE TABLE IF NOT EXISTS candidate_profiles (
        user_id VARCHAR(255) PRIMARY KEY,
        party_name VARCHAR(255),
        faculty VARCHAR(255),
        policy TEXT,
        profile_image LONGTEXT,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      ) ENGINE=InnoDB
    `);
    
    await connection.execute(`
      CREATE TABLE IF NOT EXISTS candidate_experiences (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id VARCHAR(255) NOT NULL,
        title VARCHAR(255) NOT NULL,
        description TEXT,
        image_url LONGTEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      ) ENGINE=InnoDB
    `);

    await connection.execute(`
      CREATE TABLE IF NOT EXISTS votes (
        id INT AUTO_INCREMENT PRIMARY KEY,
        voter_id VARCHAR(255) NOT NULL,
        candidate_id VARCHAR(255) NOT NULL,
        voted_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        UNIQUE KEY unique_vote (voter_id),
        FOREIGN KEY (voter_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (candidate_id) REFERENCES users(id) ON DELETE CASCADE
      ) ENGINE=InnoDB
    `);

    connection.release();
    console.log("Database tables initialized");
  } catch (error) {
    console.error("Database initialization failed:", error.message);
    process.exit(1); // Exit if DB connection fails in strict mode
  }
}

initDB();

// --- API Routes ---

// Health Check
app.get("/api/health", async (req, res) => {
  try {
    await pool.execute("SELECT 1");
    res.json({ status: "ok", database: "connected" });
  } catch (e) {
    res.status(500).json({ status: "error", database: "disconnected", message: e.message });
  }
});

// Verify Registration Key
app.post("/api/auth/verify-key", async (req, res) => {
  const { code } = req.body;
  if (!code) return res.status(400).json({ message: "Code is required" });
  const upperCode = code.toUpperCase();

  try {
    const [rows] = await pool.execute(
      "SELECT * FROM registration_keys WHERE code = ? AND used = FALSE",
      [upperCode]
    );
    if (rows.length === 0) return res.status(400).json({ message: "Invalid or already used key" });
    res.json(rows[0]);
  } catch (error) {
    res.status(500).json({ message: "Database error", error: error.message });
  }
});

// Register User
app.post("/api/auth/register", async (req, res) => {
  const { name, username, id, laserId, password, keyId, type } = req.body;
  
  try {
    const [existing] = await pool.execute("SELECT * FROM users WHERE id = ? OR username = ?", [id, username]);
    if (existing.length > 0) return res.status(400).json({ message: "ID or Username already registered" });

    const hashedPassword = await bcrypt.hash(password, 10);
    const connection = await pool.getConnection();
    await connection.beginTransaction();

    try {
      await connection.execute(
        "INSERT INTO users (id, username, name, password, type, citizen_id, laser_id) VALUES (?, ?, ?, ?, ?, ?, ?)",
        [id, username, name, hashedPassword, type, type === 'Voter' ? id : null, type === 'Voter' ? laserId : null]
      );
      
      // Create empty profile for candidates
      if (type === 'Candidate') {
        await connection.execute("INSERT INTO candidate_profiles (user_id) VALUES (?)", [id]);
      }

      await connection.execute("UPDATE registration_keys SET used = TRUE, used_by = ?, used_at = NOW() WHERE id = ?", [id, keyId]);
      await connection.commit();
      res.json({ message: "Registration successful" });
    } catch (err) {
      await connection.rollback();
      throw err;
    } finally {
      connection.release();
    }
  } catch (error) {
    res.status(500).json({ message: "Registration failed", error: error.message });
  }
});

// Login User
app.post("/api/auth/login", async (req, res) => {
  const { username, password, type } = req.body;

  try {
    const [rows] = await pool.execute("SELECT * FROM users WHERE (username = ? OR id = ?) AND type = ?", [username, username, type]);
    if (rows.length > 0) {
      const user = rows[0];
      const isMatch = await bcrypt.compare(password, user.password);
      if (isMatch) {
        if (user.status === 'Inactive') return res.status(403).json({ message: "Account deactivated" });
        return res.json({ 
          id: user.id, 
          name: user.name, 
          username: user.username, 
          type: user.type, 
          status: user.status
        });
      }
    }
    res.status(401).json({ message: "Invalid credentials" });
  } catch (error) {
    res.status(500).json({ message: "Login error", error: error.message });
  }
});

// Admin: Get All Users
app.get("/api/admin/users", async (req, res) => {
  try {
    const [rows] = await pool.execute("SELECT id, username, name, type, status, citizen_id, laser_id FROM users");
    res.json(rows);
  } catch (error) {
    res.status(500).json({ message: "Database error", error: error.message });
  }
});

// Admin: Generate Key
app.post("/api/admin/keys", async (req, res) => {
  const { type } = req.body;
  console.log(`[Admin] Generating key for type: ${type}`);
  
  if (!type) {
    console.error("[Admin] Key type missing");
    return res.status(400).json({ message: "Key type is required" });
  }
  
  // Use a more robust ID generation
  const id = `${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
  const code = Math.random().toString(36).substring(2, 10).toUpperCase();
  
  try {
    console.log(`[Admin] Inserting key: id=${id}, code=${code}, type=${type}`);
    const [result] = await pool.execute("INSERT INTO registration_keys (id, code, type) VALUES (?, ?, ?)", [id, code, type]);
    console.log("[Admin] Key generated successfully:", result);
    res.json({ id, code, type });
  } catch (error) {
    console.error("[Admin] Database error generating key:", error);
    res.status(500).json({ message: "Database error", error: error.message, code: error.code });
  }
});

// Admin: Get Keys
app.get("/api/admin/keys", async (req, res) => {
  try {
    const [rows] = await pool.execute("SELECT * FROM registration_keys WHERE used = FALSE");
    res.json(rows);
  } catch (error) {
    res.status(500).json({ message: "Database error", error: error.message });
  }
});

// Admin: Delete Key
app.delete("/api/admin/keys/:id", async (req, res) => {
  try {
    await pool.execute("DELETE FROM registration_keys WHERE id = ?", [req.params.id]);
    res.json({ message: "Key deleted" });
  } catch (error) {
    res.status(500).json({ message: "Database error", error: error.message });
  }
});

// Admin: Toggle User Status
app.post("/api/admin/users/:id/toggle", async (req, res) => {
  try {
    const [rows] = await pool.execute("SELECT status FROM users WHERE id = ?", [req.params.id]);
    if (rows.length > 0) {
      const newStatus = rows[0].status === 'Active' ? 'Inactive' : 'Active';
      await pool.execute("UPDATE users SET status = ? WHERE id = ?", [newStatus, req.params.id]);
      return res.json({ status: newStatus });
    }
    res.status(404).json({ message: "User not found" });
  } catch (error) {
    res.status(500).json({ message: "Database error", error: error.message });
  }
});

// Admin: Update User
app.put("/api/admin/users/:id", async (req, res) => {
  const { name, password } = req.body;
  
  try {
    if (password && password.trim() !== '') {
      const hashedPassword = await bcrypt.hash(password, 10);
      await pool.execute("UPDATE users SET name = ?, password = ? WHERE id = ?", [name, hashedPassword, req.params.id]);
    } else {
      await pool.execute("UPDATE users SET name = ? WHERE id = ?", [name, req.params.id]);
    }
    res.json({ message: "User updated" });
  } catch (error) {
    res.status(500).json({ message: "Database error", error: error.message });
  }
});

// Admin: Delete User
app.delete("/api/admin/users/:id", async (req, res) => {
  try {
    await pool.execute("DELETE FROM users WHERE id = ?", [req.params.id]);
    res.json({ message: "User deleted" });
  } catch (error) {
    res.status(500).json({ message: "Database error", error: error.message });
  }
});

// --- Candidate Profile Routes ---

// Candidate: Get Profile
app.get("/api/candidates/:id", async (req, res) => {
  const { id } = req.params;
  try {
    const [rows] = await pool.execute(
      `SELECT u.id, u.name, u.username, u.type, p.party_name, p.faculty, p.policy, p.profile_image 
       FROM users u 
       LEFT JOIN candidate_profiles p ON u.id = p.user_id 
       WHERE u.id = ?`,
      [id]
    );
    if (rows.length > 0) return res.json(rows[0]);
    res.status(404).json({ message: "Candidate not found" });
  } catch (error) {
    res.status(500).json({ message: "Database error", error: error.message });
  }
});

// Candidate: Update Profile
app.put("/api/candidates/:id", async (req, res) => {
  const { id } = req.params;
  const { name, party_name, faculty, policy, profile_image } = req.body;

  try {
    const connection = await pool.getConnection();
    await connection.beginTransaction();
    try {
      await connection.execute("UPDATE users SET name = ? WHERE id = ?", [name, id]);
      await connection.execute(
        "INSERT INTO candidate_profiles (user_id, party_name, faculty, policy, profile_image) VALUES (?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE party_name = ?, faculty = ?, policy = ?, profile_image = ?",
        [id, party_name, faculty, policy, profile_image, party_name, faculty, policy, profile_image]
      );
      await connection.commit();
      res.json({ message: "Profile updated successfully" });
    } catch (err) {
      await connection.rollback();
      throw err;
    } finally {
      connection.release();
    }
  } catch (error) {
    res.status(500).json({ message: "Database error", error: error.message });
  }
});

// Get All Active Candidates
app.get("/api/candidates", async (req, res) => {
  try {
    const [rows] = await pool.execute(
      `SELECT u.id, u.name, u.username, u.type, p.party_name, p.faculty, p.policy, p.profile_image 
       FROM users u 
       LEFT JOIN candidate_profiles p ON u.id = p.user_id 
       WHERE u.type = 'Candidate' AND u.status = 'Active'`
    );
    res.json(rows);
  } catch (error) {
    res.status(500).json({ message: "Database error", error: error.message });
  }
});

// Get Dashboard Stats
app.get("/api/stats", async (req, res) => {
  try {
    const [voters] = await pool.execute("SELECT COUNT(*) as count FROM users WHERE type = 'Voter'");
    const [candidates] = await pool.execute("SELECT COUNT(*) as count FROM users WHERE type = 'Candidate' AND status = 'Active'");
    const [votes] = await pool.execute("SELECT COUNT(*) as count FROM votes");
    
    res.json({
      totalVoters: voters[0].count,
      totalCandidates: candidates[0].count,
      totalVotes: votes[0].count
    });
  } catch (error) {
    res.status(500).json({ message: "Database error", error: error.message });
  }
});

// Submit a Vote
app.get("/api/votes/check/:voterId", async (req, res) => {
  const { voterId } = req.params;
  try {
    const [rows] = await pool.execute("SELECT * FROM votes WHERE voter_id = ?", [voterId]);
    res.json({ alreadyVoted: rows.length > 0 });
  } catch (error) {
    res.status(500).json({ message: "Database error", error: error.message });
  }
});

app.post("/api/votes", async (req, res) => {
  const { voterId, candidateId } = req.body;
  try {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      
      // Check if already voted
      const [existing] = await connection.execute("SELECT * FROM votes WHERE voter_id = ?", [voterId]);
      if (existing.length > 0) {
        await connection.rollback();
        return res.status(400).json({ message: "You have already cast your vote" });
      }
      
      // Insert vote
      await connection.execute(
        "INSERT INTO votes (voter_id, candidate_id) VALUES (?, ?)",
        [voterId, candidateId]
      );
      
      await connection.commit();
      res.json({ message: "Vote submitted successfully" });
    } catch (err) {
      await connection.rollback();
      throw err;
    } finally {
      connection.release();
    }
  } catch (error) {
    res.status(500).json({ message: "Database error", error: error.message });
  }
});

// --- Candidate Experience Routes ---

// Get Experiences for a Candidate
app.get("/api/candidates/:userId/experiences", async (req, res) => {
  const { userId } = req.params;
  try {
    const [rows] = await pool.execute("SELECT * FROM candidate_experiences WHERE user_id = ? ORDER BY created_at DESC", [userId]);
    res.json(rows);
  } catch (error) {
    res.status(500).json({ message: "Database error", error: error.message });
  }
});

// Add Experience
app.post("/api/candidates/:userId/experiences", async (req, res) => {
  const { userId } = req.params;
  const { title, description, image_url } = req.body;
  
  try {
    await pool.execute(
      "INSERT INTO candidate_experiences (user_id, title, description, image_url) VALUES (?, ?, ?, ?)",
      [userId, title, description, image_url]
    );
    res.json({ message: "Experience added" });
  } catch (error) {
    res.status(500).json({ message: "Database error", error: error.message });
  }
});

// Delete Experience
app.delete("/api/candidates/experiences/:id", async (req, res) => {
  const { id } = req.params;
  try {
    await pool.execute("DELETE FROM candidate_experiences WHERE id = ?", [id]);
    res.json({ message: "Experience deleted" });
  } catch (error) {
    res.status(500).json({ message: "Database error", error: error.message });
  }
});

// --- Vite Middleware ---
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
