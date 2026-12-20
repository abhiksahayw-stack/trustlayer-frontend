import React, { useEffect, useMemo, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Activity, ArrowDownLeft, ArrowRight, Bell, BriefcaseBusiness, Check, CheckCheck,
  ChevronDown, ChevronRight, CircleDollarSign, ClipboardList, Copy, FileCode2,
  FileText, FolderKanban, Handshake, Home, LayoutDashboard, LockKeyhole, LogOut,
  Menu, MessageSquareText, Plus, Search, Send, Settings, ShieldCheck, Sparkles,
  UserRound, Users, Wallet, X, UploadCloud, Clock3, ExternalLink, MoreHorizontal
} from 'lucide-react'
import './styles.css'
import { supabase } from './supabase'

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:3000'

const mapApiProject = project => {
  const briefData = Array.isArray(project.project_ai_briefs)
    ? project.project_ai_briefs[0]
    : project.project_ai_briefs

  return {
    id: project.id,
    clientId: project.client_id,
    freelancerId: project.freelancer_id || '',
    title: project.title,
    description: project.description,
    status: project.status,
    createdAt: project.created_at,
    milestones: project.milestones || [],
    aiBrief: briefData?.analysis || null,
    analysisStatus: briefData?.status || 'pending',
    analysisError: briefData?.error_message || ''
  }
}


