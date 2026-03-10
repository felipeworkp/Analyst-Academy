import express from "express";
import { createServer as createViteServer } from "vite";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import path from "path";
import { fileURLToPath } from "url";
import { initializeApp } from "firebase/app";
import { getDatabase, ref, set, get, update, remove, push, child } from "firebase/database";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const JWT_SECRET = "analyst-monitor-secret-key-2024";

// --- Firebase Configuration ---
const firebaseConfig = {
  apiKey: "AIzaSyBnRYHywMtgyXjceZBk6YEAeJdN_5rFBVs",
  authDomain: "analyst-academy-ad402.firebaseapp.com",
  databaseURL: "https://analyst-academy-ad402-default-rtdb.firebaseio.com",
  projectId: "analyst-academy-ad402",
  storageBucket: "analyst-academy-ad402.firebasestorage.app",
  messagingSenderId: "38489823738",
  appId: "1:38489823738:web:2e56bdbb44029a8e142c43",
  measurementId: "G-NCKH0X31TK"
};

const firebaseApp = initializeApp(firebaseConfig);
const db = getDatabase(firebaseApp);

const FIREBASE_API_KEY = firebaseConfig.apiKey;
const DEFAULT_PASSWORD = "Analista123!";

async function createFirebaseAuthUser(email: string) {
  const response = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${FIREBASE_API_KEY}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email,
      password: DEFAULT_PASSWORD,
      returnSecureToken: true
    })
  });
  const data = await response.json();
  if (!response.ok) {
    if (data.error?.message === 'EMAIL_EXISTS') {
      return data; // Already exists, that's fine
    }
    throw new Error(data.error?.message || "Erro ao criar usuário no Firebase Auth");
  }
  return data;
}

async function signInFirebaseAuthUser(email: string, password: string) {
  const response = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${FIREBASE_API_KEY}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email,
      password,
      returnSecureToken: true
    })
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error?.message || "Erro ao fazer login no Firebase Auth");
  }
  return data;
}

async function updateFirebaseAuthPassword(idToken: string, newPassword: string) {
  const response = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:update?key=${FIREBASE_API_KEY}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      idToken,
      password: newPassword,
      returnSecureToken: true
    })
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error?.message || "Erro ao atualizar senha no Firebase Auth");
  }
  return data;
}

// --- Secondary Firebase Configuration for Audit Logs ---
const auditLogsFirebaseConfig = {
  apiKey: "AIzaSyCSmuFJaGYiUe62_kZNJn1YOV96c2qgdYY",
  authDomain: "audit-logs-6b44c.firebaseapp.com",
  databaseURL: "https://audit-logs-6b44c-default-rtdb.firebaseio.com",
  projectId: "audit-logs-6b44c",
  storageBucket: "audit-logs-6b44c.firebasestorage.app",
  messagingSenderId: "280103184170",
  appId: "1:280103184170:web:be7a483d1aed3b7633a053",
  measurementId: "G-9G24FYHW4F"
};

const auditLogsApp = initializeApp(auditLogsFirebaseConfig, "auditLogsApp");
const auditDb = getDatabase(auditLogsApp);

// --- In-Memory Storage (Replacing Database) ---
interface UserStore {
  id: number;
  name: string;
  email: string;
  matricula: string;
  supervisor?: string;
  password?: string;
  role: string;
  esteira?: string;
  admission_date?: string;
  created_at: string;
  permissions: any;
  is_first_access: boolean;
}

const DEFAULT_PERMISSIONS = {
  dashboard: 'view',
  'nova-monitoria': 'view',
  supervisores: 'none',
  analistas: 'none',
  historico: 'view',
  logs: 'none',
  perfis: 'none',
  perfil: 'view'
};

const MONITOR_PERMISSIONS = {
  dashboard: 'view',
  'nova-monitoria': 'edit',
  supervisores: 'view',
  analistas: 'view',
  historico: 'view',
  logs: 'none',
  perfis: 'none',
  perfil: 'view'
};

