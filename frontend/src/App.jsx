import { useEffect, useState } from "react";
import axios from "axios";
import {
  Wallet, TrendingUp, Receipt, Plus, Trash2, Pencil, Download,
  CalendarDays, X, LogOut
} from "lucide-react";
import {
  PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer,
  BarChart, Bar, XAxis, YAxis, CartesianGrid
} from "recharts";
import Auth from "./Auth";
import "./App.css";
import "./tx.css";
import "./polish.css";

const BASE = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
const API = `${BASE}/expenses`;
const COLORS = ["#0f6b57", "#5b4bd0", "#c26a12", "#1f6bb5", "#c93a3a", "#8a9a2b", "#b0488f", "#66746f"];
const CATEGORIES = ["Food", "Travel", "Shopping", "Entertainment", "Education", "Health", "Bills", "Other"];

const authHeaders = () => ({
  headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
});

const todayStr = () => new Date().toLocaleDateString("en-CA");
const emptyForm = () => ({ title: "", amount: "", category: "Food", date: todayStr(), description: "" });
const formatMoney = (v) =>
  "₹" + Number(v).toLocaleString("en-IN", { maximumFractionDigits: 2 });
const dayKey = (d) => new Date(d).toLocaleDateString("en-CA");
const monthLabel = (m) =>
  new Date(`${m}-01T12:00:00`).toLocaleDateString("en-IN", { month: "long", year: "numeric" });