const DB = 'trustlayer_demo_v1'
const uid = () => String(Math.floor(100000 + Math.random() * 900000))
const now = () => new Date().toISOString()
const readDB = () => { try { return JSON.parse(localStorage.getItem(DB)) || {users:[],requests:[],projects:[],activities:[]} } catch { return {users:[],requests:[],projects:[],activities:[]} } }
const saveDB = d => localStorage.setItem(DB, JSON.stringify(d))
const initials = n => (n || 'TL').split(' ').filter(Boolean).slice(0,2).map(x=>x[0]).join('').toUpperCase()
const dateLabel = d => new Date(d).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'})
async function hashPassword(p) {
  if (window.crypto?.subtle) {
    const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(p))
    return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('')
  }
  return btoa(unescape(encodeURIComponent(p)))
}
function downloadCredentials(user) {
  const body = `TrustLayer account details\\nName: ${user.firstName} ${user.lastName}\\nUser ID: ${user.id}\\n\\nFor this demo, sign in using your password. Keep your password in a password manager.\\n`
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([body],{type:'text/plain'})); a.download = `trustlayer-account-${user.id}.txt`; a.click(); URL.revokeObjectURL(a.href)
}
function App() {
  const [db,setDb] = useState(readDB)
  const [session,setSession] = useState('')
  const [page,setPage] = useState('overview')
  const [authMode,setAuthMode] = useState('login')
  const [authError,setAuthError] = useState('')
  const [mobileNav,setMobileNav] = useState(false)
  const [query,setQuery] = useState('')
  const [searchResult,setSearchResult] = useState(null)
  const [searchBusy,setSearchBusy] = useState(false)
  const [modal,setModal] = useState('')
  const [toast,setToast] = useState('')
  const [selectedProject,setSelectedProject] = useState('')
  const [selectedClient,setSelectedClient] = useState('')
  const [draft,setDraft] = useState({})
  const [busy,setBusy] = useState(false)
  const [projectBusy,setProjectBusy] = useState(false)
  const [activityBusy,setActivityBusy] = useState(false)
  const [activityLogs,setActivityLogs] = useState([])
  useEffect(()=>saveDB(db),[db])
  useEffect(()=>{ if(toast){const t=setTimeout(()=>setToast(''),2800);return()=>clearTimeout(t)} },[toast])

  const loadProfile = async user => {
    const {data,error} = await supabase
      .from('profiles')
      .select('*')
      .eq('id',user.id)
      .single()

    if(error) throw error

    const profile = {
      id: data.public_id,
      authId: data.id,
      firstName: data.first_name,
      lastName: data.last_name,
      role: data.role || '',
      createdAt: data.created_at
    }

    setDb(d=>({...d,users:[...d.users.filter(u=>u.authId!==user.id),profile]}))
    setSession(user.id)
    setPage(profile.role?'overview':'role')
  }

  useEffect(()=>{
    let mounted = true

    supabase.auth.getSession().then(async ({data,error})=>{
      if(error) {
        if(mounted) setAuthError(error.message)
        return
      }
      if(data.session && mounted) {
        try { await loadProfile(data.session.user) }
        catch(err) { if(mounted) setAuthError('Could not load your profile: '+err.message) }
      }
    })

    const {data:{subscription}} = supabase.auth.onAuthStateChange(
      async (_event,authSession)=>{
        if(!mounted) return
        if(!authSession) {
          setSession('')
          return
        }
        try { await loadProfile(authSession.user) }
        catch(err) { if(mounted) setAuthError('Could not load your profile: '+err.message) }
      }
    )

    return ()=>{
      mounted=false
      subscription.unsubscribe()
    }
  },[])

  const me = db.users.find(u=>u.authId===session)
  const isClient = me?.role === 'client'
  const connectedIds = db.requests.filter(r=>r.status==='accepted' && (r.from===session || r.to===session)).map(r=>r.from===session?r.to:r.from)
  const people = db.users.filter(u=>connectedIds.includes(u.authId))
  const myProjects = db.projects.filter(p=>isClient?p.clientId===session:p.freelancerId===session)
  const myActivities = activityLogs.filter(a=>isClient?myProjects.some(p=>p.id===a.projectId):a.freelancerId===session)
  const pending = db.requests.filter(r=>r.to===session && r.status==='pending')
  const sent = db.requests.filter(r=>r.from===session && r.status==='pending')
  const nav = isClient ? [
    ['overview','Overview',LayoutDashboard],['projects','My projects',FolderKanban],['people','My freelancers',Users],['activity','Activity logs',Activity],['requests','Requests',ArrowDownLeft]
  ] : [
    ['overview','Overview',LayoutDashboard],['requests','Requests',ArrowDownLeft],['people','My clients',Users],['projects','Current projects',FolderKanban],['activity','Activity',Activity]
  ]
  const set = (k,v)=>setDraft(d=>({...d,[k]:v}))

  useEffect(()=>{
    if(!session) return

    let cancelled = false

    const loadProjects = async () => {
      setProjectBusy(true)

      try {
        const {data:{session:authSession}} = await supabase.auth.getSession()
        if(!authSession) return

        const response = await fetch(`${API_BASE}/api/projects`, {
          headers: {
            Authorization: `Bearer ${authSession.access_token}`
          }
        })

        const result = await response.json()

        if(!response.ok) throw new Error(result.message || 'Could not load projects.')

        if(!cancelled) {
          const projects = (result.projects || []).map(mapApiProject)

          setDb(d=>({
            ...d,
            projects:[
              ...d.projects.filter(p=>p.clientId!==session && p.freelancerId!==session),
              ...projects
            ]
          }))
        }
      } catch(err) {
        if(!cancelled) notify('Project loading failed: '+err.message)
      } finally {
        if(!cancelled) setProjectBusy(false)
      }
    }

    loadProjects()

    return ()=>{cancelled=true}
  },[session])

  // Load permanent activity records from the backend
  useEffect(()=>{
    if(!session) {
      setActivityLogs([])
      return
    }

    let cancelled = false

    const loadActivityLogs = async () => {
      try {
        const {data:{session:authSession}} = await supabase.auth.getSession()
        if(!authSession) return

        const response = await fetch(`${API_BASE}/api/activity-logs`, {
          headers:{
            Authorization:`Bearer ${authSession.access_token}`
          }
        })

        const result = await response.json()

        if(!response.ok) {
          throw new Error(result.error || result.message || 'Could not load activity logs.')
        }

        if(!cancelled) {
          setActivityLogs((result.activities || []).map(row=>({
            id:row.id,
            projectId:row.project_id,
            freelancerId:row.freelancer_id,
            description:row.technical_description,
            changes:row.changes || [],
            aiAnalysis:row.ai_analysis,
            aiStatus:row.ai_status,
            aiError:row.ai_error,
            fileName:row.file_name,
            fileUrl:row.file_url,
            createdAt:row.created_at
          })))
        }
      } catch(err) {
        if(!cancelled) notify('Activity loading failed: '+err.message)
      }
    }

    loadActivityLogs()

    return ()=>{cancelled=true}
  },[session])

  const update = fn => setDb(d=>{const n=structuredClone(d);fn(n);return n})
  const notify = s=>setToast(s)

  const loadConnectionRequests = async () => {
    const {data:{session:authSession}} = await supabase.auth.getSession()
    if(!authSession) return

    const response = await fetch(`${API_BASE}/api/connection-requests`, {
      headers:{Authorization:`Bearer ${authSession.access_token}`}
    })
    const result = await response.json()

    if(!response.ok) {
      throw new Error(result.error || "Could not load connection requests.")
    }

    const profiles = []
    const requests = (result.requests || []).map(row => {
      for(const profile of [row.from_profile,row.to_profile]) {
        if(profile) profiles.push({
          id:profile.public_id,
          authId:profile.id,
          firstName:profile.first_name,
          lastName:profile.last_name,
          role:profile.role || ''
        })
      }

      return {
        id:row.id,
        from:row.from_user_id,
        to:row.to_user_id,
        status:row.status,
        createdAt:row.created_at
      }
    })

    setDb(d=>({
      ...d,
      requests,
      users:[
        ...d.users.filter(u=>!profiles.some(p=>p.authId===u.authId)),
        ...profiles
      ]
    }))
  }

  useEffect(()=>{
    if(!session) {
      setDb(d=>({...d,requests:[]}))
      return
    }

    let cancelled = false

    const load = async () => {
      try {
        await loadConnectionRequests()
      } catch(err) {
        if(!cancelled) notify("Connection loading failed: "+err.message)
      }
    }

    load()
    return ()=>{cancelled=true}
  },[session])
  const logout = async ()=>{
    await supabase.auth.signOut()
    setSession('')
    setPage('overview')
    setAuthMode('login')
  }

  const doSignup = async e => {
    e.preventDefault()
    setAuthError('')
    setBusy(true)

    const f = new FormData(e.currentTarget)
    const firstName = String(f.get('firstName')).trim()
    const lastName = String(f.get('lastName')).trim()
    const email = String(f.get('email')).trim()
    const password = String(f.get('password'))
    const confirm = String(f.get('confirm'))

    if(password.length<8) {
      setBusy(false)
      setAuthError('Use at least 8 characters for your password.')
      return
    }
    if(password!==confirm) {
      setBusy(false)
      setAuthError('Passwords do not match.')
      return
    }

    const {data,error} = await supabase.auth.signUp({
      email,
      password,
      options:{
        data:{
          first_name:firstName,
          last_name:lastName
        }
      }
    })

    setBusy(false)

    if(error) {
      setAuthError(error.message)
      return
    }

    if(data.session) {
      try {
        await loadProfile(data.user)
        notify('Account created successfully.')
      } catch(err) {
        setAuthError('Account created, but profile loading failed: '+err.message)
      }
    } else {
      setAuthMode('login')
      setAuthError('Account created. Check your email to confirm your account, then sign in.')
    }
  }

  const doLogin = async e => {
    e.preventDefault()
    setAuthError('')
    setBusy(true)

    const f = new FormData(e.currentTarget)
    const email = String(f.get('email')).trim()
    const password = String(f.get('password'))

    const {data,error} = await supabase.auth.signInWithPassword({
      email,
      password
    })

    setBusy(false)

    if(error) {
      setAuthError(error.message)
      return
    }

    try {
      await loadProfile(data.user)
    } catch(err) {
      setAuthError('Signed in, but profile loading failed: '+err.message)
    }
  }

  const chooseRole = async role => {
    const {error} = await supabase
      .from('profiles')
      .update({role})
      .eq('id',session)

    if(error) {
      setAuthError('Could not save your role: '+error.message)
      return
    }

    setDb(d=>({
      ...d,
      users:d.users.map(u=>u.authId===session?{...u,role}:u)
    }))
    setPage('overview')
    notify(`Your ${role} workspace is ready.`)
  }
  const handleSearchChange = value => {
    const next = value.replace(/\\D/g,'').slice(0,6)
    setQuery(next)
    setSearchResult(null)

    if(next.length !== 6) return

    const lookup = async () => {
      setSearchBusy(true)
      try {
        const {data:{session:authSession}} = await supabase.auth.getSession()
        if(!authSession) throw new Error("Please sign in again.")

        const response = await fetch(
          `${API_BASE}/api/profiles/${next}`,
          {headers:{Authorization:`Bearer ${authSession.access_token}`}}
        )
        const result = await response.json()

        if(!response.ok) throw new Error(result.error || "Profile not found.")

        const profile = {
          id:result.profile.public_id,
          authId:result.profile.id,
          firstName:result.profile.first_name,
          lastName:result.profile.last_name,
          role:result.profile.role || ''
        }

        setSearchResult(profile)
        setDb(d=>({
          ...d,
          users:[...d.users.filter(u=>u.authId!==profile.authId),profile]
        }))
      } catch(err) {
        setSearchResult({notFound:true,message:err.message})
      } finally {
        setSearchBusy(false)
      }
    }

    lookup()
  }

  const sendRequest = async publicId => {
    try {
      const {data:{session:authSession}} = await supabase.auth.getSession()
      if(!authSession) throw new Error("Please sign in again.")

      const response = await fetch(`${API_BASE}/api/connection-requests`, {
        method:"POST",
        headers:{
          "Content-Type":"application/json",
          Authorization:`Bearer ${authSession.access_token}`
        },
        body:JSON.stringify({publicId})
      })

      const result = await response.json()
      if(!response.ok) throw new Error(result.error || "Could not send request.")

      await loadConnectionRequests()
      setQuery('')
      setSearchResult(null)
      notify("Connection request sent.")
    } catch(err) {
      notify(err.message)
    }
  }

  const respond = async (requestId,status) => {
    try {
      const {data:{session:authSession}} = await supabase.auth.getSession()
      if(!authSession) throw new Error("Please sign in again.")

      const response = await fetch(
        `${API_BASE}/api/connection-requests/${requestId}`,
        {
          method:"PATCH",
          headers:{
            "Content-Type":"application/json",
            Authorization:`Bearer ${authSession.access_token}`
          },
          body:JSON.stringify({status})
        }
      )

      const result = await response.json()
      if(!response.ok) throw new Error(result.error || "Could not update request.")

      await loadConnectionRequests()
      notify(status==='accepted'?'Connection accepted.':'Request declined.')
    } catch(err) {
      notify(err.message)
    }
  }
  const createProject = async e => {
    e.preventDefault()

    const title = draft.title?.trim()
    const description = draft.description?.trim()

    if(!title || !description) {
      notify('Add a project title and description.')
      return
    }

    setProjectBusy(true)

    try {
      const {data:{session:authSession}} = await supabase.auth.getSession()

      if(!authSession) throw new Error('Please sign in again.')

      const response = await fetch(`${API_BASE}/api/projects`, {
        method:'POST',
        headers:{
          'Content-Type':'application/json',
          Authorization:`Bearer ${authSession.access_token}`
        },
        body:JSON.stringify({title,description})
      })

      const result = await response.json()

      if(!response.ok) {
        throw new Error(result.message || 'Project creation failed.')
      }

      const project = mapApiProject({
        ...result.project,
        project_ai_briefs: [{
          analysis:result.analysis,
          status:result.analysisStatus || 'pending',
          error_message:null
        }]
      })

      setDb(d=>({
        ...d,
        projects:[...d.projects.filter(p=>p.id!==project.id),project]
      }))

      setDraft({})
      setModal('')

      if(result.analysisStatus === 'completed') {
        notify('Project created and Gemini analysis completed!')
      } else {
        notify('Project created, but AI analysis needs attention.')
      }

    } catch(err) {
      notify('Could not create project: '+err.message)
    } finally {
      setProjectBusy(false)
    }
  }
  const createActivity = async e => {
    e.preventDefault()

    const projectId = draft.projectId
    const description = draft.activityDescription?.trim()
    const changes = (draft.activityChanges || '')
      .split('\n')
      .map(item=>item.trim())
      .filter(Boolean)
    const file = draft.activityFile

    if(!projectId || !description) {
      notify('Select a project and describe your work.')
      return
    }

    if(!file) {
      notify('Please attach a proof-of-work file.')
      return
    }

    if(file.size > 12 * 1024 * 1024) {
      notify('The file must be smaller than 12 MB.')
      return
    }

    setActivityBusy(true)

    try {
      const {data:{session:authSession}} = await supabase.auth.getSession()
      if(!authSession) throw new Error('Please sign in again.')

      const formData = new FormData()
      formData.append('description', description)
      formData.append('changes', JSON.stringify(changes))
      formData.append('file', file)

      const response = await fetch(
        `${API_BASE}/api/projects/${projectId}/activity-logs`,
        {
          method:'POST',
          headers:{
            Authorization:`Bearer ${authSession.access_token}`
          },
          body:formData
        }
      )

      const result = await response.json()

      if(!response.ok) {
        throw new Error(result.error || result.message || 'Activity submission failed.')
      }

      // Refresh the permanent records after successful submission
      const refreshResponse = await fetch(`${API_BASE}/api/activity-logs`, {
        headers:{
          Authorization:`Bearer ${authSession.access_token}`
        }
      })

      const refreshResult = await refreshResponse.json()

      if(!refreshResponse.ok) {
        throw new Error('Submission saved, but activity refresh failed. Reopen the page to reload it.')
      }

      setActivityLogs((refreshResult.activities || []).map(row=>({
        id:row.id,
        projectId:row.project_id,
        freelancerId:row.freelancer_id,
        description:row.technical_description,
        changes:row.changes || [],
        aiAnalysis:row.ai_analysis,
        aiStatus:row.ai_status,
        aiError:row.ai_error,
        fileName:row.file_name,
        fileUrl:row.file_url,
        createdAt:row.created_at
      })))

      setDraft({})
      setModal('')
      notify('Activity submitted and shared with your client.')

    } catch(err) {
      notify('Could not submit activity: '+err.message)
    } finally {
      setActivityBusy(false)
    }
  }
  const assignProject = async (projectId,freelancerPublicId) => {
    try {
      const {data:{session:authSession}} = await supabase.auth.getSession()
      if(!authSession) throw new Error("Please sign in again.")

      const response = await fetch(`${API_BASE}/api/projects/${projectId}/assign`, {
        method:"PATCH",
        headers:{
          "Content-Type":"application/json",
          Authorization:`Bearer ${authSession.access_token}`
        },
        body:JSON.stringify({freelancerPublicId})
      })

      const result = await response.json()
      if(!response.ok) throw new Error(result.error || "Could not assign freelancer.")

      update(d=>{
        const project = d.projects.find(x=>x.id===projectId)
        if(project) {
          project.freelancerId = result.project.freelancer_id
          project.status = result.project.status
        }
      })

      await loadConnectionRequests()
      notify("Freelancer assigned successfully.")
    } catch(err) {
      notify(err.message)
    }
  }

  const respondToProject = async (projectId, decision) => {
    try {
      const {data:{session:authSession}} = await supabase.auth.getSession()
      if(!authSession) throw new Error("Please sign in again.")

      const response = await fetch(`${API_BASE}/api/projects/${projectId}/respond`, {
        method:"PATCH",
        headers:{
          "Content-Type":"application/json",
          Authorization:`Bearer ${authSession.access_token}`
        },
        body:JSON.stringify({decision})
      })

      const result = await response.json()
      if(!response.ok) throw new Error(result.error || "Could not respond to invitation.")

      update(d=>{
        if(decision==="decline") {
          d.projects = d.projects.filter(p=>p.id!==projectId)
        } else {
          const project = d.projects.find(p=>p.id===projectId)
          if(project) project.status = result.project.status
        }
      })

      notify(decision==="accept"
        ? "Project accepted. You can now submit activity updates."
        : "Project invitation declined.")
    } catch(err) {
      notify(err.message)
    }
  }

  const copyId = async () => {try{await navigator.clipboard.writeText(me.id);notify('User ID copied to clipboard.')}catch{notify(`Your user ID is ${me.id}`)}}
  const openPage = p=>{setPage(p);setMobileNav(false);setQuery('')}
  if(!me) return <Auth mode={authMode} setMode={m=>{setAuthMode(m);setAuthError('')}} onSignup={doSignup} onLogin={doLogin} error={authError} busy={busy}/>

  if(page==='role' || !me.role) return <div className="role-screen"><div className="brand"><div className="brand-mark"><ShieldCheck size={23}/></div><span>TRUST<span className="gold-text">LAYER</span></span></div><div className="role-card"><div className="eyebrow">ONE WORKSPACE. TWO SIDES.</div><h1>How will you use<br/><em>TrustLayer?</em></h1><p className="muted">Choose your role to personalise your workspace. You can use the same account for this demo role.</p><div className="role-options"><button onClick={()=>chooseRole('client')} className="role-option"><BriefcaseBusiness/><span><b>I'm a client</b><small>Hire talent, manage projects and follow progress.</small></span><ChevronRight/></button><button onClick={()=>chooseRole('freelancer')} className="role-option"><FileCode2/><span><b>I'm a freelancer</b><small>Manage clients, share progress and deliver work.</small></span><ChevronRight/></button></div><div className="secure-note"><LockKeyhole size={14}/> Your account ID: <b>{me.id}</b></div></div></div>

  const titleMap={overview:'Overview',projects:isClient?'My projects':'Current projects',people:isClient?'My freelancers':'My clients',activity:isClient?'Activity logs':'Activity',requests:'Requests',profile:'My profile'}
  const activeTitle=titleMap[page]||'Overview'
  return <div className="app-shell">
    <aside className={`sidebar ${mobileNav?'mobile-open':''}`}>
      <div className="sidebar-brand"><div className="brand-mark"><ShieldCheck size={22}/></div><span>TRUST<span className="gold-text">LAYER</span></span><button className="mobile-close icon-btn" onClick={()=>setMobileNav(false)}><X/></button></div>
      <div className="workspace-label">WORKSPACE</div>
      <button className={`nav-link ${page==='overview'?'active':''}`} onClick={()=>openPage('overview')}><Home size={18}/>Dashboard</button>
      {nav.filter(x=>x[0]!=='overview').map(([id,label,Icon])=><button key={id} className={`nav-link ${page===id?'active':''}`} onClick={()=>openPage(id)}><Icon size={18}/>{label}{id==='requests'&&pending.length>0&&<span className="nav-count">{pending.length}</span>}</button>)}
      <div className="sidebar-spacer"/>
      <div className="sidebar-bottom">
        <button className={`nav-link ${page==='profile'?'active':''}`} onClick={()=>openPage('profile')}><UserRound size={18}/>Profile</button>
        <button className="nav-link" onClick={()=>setModal('settings')}><Settings size={18}/>Settings</button>
        <div className="side-user"><div className="avatar">{initials(me.firstName+' '+me.lastName)}</div><div className="user-meta"><b>{me.firstName} {me.lastName}</b><small>{me.role}</small></div><button className="icon-btn" onClick={logout} title="Sign out"><LogOut size={17}/></button></div>
      </div>
    </aside>
    <main className="main-area">
      <header className="topbar">
        <button className="icon-btn mobile-menu" onClick={()=>setMobileNav(true)}><Menu/></button>
        <div className="crumb"><span>Workspace</span><ChevronRight size={14}/><b>{activeTitle}</b></div>
        <div className="top-actions">
          <div className="global-search"><Search size={17}/><input value={query} onChange={e=>handleSearchChange(e.target.value)} placeholder="Find someone by 6-digit ID"/>{query&&<button className="clear-search" onClick={()=>{setQuery('');setSearchResult(null)}}><X size={14}/></button>}
            {query.length>0&&<div className="search-popover">{query.length<6?<p>Enter all 6 digits to find a profile.</p>:searchBusy?<p>Searching profiles...</p>:searchResult&&!searchResult.notFound?<div className="search-result" key={searchResult.id}><div className="avatar small">{initials(searchResult.firstName+' '+searchResult.lastName)}</div><div><b>{searchResult.firstName} {searchResult.lastName}</b><small>{searchResult.role||'Role not selected'} · ID {searchResult.id}</small></div><button className="gold-mini" onClick={()=>sendRequest(searchResult.id)}><Plus size={14}/> Connect</button></div>:<p>{searchResult?.message || 'No matching profile found.'}</p>}</div>}
          </div>
          <button className="icon-btn notification-btn" onClick={()=>openPage('requests')} title="Notifications"><Bell size={19}/>{pending.length>0&&<i/>}</button>
          <button className="top-avatar" onClick={()=>openPage('profile')}>{initials(me.firstName+' '+me.lastName)}</button>
        </div>
      </header>
      <div className="content">
        {page==='overview'&&<Overview me={me} projects={myProjects} people={people} activities={myActivities} pending={pending} isClient={isClient} openPage={openPage} setModal={setModal}/>}
        {page==='projects'&&<Projects me={me} projects={myProjects} people={people} activities={myActivities} isClient={isClient} setModal={setModal} setSelectedProject={setSelectedProject} assignProject={assignProject} respondToProject={respondToProject}/>}
        {page==='people'&&<People people={people} isClient={isClient} openPage={openPage}/>}
        {page==='activity'&&<Activities activities={myActivities} projects={myProjects} isClient={isClient} setModal={setModal}/>}
        {page==='requests'&&<Requests pending={pending} sent={sent} db={db} session={session} respond={respond}/>}
        {page==='profile'&&<Profile me={me} copyId={copyId} logout={logout}/>}
      </div>
    </main>
    {modal==='project'&&<Modal title="Create a project" close={()=>setModal('')}><form className="form-stack" onSubmit={createProject}><Field label="PROJECT TITLE"><input required placeholder="e.g. E-commerce website" value={draft.title||''} onChange={e=>set('title',e.target.value)}/></Field><Field label="PROJECT DESCRIPTION"><textarea required rows="5" placeholder="Describe what you need, expected deliverables and requirements..." value={draft.description||''} onChange={e=>set('description',e.target.value)}/></Field><div className="ai-placeholder"><Sparkles size={17}/><span><b>Automatic Gemini AI analysis</b><small>Your project will be analysed immediately. TrustLayer will generate objectives, deliverables, technical requirements, required skills and a recommended approach.</small></span></div><button className="btn-primary" type="submit" disabled={projectBusy}>{projectBusy?'Creating project and analysing...':'Create project'} <ArrowRight size={16}/></button></form></Modal>}
    {modal==='activity'&&<Modal title="Share an activity update" close={()=>!activityBusy&&setModal('')}>
      <form className="form-stack" onSubmit={createActivity}>
        <Field label="PROJECT">
          <select required value={draft.projectId||''} onChange={e=>set('projectId',e.target.value)}>
            <option value="">Select a project</option>
            {myProjects.filter(p=>p.freelancerId===session).map(p=><option key={p.id} value={p.id}>{p.title}</option>)}
          </select>
        </Field>
        <Field label="TECHNICAL IMPLEMENTATION DESCRIPTION">
          <textarea required rows="5" maxLength="12000" placeholder="Explain what you implemented, how it works, and what you accomplished..." value={draft.activityDescription||''} onChange={e=>set('activityDescription',e.target.value)}/>
        </Field>
        <Field label="LIST OF CHANGES">
          <textarea rows="4" placeholder="Enter one change per line..." value={draft.activityChanges||''} onChange={e=>set('activityChanges',e.target.value)}/>
        </Field>
        <Field label="UPLOAD PROOF OF WORK (REQUIRED)">
          <input type="file" required onChange={e=>set('activityFile',e.target.files?.[0]||null)} />
        </Field>
        <p className="muted tiny">Maximum file size: 12 MB. Your original submission is retained separately from Gemini's assessment.</p>
        <div className="ai-placeholder">
          <Sparkles size={17}/>
          <span><b>Gemini evidence analysis</b><small>TrustLayer will analyse supported file types and compare the evidence with your written description.</small></span>
        </div>
        <button className="btn-primary" type="submit" disabled={activityBusy}>
          {activityBusy?'Uploading and analysing...':'Submit activity'} <Send size={16}/>
        </button>
      </form>
    </Modal>}
    {modal==='settings'&&<Modal title="Workspace settings" close={()=>setModal('')}><div className="settings-list"><div><span>Account role</span><b>{me.role}</b></div><div><span>User ID</span><b>{me.id}</b></div><div><span>Data storage</span><b>Local demo</b></div><p className="muted tiny">This prototype stores demo data in this browser only. A shared backend will be added later.</p><button className="btn-secondary" onClick={logout}><LogOut size={16}/> Sign out</button></div></Modal>}
    {toast&&<div className="toast"><CheckCheck size={17}/>{toast}</div>}
  </div>
}