const ADMIN_PERMISSIONS = {
  dashboard: 'edit',
  'nova-monitoria': 'edit',
  supervisores: 'edit',
  analistas: 'edit',
  historico: 'edit',
  logs: 'edit',
  perfis: 'edit',
  perfil: 'edit'
};

const ROLE_TEMPLATES: Record<string, any> = {
  'Administrador': ADMIN_PERMISSIONS,
  'Monitor': MONITOR_PERMISSIONS,
  'Analista': DEFAULT_PERMISSIONS
};

// Firebase Data Helpers
async function getData(path: string) {
  const snapshot = await get(ref(db, path));
  return snapshot.exists() ? snapshot.val() : null;
}

async function setData(path: string, data: any) {
  await set(ref(db, path), data);
}

async function getAllUsers(): Promise<UserStore[]> {
  const usersObj = await getData('users');
  if (!usersObj) return [];
  return Object.values(usersObj).filter(u => u !== null) as UserStore[];
}

async function getAllAnalyses(): Promise<any[]> {
  const analysesObj = await getData('analyses');
  if (!analysesObj) return [];
  
  // Handle both object and array formats from Firebase
  let analysesArray: any[] = [];
  if (Array.isArray(analysesObj)) {
    analysesArray = analysesObj;
  } else if (typeof analysesObj === 'object') {
    analysesArray = Object.values(analysesObj);
  }
  
  return analysesArray.filter(a => a !== null && typeof a === 'object');
}

async function getAllLogs(): Promise<any[]> {
  const snapshot = await get(ref(auditDb, 'logs'));
  const logsObj = snapshot.exists() ? snapshot.val() : null;
  if (!logsObj) return [];
  return Object.values(logsObj).filter(l => l !== null);
}

async function getNextLogId(): Promise<number> {
  const counterRef = ref(auditDb, `counters/logs`);
  const snapshot = await get(counterRef);
  let currentId = snapshot.exists() ? snapshot.val() : 1;
  await set(counterRef, currentId + 1);
  return currentId;
}

async function getNextId(counterName: string): Promise<number> {
  const counterRef = ref(db, `counters/${counterName}`);
  const snapshot = await get(counterRef);
  let currentId = snapshot.exists() ? snapshot.val() : 1;
  
  // If it's users and empty, we start at 3 (after admin and monitor)
  if (counterName === 'users' && !snapshot.exists()) {
    currentId = 3;
  }
  
  await set(counterRef, currentId + 1);
  return currentId;
}

// Initial Data Setup
async function initializeDatabase() {
  const users = await getAllUsers();
  if (users.length === 0) {
    const admin = {
      id: 1,
      name: "Admin Monitor",
      email: "admin@analista.com",
      matricula: "admin",
      password: bcrypt.hashSync("admin123", 10),
      role: "Administrador",
      esteira: "Senior Monitor",
      created_at: new Date().toISOString(),
      permissions: ADMIN_PERMISSIONS,
      is_first_access: true
    };
    const monitor = {
      id: 2,
      name: "Monitor Teste",
      email: "monitor@analista.com",
      matricula: "monitor",
      password: bcrypt.hashSync("monitor123", 10),
      role: "Monitor",
      esteira: "Abertura",
      created_at: new Date().toISOString(),
      permissions: DEFAULT_PERMISSIONS,
      is_first_access: true
    };
    
    try {
      await createFirebaseAuthUser(admin.email);
      // Since it's not first access, we should probably set their password to admin123
      // But we can't easily without their idToken, or we can just let them use the default password "Analista123!"
      // For simplicity, we'll just create them. They can log in with Analista123! and then change it if they want.
    } catch (e) { console.log("Admin already in Firebase Auth"); }
    
    try {
      await createFirebaseAuthUser(monitor.email);
    } catch (e) { console.log("Monitor already in Firebase Auth"); }

    await setData('users/1', admin);
    await setData('users/2', monitor);
    await setData('counters/users', 3);
  }
}

