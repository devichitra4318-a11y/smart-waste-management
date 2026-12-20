import { Component, useEffect, useState } from "react";
import { Navigate, NavLink, Route, Routes, useNavigate, useParams } from "react-router-dom";
import { api } from "./services/api";
import { useAuth } from "./context/AuthContext";

class ErrorBoundary extends Component {
  constructor(props) { super(props); this.state = { failed: false }; }
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error) {
    console.error("Application render error:", error);
  }
  render() {
    return this.state.failed
      ? <main className="error-page"><div className="panel-card"><span className="eyebrow">Unexpected error</span><h1>We could not load this page.</h1><p>Your data is safe. Refresh to try again.</p><button onClick={() => window.location.reload()}>Reload application</button></div></main>
      : this.props.children;
  }
}

function Logo() {
  return <NavLink className="brand" to="/"><span className="brand-mark">SWM</span><span>Smart Waste Management<small>Smart Waste Management Portal</small></span></NavLink>;
}

function Layout({ children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  function handleLogout() {
    logout();
    navigate("/login", { replace: true });
  }
  const dashboard = user?.role === "ADMIN" ? "/admin" : "/dashboard";
  return <div className="app-shell">
    <div className="portal-strip"><span>Government Smart Waste Management · Citizen Services</span><span>Waste complaints & public sanitation</span></div>
    <header className="navbar">
      <Logo />
      <button className="menu-button" aria-label="Toggle navigation" aria-expanded={open} onClick={() => setOpen(!open)}>☰</button>
      <nav className={open ? "nav-links open" : "nav-links"} onClick={() => setOpen(false)}>
        {user ? <>
          <NavLink to={dashboard}>Dashboard</NavLink>
          {user.role === "ADMIN"
            ? <><NavLink to="/admin/reports">All reports</NavLink><NavLink to="/admin/report">Submit report</NavLink><NavLink to="/admin/manage">Admin management</NavLink><NavLink to="/notifications">Notifications</NavLink><NavLink to="/profile">Profile</NavLink></>
            : <><NavLink to="/report">Report garbage</NavLink><NavLink to="/my-reports">My reports</NavLink><NavLink to="/notifications">Notifications</NavLink><NavLink to="/profile">Profile</NavLink></>}
          <button className="nav-logout" onClick={handleLogout}>Log out</button>
        </> : <><NavLink to="/login">Log in</NavLink><NavLink className="button button-small" to="/register">Create account</NavLink></>}
      </nav>
    </header>
    <main>{children}</main>
    <footer><Logo /><div><strong>Smart Waste Management</strong><p>Official Smart Waste Management Portal for waste complaints, collection tracking and citizen support.</p></div><div><strong>Citizen services</strong><span>Waste complaints · Status tracking · Municipal notifications</span></div></footer>
  </div>;
}

function Protected({ children, role }) {
  const { user, loading } = useAuth();
  if (loading) return <Loading label="Restoring your session..." />;
  if (!user) return <Navigate to="/login" replace />;
  if (role && user.role !== role) return <Navigate to={user.role === "ADMIN" ? "/admin" : "/dashboard"} replace />;
  return children;
}

function Loading({ label = "Loading..." }) {
  return <section className="state-page"><div className="spinner" /><p>{label}</p></section>;
}

function Message({ type = "error", children }) {
  return <div role={type === "error" ? "alert" : "status"} className={`message ${type}`}>{children}</div>;
}

function Home() {
  return <>
    <section className="hero">
      <div className="hero-copy"><span className="eyebrow">Smart Waste Management · Citizen Services</span><h1>Waste reporting,<br /><em>made accountable.</em></h1><p>Report garbage in your locality, follow its progress and help municipal teams keep every neighborhood clean.</p><div className="hero-actions"><NavLink className="button" to="/register">Create your account</NavLink><NavLink className="text-link" to="/login">Already registered? Log in →</NavLink></div></div>
      <div className="hero-visual"><div className="visual-grid" /><div className="status-card"><span>Collection progress</span><strong>Reported → Collected</strong><div className="progress"><i /><i /><i /></div><small>Every update is recorded</small></div></div>
    </section>
    <section className="feature-section"><span className="eyebrow">Simple by design</span><h2>From report to resolution</h2><div className="feature-grid"><article><b>01</b><h3>Report</h3><p>Describe the location and waste type in a few clear fields.</p></article><article><b>02</b><h3>Track</h3><p>Follow status changes and receive in-app updates.</p></article><article><b>03</b><h3>Resolve</h3><p>Municipal administrators coordinate collection through to completion.</p></article></div></section>
  </>;
}

function PasswordInput({ label, value, onChange, name, required = true, autoComplete = "current-password" }) {
  const [visible, setVisible] = useState(false);
  return <label>{label}<span className="password-field"><input name={name} required={required} minLength={name === "password" || name === "newPassword" ? 8 : undefined} type={visible ? "text" : "password"} value={value} onChange={onChange} autoComplete={autoComplete} /><button type="button" aria-label={visible ? "Hide password" : "Show password"} onClick={() => setVisible(!visible)}>{visible ? "Hide" : "Show"}</button></span></label>;
}

function AuthPage({ mode }) {
  const { authenticate } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: "", email: "", password: "", confirmPassword: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  function change(e) { setForm({ ...form, [e.target.name]: e.target.value }); }
  async function submit(e) {
    e.preventDefault(); setError(""); setBusy(true);
    try {
      const response = mode === "register" ? await api.register(form) : await api.login(form);
      authenticate(response);
      navigate(response.data.user.role === "ADMIN" ? "/admin" : "/dashboard", { replace: true });
    } catch (err) { setError(err.details?.map(d => d.message).join(" ") || err.message); }
    finally { setBusy(false); }
  }
  const register = mode === "register";
  return <section className="auth-page"><div className="auth-intro"><span className="eyebrow">Smart Waste Management</span><h1>{register ? "Create your account." : "Welcome back."}</h1><p>{register ? "Join a more accountable, responsive municipal reporting system." : "Sign in to report waste, track updates and manage your profile."}</p></div><div className="auth-card"><span className="eyebrow">{register ? "New account" : "Secure login"}</span><h2>{register ? "Register" : "Log in"}</h2>{error && <Message>{error}</Message>}<form onSubmit={submit}>
    {register && <label>Full name<input name="name" required minLength="2" value={form.name} onChange={change} autoComplete="name" /></label>}
    <label>Email address<input name="email" required type="email" value={form.email} onChange={change} autoComplete="email" /></label>
    <PasswordInput label="Password" name="password" value={form.password} onChange={change} />
    {register && <PasswordInput label="Confirm password" name="confirmPassword" value={form.confirmPassword} onChange={change} autoComplete="new-password" />}
    {!register && <NavLink className="forgot-link" to="/forgot-password">Forgot password?</NavLink>}
    <button disabled={busy}>{busy ? "Please wait..." : register ? "Create account" : "Log in"}</button>
  </form><p className="auth-switch">{register ? "Already have an account?" : "New to Smart Waste?"} <NavLink to={register ? "/login" : "/register"}>{register ? "Log in" : "Create account"}</NavLink></p></div></section>;
}

function ForgotPassword() {
  const [email, setEmail] = useState(""); const [message, setMessage] = useState(""); const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  async function submit(e) { e.preventDefault(); setError(""); setMessage(""); setBusy(true); try { const r=await api.forgotPassword(email); setMessage(r.message); } catch(err){setError(err.message);} finally{setBusy(false);} }
  return <section className="auth-page compact"><div className="auth-card"><span className="eyebrow">Account recovery</span><h1>Forgot your password?</h1><p>Enter your registered email. If it exists, we will send a secure reset link.</p>{message&&<Message type="success">{message}</Message>} {error&&<Message>{error}</Message>}<form onSubmit={submit}><label>Email address<input type="email" required value={email} onChange={e=>setEmail(e.target.value)} /></label><button disabled={busy}>{busy?"Sending...":"Send reset link"}</button></form><NavLink className="text-link" to="/login">← Back to login</NavLink></div></section>;
}

function ResetPassword() {
  const { token }=useParams(); const navigate=useNavigate(); const [form,setForm]=useState({password:"",confirmPassword:""}); const [message,setMessage]=useState(""); const [error,setError]=useState(""); const [busy,setBusy]=useState(false);
  async function submit(e){e.preventDefault();setError("");setBusy(true);try{await api.resetPassword(token,form);setMessage("Password reset successfully. You can now log in.");setTimeout(()=>navigate("/login",{replace:true}),1800);}catch(err){setError(err.message);}finally{setBusy(false);}}
  return <section className="auth-page compact"><div className="auth-card"><span className="eyebrow">Secure reset</span><h1>Choose a new password</h1>{message&&<Message type="success">{message}</Message>}{error&&<Message>{error}</Message>}<form onSubmit={submit}><PasswordInput label="New password" name="password" value={form.password} onChange={e=>setForm({...form,password:e.target.value})} autoComplete="new-password"/><PasswordInput label="Confirm new password" name="confirmPassword" value={form.confirmPassword} onChange={e=>setForm({...form,confirmPassword:e.target.value})} autoComplete="new-password"/><button disabled={busy}>{busy?"Updating...":"Reset password"}</button></form></div></section>;
}

function ReportForm() {
  const [form,setForm]=useState({area:"",landmark:"",description:"",wasteType:"Household"}); const [message,setMessage]=useState(""); const [error,setError]=useState(""); const [busy,setBusy]=useState(false);
  async function submit(e){e.preventDefault();setError("");setMessage("");setBusy(true);try{const r=await api.createReport(form);setMessage(`Report ${r.data.reportId} was submitted.`);setForm({area:"",landmark:"",description:"",wasteType:"Household"});}catch(err){setError(err.details?.map(d=>d.message).join(" ")||err.message);}finally{setBusy(false);}}
  return <section className="page"><PageHeading eyebrow="New report" title="Report garbage" description="Add precise text-based location details so the collection team can act." />{message&&<Message type="success">{message}</Message>}{error&&<Message>{error}</Message>}<form className="wide-form" onSubmit={submit}><div className="form-grid"><label>Area<input required value={form.area} onChange={e=>setForm({...form,area:e.target.value})}/></label><label>Landmark<input required value={form.landmark} onChange={e=>setForm({...form,landmark:e.target.value})}/></label></div><label>Description<textarea required minLength="10" value={form.description} onChange={e=>setForm({...form,description:e.target.value})}/></label><label>Waste type<select value={form.wasteType} onChange={e=>setForm({...form,wasteType:e.target.value})}><option>Household</option><option>Plastic</option><option>Construction</option><option>Other</option></select></label><button disabled={busy}>{busy?"Submitting...":"Submit report"}</button></form></section>;
}

function PageHeading({eyebrow,title,description}) { return <header className="page-heading"><span className="eyebrow">{eyebrow}</span><h1>{title}</h1>{description&&<p>{description}</p>}</header>; }

function Reports({admin=false}) {
  const [data,setData]=useState([]); const [pagination,setPagination]=useState({}); const [query,setQuery]=useState({search:"",status:"",wasteType:"",page:1}); const [loading,setLoading]=useState(true); const [error,setError]=useState("");
  async function load(input=query){setLoading(true);setError("");const params=new URLSearchParams({page:input.page,limit:10,...(input.search?{search:input.search}:{}),...(input.status?{status:input.status}:{}),...(input.wasteType?{wasteType:input.wasteType}:{})});try{const r=admin?await api.reports(`?${params}`):await api.myReports(`?${params}`);setData(r.data);setPagination(r.pagination);}catch(err){setError(err.message);}finally{setLoading(false);}}
  useEffect(()=>{load();},[query.page]);
  function search(e){e.preventDefault();const next={...query,page:1};setQuery(next);load(next);}
  return <section className="page"><PageHeading eyebrow={admin?"Municipal operations":"Your activity"} title={admin?"All reports":"My reports"} description={admin?"Search and manage reports submitted across the municipality.":"Review reports you submitted and track their progress."}/><form className="filter-bar" onSubmit={search}><input aria-label="Search reports" placeholder="Search report ID, area or landmark" value={query.search} onChange={e=>setQuery({...query,search:e.target.value})}/><select value={query.status} onChange={e=>setQuery({...query,status:e.target.value})}><option value="">All statuses</option><option>Reported</option><option>In Progress</option><option>Collected</option></select><select value={query.wasteType} onChange={e=>setQuery({...query,wasteType:e.target.value})}><option value="">All waste types</option><option>Household</option><option>Plastic</option><option>Construction</option><option>Other</option></select><button>Search</button></form>{error&&<Message>{error}</Message>} {loading?<Loading label="Loading reports..."/>:<>{data.length?<div className="report-grid">{data.map(r=><article className="report-card" key={r._id}><div><span className={`status status-${r.status.replaceAll(" ","-").toLowerCase()}`}>{r.status}</span><small>{r.reportId}</small></div><h3>{r.area}</h3><p>{r.landmark} · {r.wasteType}</p><NavLink to={`/reports/${r._id}`}>View report →</NavLink></article>)}</div>:<div className="empty-state"><h3>No reports found</h3><p>Try changing your search or filters.</p></div>}<div className="pagination"><button disabled={!pagination.hasPrevPage} onClick={()=>setQuery({...query,page:query.page-1})}>Previous</button><span>Page {pagination.page||1} of {pagination.totalPages||1}</span><button disabled={!pagination.hasNextPage} onClick={()=>setQuery({...query,page:query.page+1})}>Next</button></div></>}</section>;
}

function ReportDetails() {
  const {id}=useParams(); const {user}=useAuth(); const navigate=useNavigate(); const [report,setReport]=useState(null); const [status,setStatus]=useState("In Progress"); const [editing,setEditing]=useState(false); const [editForm,setEditForm]=useState({}); const [error,setError]=useState(""); const [busy,setBusy]=useState(false);
  useEffect(()=>{api.report(id).then(r=>{setReport(r.data);setStatus(r.data.status==="Reported"?"In Progress":"Collected");}).catch(e=>setError(e.message));},[id]);
  async function changeStatus(){setBusy(true);setError("");try{const r=await api.updateStatus(id,status);setReport(r.data);}catch(e){setError(e.message);}finally{setBusy(false);}}
  async function saveEdit(e){e.preventDefault();setBusy(true);try{const r=await api.updateReport(id,editForm);setReport(r.data);setEditing(false);}catch(e){setError(e.message);}finally{setBusy(false);}}
  async function remove(){if(!window.confirm("Delete this report? This action cannot be undone."))return;setBusy(true);try{await api.deleteReport(id);navigate(user.role==="ADMIN"?"/admin/reports":"/my-reports",{replace:true});}catch(e){setError(e.message);}finally{setBusy(false);}}
  if(error&&!report)return <section className="page"><Message>{error}</Message></section>; if(!report)return <Loading label="Loading report details..."/>;
  return <section className="page"><PageHeading eyebrow="Report details" title={report.reportId} description={`${report.area} · ${report.landmark}`} />{error&&<Message>{error}</Message>}<div className="detail-grid"><article className="detail-card"><span className={`status status-${report.status.replaceAll(" ","-").toLowerCase()}`}>{report.status}</span><h2>{report.area}</h2><p className="muted">{report.landmark}</p><p>{report.description}</p><small>Waste type: {report.wasteType}</small></article><article className="detail-card"><h2>Status history</h2>{report.statusHistory?.map((h,i)=><div className="timeline" key={i}><i/><span>{h.status}<small>{new Date(h.changedAt).toLocaleString()}</small></span></div>)}</article></div>
    {user.role==="USER"&&report.status==="Reported"&&!editing&&<button onClick={()=>{setEditForm({area:report.area,landmark:report.landmark,description:report.description,wasteType:report.wasteType});setEditing(true);}}>Edit report</button>}
    {editing&&<form className="wide-form" onSubmit={saveEdit}><label>Area<input required value={editForm.area} onChange={e=>setEditForm({...editForm,area:e.target.value})}/></label><label>Landmark<input required value={editForm.landmark} onChange={e=>setEditForm({...editForm,landmark:e.target.value})}/></label><label>Description<textarea required minLength="10" value={editForm.description} onChange={e=>setEditForm({...editForm,description:e.target.value})}/></label><button disabled={busy}>Save changes</button></form>}
    {user.role==="ADMIN"&&<div className="action-panel"><label>Advance status<select value={status} onChange={e=>setStatus(e.target.value)}><option value="In Progress">In Progress</option><option value="Collected">Collected</option></select></label><button disabled={busy} onClick={changeStatus}>Update status</button></div>}
    {(user.role==="ADMIN"||report.status==="Reported")&&<button className="button-danger" disabled={busy} onClick={remove}>Delete report</button>}
  </section>;
}

function Dashboard({admin=false}) {
  const [stats,setStats]=useState(null); const [error,setError]=useState("");
  useEffect(()=>{(admin?api.stats():api.myReports("?page=1&limit=100")).then(r=>{if(admin)setStats(r.data);else{const items=r.data;setStats({total:r.pagination.totalItems,reported:items.filter(i=>i.status==="Reported").length,inProgress:items.filter(i=>i.status==="In Progress").length,collected:items.filter(i=>i.status==="Collected").length});}}).catch(e=>setError(e.message));},[admin]);
  if(error)return <section className="page"><Message>{error}</Message></section>; if(!stats)return <Loading label="Loading dashboard..."/>;
  return <section className="page"><PageHeading eyebrow={admin?"Municipal overview":"Personal overview"} title={admin?"Admin dashboard":"My dashboard"} description={admin?"Live collection activity from MongoDB.":"A clear view of your reports and their current status."}/><div className="stat-grid">{["total","reported","inProgress","collected"].map((key,i)=><article className="stat-card" key={key}><span>{["Total reports","Reported","In progress","Collected"][i]}</span><strong>{stats[key]}</strong></article>)}</div><NavLink className="button" to={admin?"/admin/reports":"/report"}>{admin?"Manage reports":"Submit a report"}</NavLink></section>;
}

function Notifications() {
  const [items,setItems]=useState([]); const [loading,setLoading]=useState(true); const [error,setError]=useState("");
  useEffect(() => {
    let active = true;
    api.notifications()
      .then(r => { if (active) setItems(r.data); })
      .catch(e => { if (active) setError(e.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);
  async function readAll(){try{await api.markAllRead();setItems(items.map(i=>({...i,isRead:true})));}catch(e){setError(e.message);}}
  async function read(id){try{await api.markNotificationRead(id);setItems(items.map(i=>i._id===id?{...i,isRead:true}:i));}catch(e){setError(e.message);}}
  if(loading)return <Loading label="Loading notifications..."/>;
  return <section className="page"><PageHeading eyebrow="Updates" title="Notifications" description="Status changes and collection activity for your reports." />{error&&<Message>{error}</Message>}<button onClick={readAll}>Mark all read</button><div className="notification-list">{items.map(i=><article className={i.isRead?"notification":"notification unread"} key={i._id}><span>{i.isRead?"Read":"New"}</span><p>{i.message}</p>{!i.isRead&&<button onClick={()=>read(i._id)}>Mark read</button>}</article>)}</div>{!items.length&&<div className="empty-state"><h3>No notifications</h3><p>Updates will appear here when your report status changes.</p></div>}</section>;
}

function Profile() {
  const {user}=useAuth(); const [form,setForm]=useState({name:user.name,email:user.email,currentPassword:"",newPassword:"",confirmPassword:""}); const [message,setMessage]=useState(""); const [error,setError]=useState(""); const [busy,setBusy]=useState(false);
  async function submit(e){e.preventDefault();setError("");setMessage("");setBusy(true);try{await api.profile(form);setMessage("Profile updated successfully.");setForm({...form,currentPassword:"",newPassword:"",confirmPassword:""});}catch(err){setError(err.details?.map(d=>d.message).join(" ")||err.message);}finally{setBusy(false);}}
  return <section className="page"><PageHeading eyebrow="Account" title="Profile & password" description="Update your details or change your password." />{message&&<Message type="success">{message}</Message>}{error&&<Message>{error}</Message>}<form className="wide-form" onSubmit={submit}><div className="form-grid"><label>Name<input required value={form.name} onChange={e=>setForm({...form,name:e.target.value})}/></label><label>Email<input required type="email" value={form.email} onChange={e=>setForm({...form,email:e.target.value})}/></label></div><h2>Change password</h2><PasswordInput label="Current password" name="currentPassword" value={form.currentPassword} onChange={e=>setForm({...form,currentPassword:e.target.value})}/><PasswordInput label="New password" name="newPassword" value={form.newPassword} onChange={e=>setForm({...form,newPassword:e.target.value})} autoComplete="new-password"/><PasswordInput label="Confirm new password" name="confirmPassword" value={form.confirmPassword} onChange={e=>setForm({...form,confirmPassword:e.target.value})} autoComplete="new-password"/><button disabled={busy}>{busy?"Saving...":"Save profile"}</button></form></section>;
}

function AdminManagement() {
  const [accounts,setAccounts]=useState([]); const [form,setForm]=useState({name:"",email:"",temporaryPassword:"",confirmPassword:""});
  const [loading,setLoading]=useState(true); const [busy,setBusy]=useState(false); const [message,setMessage]=useState(""); const [error,setError]=useState("");
  useEffect(() => {
    let active=true;
    api.adminAccounts().then(r=>{if(active)setAccounts(r.data);}).catch(e=>{if(active)setError(e.message);}).finally(()=>{if(active)setLoading(false);});
    return ()=>{active=false;};
  }, []);
  async function create(e){
    e.preventDefault();setError("");setMessage("");setBusy(true);
    try{
      const r=await api.createAdmin(form);
      setAccounts([...accounts,r.data.admin]);setForm({name:"",email:"",temporaryPassword:"",confirmPassword:""});
      setMessage("Administrator account created successfully.");
    }catch(err){setError(err.details?.map(d=>d.message).join(" ")||err.message);}
    finally{setBusy(false);}
  }
  async function setStatus(id,isActive){
    setError("");setMessage("");setBusy(true);
    try{
      const r=await api.updateAdminStatus(id,isActive);
      setAccounts(accounts.map(account=>account.id===id?r.data.admin:account));
      setMessage(`Administrator account ${isActive?"reactivated":"deactivated"} successfully.`);
    }catch(err){setError(err.message);}
    finally{setBusy(false);}
  }
  return <section className="page"><PageHeading eyebrow="Access management" title="Admin account management" description="Create additional administrator accounts and manage their access."/>
    {message&&<Message type="success">{message}</Message>}{error&&<Message>{error}</Message>}
    <form className="wide-form" onSubmit={create}><h2>Create administrator</h2><div className="form-grid"><label>Name<input required value={form.name} onChange={e=>setForm({...form,name:e.target.value})}/></label><label>Email<input required type="email" value={form.email} onChange={e=>setForm({...form,email:e.target.value})}/></label></div><PasswordInput label="Temporary password" name="temporaryPassword" value={form.temporaryPassword} onChange={e=>setForm({...form,temporaryPassword:e.target.value})} autoComplete="new-password"/><PasswordInput label="Confirm temporary password" name="confirmPassword" value={form.confirmPassword} onChange={e=>setForm({...form,confirmPassword:e.target.value})} autoComplete="new-password"/><button disabled={busy}>{busy?"Saving...":"Create administrator"}</button></form>
    <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Name</th><th>Email</th><th>Status</th><th>Action</th></tr></thead><tbody>{accounts.map(account=><tr key={account.id}><td>{account.name}</td><td>{account.email}</td><td><span className={account.isActive?"status status-collected":"status"}>{account.isActive?"Active":"Inactive"}</span></td><td><button disabled={busy} onClick={()=>setStatus(account.id,!account.isActive)}>{account.isActive?"Deactivate":"Reactivate"}</button></td></tr>)}</tbody></table></div>
    {loading&&<Loading label="Loading administrator accounts..."/>}{!loading&&!accounts.length&&<div className="empty-state"><h3>No administrator accounts</h3></div>}
  </section>;
}

function NotFound(){return <section className="error-page"><div className="panel-card"><span className="eyebrow">404</span><h1>Page not found</h1><p>The page you requested does not exist.</p><NavLink className="button" to="/">Return home</NavLink></div></section>;}

function App() {
  return <ErrorBoundary><Layout><Routes>
    <Route path="/" element={<Home/>}/><Route path="/login" element={<AuthPage mode="login"/>}/><Route path="/register" element={<AuthPage mode="register"/>}/><Route path="/forgot-password" element={<ForgotPassword/>}/><Route path="/reset-password/:token" element={<ResetPassword/>}/>
    <Route path="/dashboard" element={<Protected><Dashboard/></Protected>}/><Route path="/report" element={<Protected><ReportForm/></Protected>}/><Route path="/my-reports" element={<Protected><Reports/></Protected>}/><Route path="/notifications" element={<Protected><Notifications/></Protected>}/><Route path="/profile" element={<Protected><Profile/></Protected>}/><Route path="/reports/:id" element={<Protected><ReportDetails/></Protected>}/>
    <Route path="/admin" element={<Protected role="ADMIN"><Dashboard admin/></Protected>}/><Route path="/admin/reports" element={<Protected role="ADMIN"><Reports admin/></Protected>}/><Route path="/admin/report" element={<Protected role="ADMIN"><ReportForm/></Protected>}/><Route path="/admin/manage" element={<Protected role="ADMIN"><AdminManagement/></Protected>}/><Route path="*" element={<NotFound/>}/>
  </Routes></Layout></ErrorBoundary>;
}

export default App;