function App() {
  const [expenses, setExpenses] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [user, setUser] = useState(() => JSON.parse(localStorage.getItem("user") || "null"));
  const [page, setPage] = useState("dashboard");
  const [form, setForm] = useState(emptyForm());

  // Transactions page filters
  const [search, setSearch] = useState("");
  const [filterCat, setFilterCat] = useState("All");
  const [month, setMonth] = useState("all");
  const [sort, setSort] = useState("newest");

  const logout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setUser(null);
    setExpenses([]);
    setPage("dashboard");
  };

  const handleAuth = (data) => {
    localStorage.setItem("token", data.token);
    localStorage.setItem("user", JSON.stringify(data.user));
    setUser(data.user);
    setLoading(true);
  };

  const fetchExpenses = async () => {
    try {
      const response = await axios.get(API, authHeaders());
      setExpenses(response.data);
      setError("");
    } catch (err) {
      if (err.response?.status === 401) logout();
      else setError("Cannot connect to the server. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) fetchExpenses();
  }, [user]);

  /* ---------- form actions ---------- */
  const closeForm = () => {
    setShowForm(false);
    setEditingId(null);
    setForm(emptyForm());
  };

  const toggleForm = () => {
    if (showForm) closeForm();
    else {
      setEditingId(null);
      setForm(emptyForm());
      setShowForm(true);
    }
  };

  const openEdit = (item) => {
    setForm({
      title: item.title,
      amount: String(item.amount),
      category: item.category,
      date: dayKey(item.date),
      description: item.description || ""
    });
    setEditingId(item._id);
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const saveExpense = async (e) => {
    e.preventDefault();
    const payload = {
      ...form,
      amount: Number(form.amount),
      date: new Date(`${form.date}T12:00:00`).toISOString()
    };
    try {
      if (editingId) await axios.put(`${API}/${editingId}`, payload, authHeaders());
      else await axios.post(API, payload, authHeaders());
      closeForm();
      fetchExpenses();
    } catch (err) {
      alert(err.response?.data?.message || "Could not save the expense. Check your backend.");
    }
  };

  const deleteExpense = async (id) => {
    if (!window.confirm("Are you sure you want to delete this expense?")) return;
    try {
      await axios.delete(`${API}/${id}`, authHeaders());
      fetchExpenses();
    } catch (err) {
      alert(err.response?.data?.message || "Unable to delete expense.");
    }
  };

  /* ---------- dashboard numbers ---------- */
  const sum = (list) => list.reduce((s, e) => s + e.amount, 0);
  const total = sum(expenses);
  const todayTotal = sum(expenses.filter((e) => dayKey(e.date) === todayStr()));
  const monthlyTotal = sum(
    expenses.filter((e) => {
      const d = new Date(e.date);
      const now = new Date();
      return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    })
  );
  const categoryCount = new Set(expenses.map((e) => e.category)).size;

  const byCategory = Object.entries(
    expenses.reduce((m, e) => ({ ...m, [e.category]: (m[e.category] || 0) + e.amount }), {})
  ).map(([name, value]) => ({ name, value }));

  const last7 = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    return {
      day: d.toLocaleDateString("en-IN", { weekday: "short" }),
      total: sum(expenses.filter((e) => dayKey(e.date) === dayKey(d)))
    };
  });

  /* ---------- transactions page ---------- */
  const months = [...new Set(expenses.map((e) => dayKey(e.date).slice(0, 7)))].sort().reverse();
  const catCounts = expenses.reduce((m, e) => ({ ...m, [e.category]: (m[e.category] || 0) + 1 }), {});

  const filtered = expenses.filter(
    (e) =>
      (filterCat === "All" || e.category === filterCat) &&
      (month === "all" || dayKey(e.date).startsWith(month)) &&
      `${e.title} ${e.description || ""}`.toLowerCase().includes(search.toLowerCase())
  );

  const sorted = [...filtered].sort((a, b) => {
    if (sort === "oldest") return new Date(a.date) - new Date(b.date);
    if (sort === "high") return b.amount - a.amount;
    if (sort === "low") return a.amount - b.amount;
    return new Date(b.date) - new Date(a.date);
  });

  const fTotal = sum(filtered);
  const fAvg = filtered.length ? fTotal / filtered.length : 0;
  const fMax = filtered.reduce((m, e) => (!m || e.amount > m.amount ? e : m), null);
  const hasFilters = search || filterCat !== "All" || month !== "all";

  const clearFilters = () => {
    setSearch("");
    setFilterCat("All");
    setMonth("all");
  };

  const exportCSV = () => {
    const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const rows = [
      ["Date", "Title", "Category", "Description", "Amount"],
      ...sorted.map((e) => [dayKey(e.date), e.title, e.category, e.description, e.amount])
    ];
    const csv = "\uFEFF" + rows.map((r) => r.map(esc).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8;" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `spendwise-${todayStr()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const listToShow = page === "dashboard" ? expenses.slice(0, 5) : sorted;

  // Not logged in: show login / signup (must stay below all hooks)
  if (!user) return <Auth onAuth={handleAuth} />;

  return (
    <div className="app">

      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon"><Wallet /></div>
          <h2>SpendWise</h2>
        </div>

        <p className="menu-label">WORKSPACE</p>

        <div
          className={`menu ${page === "dashboard" ? "active" : ""}`}
          onClick={() => setPage("dashboard")}
        >
          <TrendingUp size={19} />
          Dashboard
        </div>

        <div
          className={`menu ${page === "transactions" ? "active" : ""}`}
          onClick={() => setPage("transactions")}
        >
          <Receipt size={19} />
          Transactions
        </div>

        <div className="menu" onClick={logout}>
          <LogOut size={19} />
          Log out
        </div>

        <div className="sidebar-bottom">
          <div className="profile-circle">{user.name[0].toUpperCase()}</div>
          <div>
            <h4>{user.name}</h4>
            <p>{user.email}</p>
          </div>
        </div>
      </aside>

      <main className="main">

        <header className="topbar">
          <div>
            <p className="welcome">{page === "dashboard" ? "OVERVIEW" : "HISTORY"}</p>
            <h1>{page === "dashboard" ? "Dashboard" : "Transactions"}</h1>
            <p className="subtitle">
              {page === "dashboard"
                ? `Welcome back, ${user.name.split(" ")[0]}! Here's your financial summary.`
                : "Search, filter, edit and export everything you've recorded."}
            </p>
          </div>

          <button className="add-btn" onClick={toggleForm}>
            {showForm ? <X size={18} /> : <Plus size={18} />}
            {showForm ? "Close" : "Add Expense"}
          </button>
        </header>

        {error && <div className="error">{error}</div>}

        {showForm && (
          <section className={`form-card ${editingId ? "editing" : ""}`}>
            <h2>{editingId ? "Edit expense" : "Add New Expense"}</h2>
            <p className="form-subtitle">
              {editingId ? "Update the details and save your changes." : "Enter your transaction details below."}
            </p>

            <form onSubmit={saveExpense}>

              <div className="form-group">
                <label>Expense Title</label>
                <input
                  type="text"
                  placeholder="e.g. Grocery shopping"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  maxLength={100}
                  required
                />
              </div>

              <div className="form-group">
                <label>Amount (₹)</label>
                <input
                  type="number"
                  placeholder="Enter amount"
                  min="0.01"
                  step="0.01"
                  value={form.amount}
                  onChange={(e) => setForm({ ...form, amount: e.target.value })}
                  required
                />
              </div>

              <div className="form-group">
                <label>Category</label>
                <select
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                >
                  {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
                </select>
              </div>

              <div className="form-group">
                <label>Date</label>
                <input
                  type="date"
                  value={form.date}
                  max={todayStr()}
                  onChange={(e) => setForm({ ...form, date: e.target.value })}
                  required
                />
              </div>

              <div className="form-group">
                <label>Description</label>
                <input
                  type="text"
                  placeholder="Optional description"
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  maxLength={200}
                />
              </div>

              <div className="form-actions">
                <button type="submit" className="add-btn">
                  <Plus size={17} /> {editingId ? "Save changes" : "Save Expense"}
                </button>
                <button type="button" className="btn-ghost" onClick={closeForm}>Cancel</button>
              </div>

            </form>
          </section>
        )}

        {page === "dashboard" && (
          <>
            <section className="stats">

              <div className="stat-card">
                <div className="stat-top">
                  <div className="stat-icon purple"><Wallet /></div>
                  <span className="stat-tag">OVERALL</span>
                </div>
                <p>Total Expenses</p>
                <h2>{formatMoney(total)}</h2>
                <span className="stat-note">All recorded spending</span>
              </div>

              <div className="stat-card">
                <div className="stat-top">
                  <div className="stat-icon green"><TrendingUp /></div>
                  <span className="stat-tag">TODAY</span>
                </div>
                <p>Today's Spending</p>
                <h2>{formatMoney(todayTotal)}</h2>
                <span className="stat-note">Your daily expenses</span>
              </div>

              <div className="stat-card">
                <div className="stat-top">
                  <div className="stat-icon orange"><Receipt /></div>
                  <span className="stat-tag">MONTHLY</span>
                </div>
                <p>This Month</p>
                <h2>{formatMoney(monthlyTotal)}</h2>
                <span className="stat-note">Current month spending</span>
              </div>

              <div className="stat-card">
                <div className="stat-top">
                  <div className="stat-icon blue"><CalendarDays /></div>
                  <span className="stat-tag">RECORDS</span>
                </div>
                <p>Transactions</p>
                <h2>{expenses.length}</h2>
                <span className="stat-note">
                  {categoryCount} {categoryCount === 1 ? "category" : "categories"} used
                </span>
              </div>

            </section>

            <section className="charts">
              <div className="panel">
                <h3>Spending by category</h3>
                {byCategory.length === 0 ? (
                  <p className="chart-empty">Add an expense to see your breakdown.</p>
                ) : (
                  <div className="chart-box">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={byCategory}
                          dataKey="value"
                          nameKey="name"
                          innerRadius={55}
                          outerRadius={90}
                          paddingAngle={2}
                        >
                          {byCategory.map((_, i) => (
                            <Cell key={i} fill={COLORS[i % COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip formatter={(v) => formatMoney(v)} />
                        <Legend />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>

              <div className="panel">
                <h3>Last 7 days</h3>
                <div className="chart-box">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={last7}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8e5" />
                      <XAxis dataKey="day" tickLine={false} axisLine={false} />
                      <YAxis tickLine={false} axisLine={false} width={50} />
                      <Tooltip formatter={(v) => formatMoney(v)} />
                      <Bar dataKey="total" name="Spent" fill="#0f6b57" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </section>
          </>
        )}

        <section className="transactions">

          <div className="section-heading">
            <div>
              <h2>{page === "dashboard" ? "Recent Transactions" : "All Transactions"}</h2>
              <p>
                {page === "dashboard"
                  ? "Your latest five entries."
                  : "Keep track of where your money goes."}
              </p>
            </div>
            <span className="record-count">
              {page === "dashboard" ? expenses.length : filtered.length} Records
            </span>
          </div>

          {page === "transactions" && (
            <>
              <div className="mini-stats">
                <div className="mini">
                  <span>{hasFilters ? "Total (filtered)" : "Total spent"}</span>
                  <strong>{formatMoney(fTotal)}</strong>
                  <small>{filtered.length} {filtered.length === 1 ? "transaction" : "transactions"}</small>
                </div>
                <div className="mini">
                  <span>Average per expense</span>
                  <strong>{formatMoney(fAvg)}</strong>
                  <small>Across the current view</small>
                </div>
                <div className="mini">
                  <span>Largest expense</span>
                  <strong>{fMax ? formatMoney(fMax.amount) : "—"}</strong>
                  <small>{fMax ? fMax.title : "Nothing to show yet"}</small>
                </div>
              </div>

              <div className="chips">
                <button className={`chip ${filterCat === "All" ? "on" : ""}`} onClick={() => setFilterCat("All")}>
                  All<b>{expenses.length}</b>
                </button>
                {CATEGORIES.filter((c) => catCounts[c]).map((c) => (
                  <button
                    key={c}
                    className={`chip ${filterCat === c ? "on" : ""}`}
                    onClick={() => setFilterCat(c)}
                  >
                    {c}<b>{catCounts[c]}</b>
                  </button>
                ))}
              </div>

              <div className="filters">
                <input
                  placeholder="Search by title or description"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
                <select value={month} onChange={(e) => setMonth(e.target.value)}>
                  <option value="all">All time</option>
                  {months.map((m) => <option key={m} value={m}>{monthLabel(m)}</option>)}
                </select>
                <select value={sort} onChange={(e) => setSort(e.target.value)}>
                  <option value="newest">Newest first</option>
                  <option value="oldest">Oldest first</option>
                  <option value="high">Highest amount</option>
                  <option value="low">Lowest amount</option>
                </select>
                {hasFilters && (
                  <button className="btn-ghost" onClick={clearFilters}><X size={16} /> Clear filters</button>
                )}
                <button className="btn-ghost" onClick={exportCSV} disabled={!sorted.length}>
                  <Download size={16} /> Export CSV
                </button>
              </div>
            </>
          )}

          {loading ? (
            <div className="empty">Loading expenses...</div>
          ) : listToShow.length === 0 ? (
            <div className="empty">
              <div className="empty-icon"><Receipt size={30} /></div>
              <h3>{expenses.length === 0 ? "No transactions yet" : "No matching transactions"}</h3>
              <p>
                {expenses.length === 0
                  ? "Start tracking your expenses by adding your first transaction."
                  : "Nothing matches your current filters."}
              </p>
              {expenses.length === 0 ? (
                <button className="add-btn" onClick={toggleForm}>
                  <Plus size={17} /> Add First Expense
                </button>
              ) : (
                <button className="btn-ghost" onClick={clearFilters}>Clear filters</button>
              )}
            </div>
          ) : (

            <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>EXPENSE</th>
                    <th>CATEGORY</th>
                    <th>DATE</th>
                    <th>AMOUNT</th>
                    <th>ACTION</th>
                  </tr>
                </thead>

                <tbody>
                  {listToShow.map((item) => (
                    <tr key={item._id}>
                      <td>
                        <strong>{item.title}</strong>
                        <small>{item.description || "No description"}</small>
                      </td>

                      <td>
                        <span className={`category cat-${item.category}`}>{item.category}</span>
                      </td>

                      <td>
                        {new Date(item.date).toLocaleDateString("en-IN")}
                      </td>

                      <td className="amount">
                        {formatMoney(item.amount)}
                      </td>

                      <td>
                        <div className="row-actions">
                          <button
                            className="edit-btn"
                            onClick={() => openEdit(item)}
                            title="Edit expense"
                            aria-label="Edit expense"
                          >
                            <Pencil size={16} />
                          </button>
                          <button
                            className="delete-btn"
                            onClick={() => deleteExpense(item._id)}
                            title="Delete expense"
                            aria-label="Delete expense"
                          >
                            <Trash2 size={17} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

        </section>

        <footer>
          SpendWise © 2026 | Smart Personal Expense Management
        </footer>

      </main>
    </div>
  );
}

export default App;