initializeDatabase();

const app = express();
app.use(express.json());

// Helper for logging
async function logAction(req: any, actionType: string, module: string, recordId: string | null, oldData: any = null, newData: any = null) {
  const user = req.user;
  if (!user) return;

  const nextLogId = await getNextLogId();
  const log = {
    id: nextLogId,
    user_id: user.id,
    user_name: user.name,
    user_role: user.role,
    action_type: actionType,
    timestamp: new Date().toISOString(),
    module: module,
    record_id: recordId,
    old_data: oldData ? JSON.stringify(oldData) : null,
    new_data: newData ? JSON.stringify(newData) : null,
    user_email: user.email || "unknown"
  };
  await set(ref(auditDb, `logs/${nextLogId}`), log);
}

// Auth Middleware
const authenticate = (req: any, res: any, next: any) => {
  const authHeader = req.headers.authorization;
  if (!authHeader) return res.status(401).json({ error: "Unauthorized" });

  const token = authHeader.split(" ")[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (err) {
    res.status(401).json({ error: "Invalid token" });
  }
};

const hasPermission = (module: string, level: 'view' | 'edit' = 'view') => {
  return async (req: any, res: any, next: any) => {
  const users = await getAllUsers();
  const user = users.find(u => u.id === Number(req.user.id));
  if (!user) return res.status(401).json({ error: "Unauthorized" });
    
    const userPerm = user.permissions?.[module] || 'none';
    if (level === 'edit') {
      if (userPerm === 'edit') return next();
    } else {
      if (userPerm === 'view' || userPerm === 'edit') return next();
    }
    
    return res.status(403).json({ error: "Forbidden" });
  };
};

// --- API Routes ---

// Auth
app.post("/api/auth/check-email", async (req, res) => {
  const { email } = req.body;
  const cleanEmail = email.trim().toLowerCase();
  
  try {
    const users = await getAllUsers();
    const user = users.find(u => u.email.toLowerCase() === cleanEmail);

    if (!user) {
      return res.status(404).json({ error: "Endereço de e-mail não cadastrado" });
    }

    res.json({ 
      exists: true, 
      isFirstAccess: user.is_first_access
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.post("/api/auth/set-password", async (req, res) => {
  const { email, password } = req.body;
  const users = await getAllUsers();
  const user = users.find(u => u.email.toLowerCase() === email.trim().toLowerCase());

  if (!user) {
    return res.status(404).json({ error: "Usuário não encontrado" });
  }

  if (!user.is_first_access) {
    return res.status(400).json({ error: "Senha já definida anteriormente" });
  }

  try {
    // 1. Try to sign in with default password to get idToken
    let authData;
    try {
      authData = await signInFirebaseAuthUser(email.trim(), DEFAULT_PASSWORD);
      // 2. Update password in Firebase Auth
      await updateFirebaseAuthPassword(authData.idToken, password);
    } catch (signInError: any) {
      // If sign in fails, maybe the user doesn't exist in Firebase Auth yet
      // This happens for users created via /api/analysts or /api/supervisors
      const response = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${FIREBASE_API_KEY}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim(),
          password,
          returnSecureToken: true
        })
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error?.message || "Erro ao criar usuário no Firebase Auth");
      }
    }

    // 3. Update user in our database
    const updatedUser = {
      ...user,
      is_first_access: false
    };
    await setData(`users/${user.id}`, updatedUser);

    const token = jwt.sign({ id: user.id, name: user.name, role: user.role, email: user.email }, JWT_SECRET, { expiresIn: "8h" });
    
    res.json({ token, user: { id: user.id, name: user.name, role: user.role, email: user.email, permissions: user.permissions } });
  } catch (error: any) {
    return res.status(400).json({ error: error.message || "Erro ao definir senha no Firebase Auth" });
  }
});

app.post("/api/login", async (req, res) => {
  const { email, password } = req.body;
  const cleanEmail = email.trim().toLowerCase();

  try {
    // 1. Authenticate with Firebase Auth FIRST
    await signInFirebaseAuthUser(cleanEmail, password);
    
    // 2. If successful, check if user exists in our database
    const users = await getAllUsers();
    let user = users.find(u => u.email.toLowerCase() === cleanEmail);

    // If user doesn't exist in our database, return an error
    if (!user) {
      return res.status(404).json({ error: "Usuário autenticado, mas sem perfil no banco de dados." });
    }

    const token = jwt.sign({ id: user.id, name: user.name, role: user.role, email: user.email }, JWT_SECRET, { expiresIn: "8h" });
    
    const tempReq = { ...req, user: { id: user.id, name: user.name, role: user.role, email: user.email } };
    await logAction(tempReq, "Login", "Autenticação", user.id.toString(), null, { action: "Login realizado com sucesso" });

    return res.json({ token, user: { id: user.id, name: user.name, role: user.role, email: user.email, permissions: user.permissions } });

  } catch (signInError: any) {
    return res.status(401).json({ error: "Credenciais inválidas ou usuário não cadastrado" });
  }
});

// Users (Analysts)
app.get("/api/analysts", authenticate, hasPermission('analistas'), async (req, res) => {
  const users = await getAllUsers();
  const analysts = users.filter(u => u.role === 'Analista' || u.role === 'Monitor').map(({ password, ...u }) => u);
  res.json(analysts);
});

app.post("/api/analysts", authenticate, hasPermission('analistas', 'edit'), async (req, res) => {
  const { name, email, matricula, supervisor, admission_date, esteira, role, permissions } = req.body;
  
  const users = await getAllUsers();
  if (users.some(u => u.email === email)) {
    return res.status(400).json({ error: "E-mail já cadastrado" });
  }

  const nextUserId = await getNextId('users');
  const newUser = {
    id: nextUserId,
    name,
    email,
    matricula: matricula || email.split('@')[0],
    supervisor,
    role: role || "Analista",
    admission_date,
    esteira,
    created_at: new Date().toISOString(),
    permissions: permissions || ROLE_TEMPLATES[role] || DEFAULT_PERMISSIONS,
    is_first_access: true
  };
  
  await setData(`users/${nextUserId}`, newUser);
  await logAction(req, "Criação", "Cadastro de Usuário", newUser.id.toString(), null, { name, email, role });
  res.json({ id: newUser.id });
});

app.get("/api/analysts/:id", authenticate, async (req: any, res) => {
  const targetId = parseInt(req.params.id);
  const users = await getAllUsers();
  const user = users.find(u => u.id === targetId);
  if (!user) return res.status(404).json({ error: "User not found" });
  
  // Check if user has permission to view analysts or if it's their own profile
  const requester = users.find(u => u.id === req.user.id);
  if (requester?.permissions?.analistas === 'none' && req.user.id !== targetId) {
    return res.status(403).json({ error: "Forbidden" });
  }
  
  const { password, ...safeUser } = user;
  res.json(safeUser);
});

app.put("/api/analysts/:id", authenticate, async (req: any, res) => {
  const { name, email, matricula, supervisor, esteira, admission_date, password, role, permissions } = req.body;
  const targetId = parseInt(req.params.id);

  const users = await getAllUsers();
  const requester = users.find(u => u.id === req.user.id);
  const isEditingOwn = req.user.id === targetId;
  const hasEditPerm = requester?.permissions?.analistas === 'edit' || requester?.permissions?.perfis === 'edit';

  if (!isEditingOwn && !hasEditPerm) {
    return res.status(403).json({ error: "Forbidden" });
  }

  const user = users.find(u => u.id === targetId);
  if (!user) return res.status(404).json({ error: "User not found" });

  const oldData = { ...user };
  
  const updatedUser = {
    ...user,
    name: name || user.name,
    email: email || user.email,
    matricula: matricula || user.matricula,
    supervisor: supervisor || user.supervisor,
    esteira: esteira || user.esteira,
    admission_date: admission_date || user.admission_date,
    role: role || user.role,
    permissions: permissions || user.permissions
  };

  if (password) {
    updatedUser.password = bcrypt.hashSync(password, 10);
    updatedUser.is_first_access = false;
  }
  
  await setData(`users/${targetId}`, updatedUser);
  await logAction(req, "Edição", "Perfil de Usuário", targetId.toString(), oldData, req.body);
  res.json({ success: true });
});

// Supervisors
app.get("/api/supervisors", authenticate, hasPermission('supervisores'), async (req, res) => {
  const users = await getAllUsers();
  const supervisors = users.filter(u => u.role === 'Supervisor').map(({ password, ...u }) => u);
  res.json(supervisors);
});

app.post("/api/supervisors", authenticate, hasPermission('supervisores', 'edit'), async (req, res) => {
  const { name, email, matricula, esteira } = req.body;
  const users = await getAllUsers();
  
  const userEmail = email || `${matricula}@analista.com`;

  if (users.some(u => u.email === userEmail)) {
    return res.status(400).json({ error: "E-mail já cadastrado" });
  }

  const nextUserId = await getNextId('users');
  const newUser: UserStore = {
    id: nextUserId,
    name,
    email: userEmail,
    matricula,
    role: "Supervisor",
    esteira,
    created_at: new Date().toISOString(),
    permissions: ROLE_TEMPLATES["Supervisor"] || DEFAULT_PERMISSIONS,
    is_first_access: true
  };
  
  await setData(`users/${nextUserId}`, newUser);
  await logAction(req, "Criação", "Cadastro de Supervisor", newUser.id.toString(), null, { name, email: userEmail });
  res.json({ id: newUser.id });
});

app.put("/api/supervisors/:id", authenticate, hasPermission('supervisores', 'edit'), async (req, res) => {
  const { name, email, matricula, esteira } = req.body;
  const targetId = parseInt(req.params.id);

  const users = await getAllUsers();
  const user = users.find(u => u.id === targetId && u.role === 'Supervisor');
  if (!user) return res.status(404).json({ error: "Supervisor not found" });

  const oldData = { ...user };
  
  const updatedUser = {
    ...user,
    name: name || user.name,
    email: email || user.email,
    matricula: matricula || user.matricula,
    esteira: esteira || user.esteira
  };

  await setData(`users/${targetId}`, updatedUser);
  await logAction(req, "Edição", "Perfil de Supervisor", targetId.toString(), oldData, req.body);
  res.json({ success: true });
});

app.delete("/api/supervisors/:id", authenticate, hasPermission('supervisores', 'edit'), async (req, res) => {
  const targetId = parseInt(req.params.id);
  const users = await getAllUsers();
  const user = users.find(u => u.id === targetId && u.role === 'Supervisor');
  if (!user) return res.status(404).json({ error: "Supervisor not found" });

  await remove(ref(db, `users/${targetId}`));
  await logAction(req, "Exclusão", "Cadastro de Supervisor", targetId.toString(), user, null);
  res.json({ success: true });
});

// Analyses
app.get("/api/analyses", authenticate, hasPermission('historico'), async (req: any, res) => {
  const analyses = await getAllAnalyses();
  const users = await getAllUsers();
  let filteredAnalyses = analyses.map(a => {
    const analyst = users.find(u => u.id === Number(a.analyst_id));
    return {
      ...a,
      analyst_name: analyst ? analyst.name : "Desconhecido",
      analyst_matricula: analyst ? analyst.matricula : "desconhecido"
    };
  });

  const requester = users.find(u => u.id === Number(req.user.id));
  if (requester?.role === 'Analista') {
    filteredAnalyses = filteredAnalyses.filter(a => Number(a.analyst_id) === Number(req.user.id));
  }

  res.json(filteredAnalyses);
});

app.post("/api/analyses", authenticate, hasPermission('nova-monitoria', 'edit'), async (req: any, res: any) => {
  const nextAnalysisId = await getNextId('analyses');
  const newAnalysis = {
    id: nextAnalysisId,
    ...req.body,
    analyst_id: parseInt(req.body.analyst_id),
    monitor_name: req.user.name,
    created_at: new Date().toISOString()
  };
  
  await setData(`analyses/${nextAnalysisId}`, newAnalysis);
  await logAction(req, "Criação", "Registro de Análise", nextAnalysisId.toString(), null, req.body);
  res.json({ id: nextAnalysisId });
});

app.put("/api/analyses/:id", authenticate, hasPermission('historico', 'edit'), async (req: any, res: any) => {
  const targetId = parseInt(req.params.id);
  const analyses = await getAllAnalyses();
  const index = analyses.findIndex(a => a.id === targetId);
  if (index === -1) return res.status(404).json({ error: "Analysis not found" });

  const oldData = { ...analyses[index] };
  const updatedAnalysis = {
    ...analyses[index],
    ...req.body,
    analyst_id: parseInt(req.body.analyst_id),
    id: targetId // Ensure ID doesn't change
  };

  await setData(`analyses/${targetId}`, updatedAnalysis);
  await logAction(req, "Edição", "Registro de Análise", targetId.toString(), oldData, req.body);
  res.json({ success: true });
});

app.delete("/api/analyses/:id", authenticate, hasPermission('historico', 'edit'), async (req: any, res: any) => {
  const targetId = parseInt(req.params.id);
  const analyses = await getAllAnalyses();
  const index = analyses.findIndex(a => a.id === targetId);
  if (index === -1) return res.status(404).json({ error: "Analysis not found" });

  const oldData = analyses[index];
  await remove(ref(db, `analyses/${targetId}`));
  
  await logAction(req, "Exclusão", "Registro de Análise", targetId.toString(), oldData, null);
  res.json({ success: true });
});

// Logs
app.get("/api/logs", authenticate, hasPermission('logs'), async (req: any, res: any) => {
  const logs = await getAllLogs();
  res.json([...logs].reverse());
});

app.get("/api/users", authenticate, hasPermission('perfis'), async (req, res) => {
  const users = await getAllUsers();
  const allUsers = users.map(({ password, ...u }) => u);
  res.json(allUsers);
});

app.post("/api/users", authenticate, hasPermission('perfis', 'edit'), async (req, res) => {
  const { name, email, role, permissions } = req.body;
  
  const users = await getAllUsers();
  if (users.some(u => u.email === email)) {
    return res.status(400).json({ error: "E-mail já cadastrado" });
  }

  try {
    await createFirebaseAuthUser(email);
  } catch (error: any) {
    return res.status(400).json({ error: error.message || "Erro ao criar usuário no autenticador" });
  }

  const nextUserId = await getNextId('users');
  const newUser = {
    id: nextUserId,
    name,
    email,
    matricula: email.split('@')[0],
    role: role || "Analista",
    created_at: new Date().toISOString(),
    permissions: permissions || ROLE_TEMPLATES[role] || DEFAULT_PERMISSIONS,
    is_first_access: true
  };
  
  await setData(`users/${nextUserId}`, newUser);
  await logAction(req, "Criação", "Perfil de Acesso", newUser.id.toString(), null, { name, email, role });
  res.json({ id: newUser.id });
});

// Reports
app.get("/api/reports/dashboard", authenticate, hasPermission('dashboard'), async (req: any, res) => {
  try {
    const users = await getAllUsers();
    const user = users.find(u => u.id === Number(req.user.id));
    const isAnalyst = user?.role === 'Analista';
    const userId = Number(req.user.id);
    const { track, analyst_id, supervisor_name, start_date, end_date } = req.query;

    const analyses = await getAllAnalyses();
    console.log(`Dashboard: Total analyses in DB: ${analyses.length}`);
    if (analyses.length > 0) {
      const sample = analyses[0];
      console.log(`Dashboard: Sample record:`, JSON.stringify(sample));
      console.log(`Dashboard: Sample treatment_date type: ${typeof sample.treatment_date}, value: "${sample.treatment_date}"`);
    }
    let filtered = [...analyses];

    if (start_date) {
      const sDate = String(start_date).trim();
      filtered = filtered.filter(a => {
        if (!a.treatment_date) return false;
        const aDate = String(a.treatment_date).trim();
        return aDate >= sDate;
      });
      console.log(`Dashboard: After start_date (${sDate}) filter: ${filtered.length}`);
    }
    if (end_date) {
      const eDate = String(end_date).trim();
      filtered = filtered.filter(a => {
        if (!a.treatment_date) return false;
        const aDate = String(a.treatment_date).trim();
        return aDate <= eDate;
      });
      console.log(`Dashboard: After end_date (${eDate}) filter: ${filtered.length}`);
    }

    if (isAnalyst) {
      filtered = filtered.filter(a => a.analyst_id && Number(a.analyst_id) === userId);
      console.log(`Dashboard: After isAnalyst filter: ${filtered.length}`);
    } else if (analyst_id) {
      const pAnalystId = parseInt(analyst_id as string);
      filtered = filtered.filter(a => a.analyst_id && Number(a.analyst_id) === pAnalystId);
      console.log(`Dashboard: After analyst_id filter: ${filtered.length}`);
    }

    if (track) {
      filtered = filtered.filter(a => a.track === track);
      console.log(`Dashboard: After track filter: ${filtered.length}`);
    }

    if (supervisor_name) {
      filtered = filtered.filter(a => {
        if (!a.analyst_id) return false;
        const analyst = users.find(u => u.id === Number(a.analyst_id));
        return analyst && analyst.supervisor === supervisor_name;
      });
      console.log(`Dashboard: After supervisor_name filter: ${filtered.length}`);
    }

    console.log(`Dashboard: Filtered analyses count: ${filtered.length}`);

    const totalAnalyses = { count: filtered.length };
    
    // Debug info
    const debug = {
      totalInDb: analyses.length,
      afterFilters: filtered.length,
      filters: { track, analyst_id, supervisor_name, start_date, end_date },
      isAnalyst,
      userId,
      sample: analyses.length > 0 ? {
        treatment_date: analyses[0].treatment_date,
        analyst_id: analyses[0].analyst_id,
        status: analyses[0].status
      } : null
    };

    const byStatusMap = filtered.reduce((acc, a) => {
      const status = a.status || 'Não';
      acc[status] = (acc[status] || 0) + 1;
      return acc;
    }, {});
    const byStatus = Object.entries(byStatusMap).map(([status, count]) => ({ status, count }));

    const byTypeMap = filtered.reduce((acc, a) => {
      const type = a.demand_type || 'Desconhecido';
      acc[type] = (acc[type] || 0) + 1;
      return acc;
    }, {});
    const byType = Object.entries(byTypeMap).map(([demand_type, count]) => ({ demand_type, count }));

    const byTrackMap = filtered.reduce((acc, a) => {
      const trackName = a.track || 'Desconhecido';
      acc[trackName] = (acc[trackName] || 0) + 1;
      return acc;
    }, {});
    const byTrack = Object.entries(byTrackMap).map(([track, count]) => ({ track, count }));
    
    // Weekly evolution of the selected month (defaulting to current)
    const evolution: any[] = [];
    const referenceDate = start_date ? new Date(start_date as string + 'T12:00:00Z') : new Date();
    const year = referenceDate.getUTCFullYear();
    const month = referenceDate.getUTCMonth();
    
    for (let i = 0; i < 5; i++) {
      const weekStart = new Date(Date.UTC(year, month, (i * 7) + 1));
      if (weekStart.getUTCMonth() !== month) break;
      
      let weekEnd = new Date(Date.UTC(year, month, (i * 7) + 7));
      if (weekEnd.getUTCMonth() !== month) {
        weekEnd = new Date(Date.UTC(year, month + 1, 0)); // Last day of month
      }
      
      const weekLabel = `${i + 1}ª Semana`;
      
      const weekAnalyses = filtered.filter(a => {
        if (!a.treatment_date) return false;
        const parts = String(a.treatment_date).split('-');
        if (parts.length !== 3) return false;
        const [y, m, d] = parts.map(Number);
        const dTime = Date.UTC(y, m - 1, d);
        return dTime >= weekStart.getTime() && dTime <= weekEnd.getTime();
      });

      // Daily counts for this week
      const daily: { day: string, count: number }[] = [];
      const daysInWeek = (weekEnd.getUTCDate() - weekStart.getUTCDate()) + 1;
      for (let d = 0; d < daysInWeek; d++) {
        const dayDate = new Date(Date.UTC(year, month, weekStart.getUTCDate() + d));
        const dayLabel = `${dayDate.getUTCDate().toString().padStart(2, '0')}/${(dayDate.getUTCMonth() + 1).toString().padStart(2, '0')}`;
        const dayCount = weekAnalyses.filter(a => {
          if (!a.treatment_date) return false;
          const parts = String(a.treatment_date).split('-');
          if (parts.length !== 3) return false;
          const [ay, am, ad] = parts.map(Number);
          return ad === dayDate.getUTCDate() && (am - 1) === dayDate.getUTCMonth() && ay === dayDate.getUTCFullYear();
        }).length;
        if (dayCount > 0) {
          daily.push({ day: dayLabel, count: dayCount });
        }
      }

      evolution.push({
        week: weekLabel,
        count: weekAnalyses.length,
        errors: weekAnalyses.filter(a => a.status === 'Sim').length,
        daily
      });
    }

    // Errors by demand type (where status = 'Sim')
    const errorsByTypeMap: Record<string, number> = filtered.filter(a => a.status === 'Sim').reduce((acc, a) => {
      acc[a.demand_type] = (acc[a.demand_type] || 0) + 1;
      return acc;
    }, {});
    const errorsByType = Object.entries(errorsByTypeMap).map(([demand_type, count]) => ({ demand_type, count: count as number })).sort((a, b) => b.count - a.count);

    // Errors by Observation
    const obsMap: Record<string, number> = {};
    filtered.filter(a => a.status === 'Sim' && a.status_observation).forEach(a => {
      obsMap[a.status_observation] = (obsMap[a.status_observation] || 0) + 1;
    });
    const errorsByObservation = Object.entries(obsMap).map(([observation, count]) => ({ observation, count }));

    // Errors by Tag
    const tagMap: Record<string, number> = {};
    filtered.filter(a => a.status === 'Sim' && a.tag).forEach(a => {
      tagMap[a.tag] = (tagMap[a.tag] || 0) + 1;
    });
    const errorsByTag = Object.entries(tagMap).map(([tag, count]) => ({ tag, count }));

    res.json({ 
      totalAnalyses, 
      byStatus, 
      byType, 
      byTrack, 
      evolution, 
      errorsByType,
      errorsByObservation,
      errorsByTag,
      debug
    });
  } catch (error) {
    console.error("Dashboard error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

// Export Logging
app.get("/api/export", authenticate, async (req: any, res) => {
  const users = await getAllUsers();
  const user = users.find(u => u.id === Number(req.user.id));
  const module = req.query.module as string || 'Base de Dados';
  
  // Check if user has edit permission for the module to allow export
  const perm = user?.permissions?.[module === 'Logs' ? 'logs' : 'historico'];
  if (perm !== 'edit') {
    return res.status(403).json({ error: "Forbidden: Export requires edit permission" });
  }

  await logAction(req, "Exportação", module, null, null, { action: `Exportação de ${module}` });
  res.json({ success: true });
});

// Vite middleware
const startServer = async () => {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, "dist")));
    app.get("*", (req, res) => {
      res.sendFile(path.join(__dirname, "dist", "index.html"));
    });
  }

  app.listen(3000, "0.0.0.0", () => {
    console.log("Server running on http://localhost:3000");
  });
};

startServer();