function Auth({mode,setMode,onSignup,onLogin,error,busy}) {
  return <div className="auth-screen"><div className="auth-glow"/><div className="auth-top"><div className="brand"><div className="brand-mark"><ShieldCheck size={23}/></div><span>TRUST<span className="gold-text">LAYER</span></span></div><div className="auth-tag">INDEPENDENT WORK. MUTUAL TRUST.</div></div><div className="auth-layout"><div className="auth-copy"><div className="eyebrow"><span className="eyebrow-line"/> THE TRUST LAYER FOR INDEPENDENT WORK</div><h1>Work together.<br/><em>With confidence.</em></h1><p>One calm, transparent space for project agreements, meaningful progress and accountable delivery.</p><div className="auth-proof"><div><ShieldCheck/><span><b>Mutual protection</b><small>Clarity for both sides of every project.</small></span></div><div><Activity/><span><b>Visible progress</b><small>Keep every milestone in view.</small></span></div></div></div><div className="auth-card"><div className="auth-card-head"><div className="eyebrow">WELCOME TO TRUSTLAYER</div><h2>{mode==='signup'?'Create your account':'Welcome back'}</h2><p>{mode==='signup'?'Start with a secure account. Choose your workspace next.':'Sign in to continue to your workspace.'}</p></div>{mode==='signup'?<form onSubmit={onSignup} className="form-stack">
<Field label="EMAIL ADDRESS">
  <input name="email" type="email" placeholder="you@example.com" required/>
</Field><div className="two-fields"><Field label="FIRST NAME"><input name="firstName" placeholder="First name" required/></Field><Field label="LAST NAME"><input name="lastName" placeholder="Last name" required/></Field></div><Field label="CREATE PASSWORD"><input name="password" type="password" placeholder="At least 8 characters" minLength="8" required/></Field><Field label="CONFIRM PASSWORD"><input name="confirm" type="password" placeholder="Re-enter password" required/></Field>{error&&<div className="error-msg">{error}</div>}<button className="btn-primary full" type="submit">Create account <ArrowRight size={17}/></button><p className="form-foot">Your six-digit account ID will be generated automatically.</p></form>:<form onSubmit={onLogin} className="form-stack">
<Field label="EMAIL ADDRESS">
  <input name="email" type="email" placeholder="you@example.com" required/>
</Field><Field label="PASSWORD"><input name="password" type="password" placeholder="Enter your password" required/></Field>{error&&<div className="error-msg">{error}</div>}<button className="btn-primary full" disabled={busy} type="submit">{busy?'Signing in…':'Sign in'} <ArrowRight size={17}/></button><p className="form-foot">Demo sign-in uses your password to find the account on this browser.</p></form>}<div className="auth-switch">{mode==='signup'?'Already have an account?':'New to TrustLayer?'} <button onClick={()=>setMode(mode==='signup'?'login':'signup')}>{mode==='signup'?'Sign in':'Create an account'}</button></div></div></div><div className="auth-footer"><span>© 2026 TRUSTLAYER</span><span><LockKeyhole size={13}/> PRIVATE BY DESIGN</span></div></div>
}
function Field({label,children}) {return <label className="field"><span>{label}</span>{children}</label>}
function PageHeader({eyebrow,title,description,action}) {return <div className="page-header"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p>{description}</p></div>{action}</div>}
function Stat({icon:Icon,label,value,sub}) {return <div className="stat-card"><div className="stat-top"><span>{label}</span><div className="stat-icon"><Icon size={18}/></div></div><div className="stat-value">{value}</div><div className="stat-sub">{sub}</div></div>}
function Overview({me,projects,people,activities,pending,isClient,openPage,setModal}) {
  return <><PageHeader eyebrow="YOUR WORKSPACE" title={`Hello, ${me.firstName} ${me.lastName}`} description={isClient?'A clearer view of the people, projects and progress you rely on.':'Your work, your clients and every meaningful update — all in one place.'} action={<div className="date-chip"><Clock3 size={15}/>{new Date().toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'})}</div>}/><div className="welcome-banner"><div><div className="eyebrow gold-text">GOOD WORK STARTS WITH CLARITY</div><h2>{isClient?'Your projects, in good hands.':'Make every update count.'}</h2><p>{isClient?'Bring your people and project requirements into one transparent workspace.':'Keep clients informed with clear progress and evidence-backed updates.'}</p></div><div className="banner-mark"><ShieldCheck size={55}/></div></div><div className="stats-grid"><Stat icon={FolderKanban} label={isClient?'MY PROJECTS':'CURRENT PROJECTS'} value={projects.length} sub="In your workspace"/><Stat icon={Users} label={isClient?'MY FREELANCERS':'MY CLIENTS'} value={people.length} sub="Connected accounts"/><Stat icon={Activity} label="ACTIVITY UPDATES" value={activities.length} sub="Shared project updates"/><Stat icon={Bell} label="PENDING REQUESTS" value={pending.length} sub="Awaiting your response"/></div><div className="dashboard-grid"><section className="panel"><div className="panel-head"><div><div className="eyebrow">KEEP THINGS MOVING</div><h3>Recent projects</h3></div><button className="text-link" onClick={()=>openPage('projects')}>View all <ArrowRight size={15}/></button></div>{projects.length?<div className="compact-list">{projects.slice(0,4).map(p=><div className="compact-row" key={p.id}><div className="list-icon"><FolderKanban size={18}/></div><div className="row-main"><b>{p.title}</b><small>{p.status==='active'?'In progress':'Awaiting freelancer'} · Created {dateLabel(p.createdAt)}</small></div><Status status={p.status}/></div>)}</div>:<Empty icon={FolderKanban} title="No projects yet" text={isClient?'Create your first project brief to get started.':'Projects assigned to you will appear here.'}/ >}{isClient&&<button className="btn-secondary panel-action" onClick={()=>setModal('project')}><Plus size={16}/> Create a project</button>}</section><section className="panel"><div className="panel-head"><div><div className="eyebrow">LATEST SIGNALS</div><h3>Recent activity</h3></div><button className="text-link" onClick={()=>openPage('activity')}>View all <ArrowRight size={15}/></button></div>{activities.length?<div className="compact-list">{activities.slice(0,4).map(a=><div className="compact-row" key={a.id}><div className="list-icon"><Activity size={18}/></div><div className="row-main"><b>{a.description.slice(0,58)}{a.description.length>58?'…':''}</b><small>{dateLabel(a.createdAt)}</small></div><span className="status-dot"/></div>)}</div>:<Empty icon={Activity} title="No updates yet" text="Project activity will appear here as work progresses."/>}</section></div></>
}
function Status({status}) {
  const label=status==='active'?'Active':
    status==='unassigned'?'Unassigned':
    status==='pending_acceptance'?'Awaiting response':status
  return <span className={`status-pill ${status}`}>{label}</span>
}
function Empty({icon:Icon,title,text}) {return <div className="empty-state"><div className="empty-icon"><Icon size={22}/></div><b>{title}</b><p>{text}</p></div>}
function AIProjectBrief({project}) {
  const [expanded,setExpanded] = useState(false)

  const sections = [
    ['overview','Overview'],
    ['objectives','Objectives'],
    ['deliverables','Deliverables'],
    ['technicalRequirements','Technical requirements'],
    ['requiredSkills','Required skills'],
    ['constraints','Constraints'],
    ['clarificationQuestions','Clarification questions'],
    ['recommendedApproach','Recommended approach']
  ]

  return <div className="ai-placeholder" style={{display:'block',marginTop:16}}>
    <button type="button" onClick={()=>setExpanded(v=>!v)}
      style={{display:'flex',alignItems:'center',gap:9,width:'100%',background:'none',border:0,color:'inherit',cursor:'pointer',textAlign:'left'}}>
      <Sparkles size={17}/>
      <b>AI Project Brief</b>
      <span style={{marginLeft:'auto'}}>{expanded?'−':'+'}</span>
    </button>

    {!project.aiBrief && <p style={{marginTop:10}}>
      {project.analysisStatus==='failed'
        ? 'AI analysis failed. Please try creating the project again later.'
        : 'AI analysis is pending or not available.'}
    </p>}

    {expanded && project.aiBrief && <div style={{marginTop:14}}>
      {sections.map(([key,label])=>{
        const value=project.aiBrief[key]
        if(value===undefined || value===null || value==='') return null

        return <div key={key} style={{marginBottom:14}}>
          <b>{label}</b>
          {Array.isArray(value)
            ? <ul style={{paddingLeft:20,marginTop:6}}>
                {value.map((item,i)=><li key={i}>{item}</li>)}
              </ul>
            : <p style={{marginTop:6}}>{value}</p>}
        </div>
      })}
    </div>}
  </div>
}


function ObjectiveProgress({project,activities=[]}) {
  const [expanded,setExpanded] = useState(false)

  const latestActivity = [...activities]
    .filter(a=>a.projectId===project.id && a.aiAnalysis?.objectiveProgress)
    .sort((a,b)=>new Date(b.createdAt)-new Date(a.createdAt))[0]

  const assessments = latestActivity?.aiAnalysis?.objectiveProgress || []
  const objectives = Array.isArray(project.aiBrief?.objectives)
    ? project.aiBrief.objectives
    : []

  if (!objectives.length) return null

  const statusInfo = {
    not_started: ['Not started','#8b93a1'],
    in_progress: ['In progress','#d69e36'],
    conceptually_addressed: ['Conceptually addressed','#8b78d6'],
    evidence_submitted: ['Evidence submitted','#3986c8'],
    evidence_supported: ['Evidence supports completion','#29966b'],
    needs_clarification: ['Needs clarification','#d17b43']
  }

  const tracked = objectives.map((objective,index)=>{
    const assessment = assessments.find(item=>
      item.objective?.trim().toLowerCase()===String(objective).trim().toLowerCase()
    )
    return {
      objective,
      assessment,
      status: assessment?.status || 'not_started',
      index
    }
  })

  const progressed = tracked.filter(item=>
    ['in_progress','conceptually_addressed','evidence_submitted','evidence_supported'].includes(item.status)
  ).length

  const coverage = objectives.length
    ? Math.round((progressed/objectives.length)*100)
    : 0

  return <div className="ai-placeholder" style={{display:'block',marginTop:14}}>
    <button type="button" onClick={()=>setExpanded(v=>!v)}
      style={{display:'flex',alignItems:'center',gap:9,width:'100%',background:'none',border:0,color:'inherit',cursor:'pointer',textAlign:'left'}}>
      <CheckCheck size={17}/>
      <b>Objective progress</b>
      <span style={{marginLeft:'auto'}}>{expanded?'−':'+'}</span>
    </button>

    <div style={{marginTop:12}}>
      <div style={{display:'flex',justifyContent:'space-between',fontSize:12,marginBottom:7}}>
        <span>Objectives with recorded progress</span>
        <b>{progressed} / {objectives.length}</b>
      </div>
      <div style={{height:7,background:'var(--border,#30343b)',borderRadius:8,overflow:'hidden'}}>
        <div style={{height:'100%',width:`${coverage}%`,background:'var(--gold,#c9a45c)',borderRadius:8,transition:'width .2s'}}/>
      </div>
      {!latestActivity && <p className="muted tiny" style={{marginTop:9}}>
        Objective assessments will appear after the first activity submission has been analysed.
      </p>}
    </div>

    {expanded && <div style={{marginTop:16}}>
      {tracked.map(item=>{
        const info=statusInfo[item.status] || statusInfo.not_started
        return <div key={item.index} style={{padding:'12px 0',borderTop:'1px solid var(--border,#30343b)'}}>
          <b style={{fontSize:13}}>{item.index+1}. {item.objective}</b>
          <div style={{marginTop:7}}>
            <span style={{fontSize:11,fontWeight:700,color:info[1]}}>{info[0]}</span>
          </div>
          {item.assessment?.explanation && <p style={{fontSize:12,marginTop:6}}>
            {item.assessment.explanation}
          </p>}
          {item.assessment?.evidence?.length>0 && <div style={{marginTop:7}}>
            <span style={{fontSize:11,fontWeight:700}}>Evidence</span>
            <ul style={{paddingLeft:19,marginTop:4,fontSize:12}}>
              {item.assessment.evidence.map((e,i)=><li key={i}>{e}</li>)}
            </ul>
          </div>}
        </div>
      })}

      {latestActivity?.aiAnalysis?.recommendedNextSteps?.length>0 && <div style={{borderTop:'1px solid var(--border,#30343b)',paddingTop:12}}>
        <b style={{fontSize:13}}>Recommended next steps</b>
        <ul style={{paddingLeft:19,marginTop:7,fontSize:12}}>
          {latestActivity.aiAnalysis.recommendedNextSteps.map((step,i)=><li key={i}>{step}</li>)}
        </ul>
      </div>}
    </div>}
  </div>
}

function Projects({me,projects,people,activities=[],isClient,setModal,setSelectedProject,assignProject,respondToProject}) {
  return <><PageHeader eyebrow={isClient?'CLIENT WORKSPACE':'YOUR ASSIGNMENTS'} title={isClient?'My projects':'Current projects'} description={isClient?'Create project briefs, assign freelancers and keep every requirement in view.':'Review the work assigned to you and understand what each client expects.'} action={isClient&&<button className="btn-primary" onClick={()=>setModal('project')}><Plus size={17}/> New project</button>}/>{projects.length?<div className="project-grid">{projects.map(p=><article className="project-card" key={p.id}><div className="project-card-top"><div className="project-icon"><FolderKanban size={20}/></div><Status status={p.status}/></div><h3>{p.title}</h3><p>{p.description}</p><AIProjectBrief project={p}/><ObjectiveProgress project={p} activities={activities}/><div className="project-meta"><span><Clock3 size={14}/> {dateLabel(p.createdAt)}</span><span><MessageSquareText size={14}/> {p.id.slice(0,8)}</span></div>{isClient&&p.status==='unassigned'&&<div className="assign-row"><select defaultValue="" onChange={e=>e.target.value&&assignProject(p.id,e.target.value)}><option value="">Assign freelancer…</option>{people.filter(x=>x.role==='freelancer').map(x=><option key={x.id} value={x.id}>{x.firstName} {x.lastName}</option>)}</select></div>}{!isClient&&p.status==='pending_acceptance'&&<div className="assign-row"><p>Your invitation is waiting for a response. Review the AI brief, then choose whether to accept.</p><button className="btn-primary" onClick={()=>respondToProject(p.id,'accept')}>Accept project</button><button className="btn-secondary" onClick={()=>respondToProject(p.id,'decline')}>Decline</button></div>}<div className="project-card-foot"><span>{isClient?'Freelancer': 'Client'}: <b>{isClient?(people.find(x=>x.authId===p.freelancerId)?.firstName||'Not assigned'):(people.find(x=>x.authId===p.clientId)?.firstName||'Connected client')}</b></span><button className="icon-btn" onClick={()=>{setSelectedProject(p.id);notifySafe('Project details are available in the project card.')}}><MoreHorizontal size={18}/></button></div></article>)}</div>:<div className="panel"><Empty icon={FolderKanban} title="Your project space is ready" text={isClient?'Create a project and define exactly what needs to be delivered.':'When a client assigns you a project, it will appear here.'}/>{isClient&&<div className="center-action"><button className="btn-primary" onClick={()=>setModal('project')}><Plus size={16}/> Create your first project</button></div>}</div>}</>
}
function notifySafe(s){/* reserved for future detail drawer */}
function People({people,isClient,openPage}) {return <><PageHeader eyebrow="YOUR NETWORK" title={isClient?'My freelancers':'My clients'} description={isClient?'People you have connected with and can collaborate with.':'Clients you have connected with on TrustLayer.'}/>{people.length?<div className="people-grid">{people.map(p=><article className="person-card" key={p.id}><div className="person-top"><div className="avatar large">{initials(p.firstName+' '+p.lastName)}</div><span className="online-dot"/></div><h3>{p.firstName} {p.lastName}</h3><p>{p.role||'Member'} · ID {p.id}</p><div className="person-foot"><span><ShieldCheck size={14}/> Connected</span><button className="btn-secondary small-btn" onClick={()=>openPage('projects')}>View projects <ArrowRight size={14}/></button></div></article>)}</div>:<div className="panel"><Empty icon={Users} title="Your network starts here" text="Use the six-digit search at the top to find someone and send a connection request."/></div>}</>}
function Activities({activities,projects,isClient,setModal}) {
  const renderItems = items => (
    Array.isArray(items) && items.length
      ? <ul style={{paddingLeft:20,marginTop:8}}>
          {items.map((item,i)=><li key={i} style={{marginBottom:5}}>{item}</li>)}
        </ul>
      : <p className="muted tiny">No additional details provided.</p>
  )

  return <>
    <PageHeader
      eyebrow="PROJECT TRANSPARENCY"
      title={isClient?'Activity logs':'Activity'}
      description={isClient?'A timeline of work updates shared by your freelancers.':'Share what you have worked on and keep clients in the loop.'}
      action={!isClient&&<button className="btn-primary" onClick={()=>setModal('activity')}><Plus size={17}/> Log activity</button>}
    />

    {activities.length ? (
      <div className="timeline">
        {[...activities]
          .sort((a,b)=>(b.createdAt||'').localeCompare(a.createdAt||''))
          .map(a=>{
            const p = projects.find(x=>x.id===a.projectId)
            const ai = a.aiAnalysis || {}

            return (
              <article className="activity-card" key={a.id}>
                <div className="timeline-marker"><Activity size={17}/></div>

                <div className="activity-content">
                  <div className="activity-top">
                    <div>
                      <span className="eyebrow">{p?.title||'Project update'}</span>
                      <h3>{isClient?'Freelancer progress update':'Activity shared'}</h3>
                    </div>
                    <span className="muted tiny">{dateLabel(a.createdAt)}</span>
                  </div>

                  <section style={{marginTop:16}}>
                    <b>Freelancer's original submission</b>
                    <p style={{whiteSpace:'pre-wrap',marginTop:7}}>{a.description}</p>
                  </section>

                  {a.changes?.length>0&&(
                    <section style={{marginTop:16}}>
                      <b>Changes reported</b>
                      {renderItems(a.changes)}
                    </section>
                  )}

                  {a.fileName&&(
                    <div style={{marginTop:16}}>
                      {a.fileUrl
                        ? <a className="evidence-link" href={a.fileUrl} target="_blank" rel="noreferrer">
                            <ExternalLink size={14}/> View proof of work: {a.fileName}
                          </a>
                        : <span className="muted tiny">Evidence file: {a.fileName} (access link unavailable)</span>
                      }
                    </div>
                  )}

                  <div className="activity-ai-note" style={{marginTop:20}}>
                    <Sparkles size={17}/>
                    <span>
                      <b>TrustLayer AI assessment</b>
                      <small>
                        {a.aiStatus==='completed'
                          ? 'Gemini analysis completed.'
                          : a.aiStatus==='processing'
                            ? 'Gemini is analysing this submission.'
                            : a.aiStatus==='failed'
                              ? 'The submission was saved, but Gemini analysis failed.'
                              : 'AI analysis status is not available.'}
                      </small>
                    </span>
                  </div>

                  {a.aiStatus==='completed'&&(
                    <div style={{marginTop:14}}>
                      {ai.summary&&(
                        <section style={{marginBottom:16}}>
                          <b>AI summary</b>
                          <p style={{marginTop:7}}>{ai.summary}</p>
                        </section>
                      )}

                      <section style={{marginBottom:16}}>
                        <b>Work completed or reported</b>
                        {renderItems(ai.workCompleted)}
                      </section>

                      <section style={{marginBottom:16}}>
                        <b>Evidence findings</b>
                        {renderItems(ai.evidenceFindings)}
                      </section>

                      {ai.consistencyAssessment&&(
                        <section style={{marginBottom:16}}>
                          <b>Claim and evidence consistency</b>
                          <p style={{marginTop:7}}>{ai.consistencyAssessment}</p>
                        </section>
                      )}

                      {ai.questionsForClient?.length>0&&(
                        <section style={{marginBottom:16}}>
                          <b>Questions for the client</b>
                          {renderItems(ai.questionsForClient)}
                        </section>
                      )}

                      {ai.limitations?.length>0&&(
                        <section style={{marginBottom:16}}>
                          <b>Analysis limitations</b>
                          {renderItems(ai.limitations)}
                        </section>
                      )}

                      {ai.confidence&&(
                        <p className="muted tiny" style={{marginTop:12}}>
                          AI confidence: <b>{ai.confidence}</b>
                        </p>
                      )}
                    </div>
                  )}

                  {a.aiStatus==='failed'&&(
                    <p className="muted tiny" style={{marginTop:12}}>
                      {a.aiError||'The work submission is preserved. AI assessment is unavailable.'}
                    </p>
                  )}
                </div>
              </article>
            )
          })}
      </div>
    ) : (
      <div className="panel">
        <Empty
          icon={Activity}
          title="No activity to show"
          text={isClient?'When your freelancers share updates, they will appear here.':'Log your first activity update to keep your client informed.'}
        />
        {!isClient&&<div className="center-action">
          <button className="btn-primary" onClick={()=>setModal('activity')}>
            <Plus size={16}/> Log your first activity
          </button>
        </div>}
      </div>
    )}
  </>
}

function Requests({pending,sent,db,session,respond}) {const person=id=>db.users.find(u=>u.authId===id);return <><PageHeader eyebrow="CONNECTIONS" title="Requests" description="Manage invitations and keep your professional network connected."/><div className="request-columns"><section className="panel"><div className="panel-head"><div><div className="eyebrow">INCOMING</div><h3>Received requests <span className="count-badge">{pending.length}</span></h3></div></div>{pending.length?pending.map(r=>{const u=person(r.from);return <div className="request-row" key={r.id}><div className="avatar">{initials(`${u?.firstName} ${u?.lastName}`)}</div><div className="row-main"><b>{u?.firstName} {u?.lastName}</b><small>{u?.role||'Member'} · ID {u?.id}</small></div><button className="icon-action accept" onClick={()=>respond(r.id,'accepted')} title="Accept"><Check size={17}/></button><button className="icon-action decline" onClick={()=>respond(r.id,'declined')} title="Decline"><X size={17}/></button></div>}):<Empty icon={ArrowDownLeft} title="All caught up" text="New connection requests will appear here."/>}</section><section className="panel"><div className="panel-head"><div><div className="eyebrow">OUTGOING</div><h3>Sent requests <span className="count-badge">{sent.length}</span></h3></div></div>{sent.length?sent.map(r=>{const u=person(r.to);return <div className="request-row" key={r.id}><div className="avatar">{initials(`${u?.firstName} ${u?.lastName}`)}</div><div className="row-main"><b>{u?.firstName} {u?.lastName}</b><small>{u?.role||'Member'} · ID {u?.id}</small></div><Status status="pending"/></div>}):<Empty icon={Send} title="No outgoing requests" text="Search for a six-digit ID to connect with someone."/>}</section></div></>}
function Profile({me,copyId,logout}) {return <><PageHeader eyebrow="ACCOUNT DETAILS" title="My profile" description="Your identity on TrustLayer. Share your unique ID to connect with others."/><div className="profile-layout"><div className="profile-card"><div className="profile-card-top"><div className="profile-brand"><ShieldCheck size={19}/> TRUST<span>LAYER</span></div><span className="profile-chip">ACCOUNT PROFILE</span></div><div className="profile-avatar">{initials(me.firstName+' '+me.lastName)}</div><h2>{me.firstName} {me.lastName}</h2><p className="profile-role">{me.role} account</p><div className="profile-divider"/><div className="profile-id-label">YOUR UNIQUE USER ID</div><button className="profile-id" onClick={copyId}><span>{me.id}</span><Copy size={18}/></button><div className="profile-copy-hint">Tap the ID to copy it</div><div className="profile-card-bottom"><span><ShieldCheck size={14}/> TRUSTLAYER MEMBER</span><span>EST. {new Date(me.createdAt).getFullYear()}</span></div></div><div className="profile-info panel"><div className="eyebrow">PERSONAL INFORMATION</div><h3>Account overview</h3><div className="info-row"><span>Full name</span><b>{me.firstName} {me.lastName}</b></div><div className="info-row"><span>Account type</span><b className="capitalize">{me.role}</b></div><div className="info-row"><span>Member since</span><b>{dateLabel(me.createdAt)}</b></div><div className="info-row"><span>Unique ID</span><b>{me.id}</b></div><button className="btn-secondary logout-btn" onClick={logout}><LogOut size={16}/> Sign out</button></div></div></>}
function Modal({title,close,children}) {return <div className="modal-backdrop" onMouseDown={e=>e.target===e.currentTarget&&close()}><div className="modal"><div className="modal-head"><div><div className="eyebrow">TRUSTLAYER WORKSPACE</div><h2>{title}</h2></div><button className="icon-btn" onClick={close}><X/></button></div>{children}</div></div>}
createRoot(document.getElementById('root')).render(<App/>)
