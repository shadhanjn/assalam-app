import { useState, useEffect, useCallback, useRef } from 'react'
import { supabase, hasSupabase } from './supabase.js'

// ─── Constants ────────────────────────────────────────
const PASSWORD    = "53663744"
const PTS_PER_DAY = 4
const DANGER_DAYS = 5
const LEVELS      = ["المستوى الأول","المستوى الثاني","المستوى الثالث"]
const SESSION_NAMES = ["🕌 الحلقة","📖 الدرس الأول","📖 الدرس الثاني","📖 الدرس الثالث"]
const SESSION_KEYS  = ["halqa","d1","d2","d3"]

const pts2days    = p => (p / PTS_PER_DAY).toFixed(1)
const isDanger    = p => p / PTS_PER_DAY > DANGER_DAYS
const deviceToday = () => new Date().toISOString().slice(0,10)
// UUID-safe unique ID (no Date.now overflow)
const uid = () => Math.floor(Math.random() * 9e14) + 1e14

const getRisk = p => {
  const d = p / PTS_PER_DAY
  if (d === 0)          return { label:"ممتاز", color:"#15803D", bg:"#DCFCE7" }
  if (d <= 2)           return { label:"جيد",   color:"#B45309", bg:"#FEF9C3" }
  if (d <= DANGER_DAYS) return { label:"تحذير", color:"#C2410C", bg:"#FFEDD5" }
  return                       { label:"خطر",   color:"#B91C1C", bg:"#FEE2E2" }
}

const INIT_HALAQAT = ["حلقة الفجر","حلقة المغرب","حلقة العشاء"]
const INIT_STUDENTS = [
  { id:1, name:"أحمد محمد العلي",      halqa:"حلقة الفجر",  level:"المستوى الأول",  abs_points:8  },
  { id:2, name:"فاطمة خالد السعيد",    halqa:"حلقة المغرب", level:"المستوى الثاني", abs_points:2  },
  { id:3, name:"عمر يوسف الراشد",      halqa:"حلقة العشاء", level:"المستوى الثالث", abs_points:14 },
  { id:4, name:"نورة سالم الزهراني",   halqa:"حلقة الفجر",  level:"المستوى الأول",  abs_points:4  },
  { id:5, name:"محمد علي القحطاني",    halqa:"حلقة المغرب", level:"المستوى الثاني", abs_points:0  },
  { id:6, name:"سارة أحمد المطيري",    halqa:"حلقة العشاء", level:"المستوى الثالث", abs_points:20 },
  { id:7, name:"خالد عبدالله الدوسري", halqa:"حلقة الفجر",  level:"المستوى الأول",  abs_points:1  },
  { id:8, name:"منى ناصر العتيبي",     halqa:"حلقة المغرب", level:"المستوى الثاني", abs_points:6  },
]

// ─── Colors ───────────────────────────────────────────
const C = {
  dark:"#1A3B2A", green:"#15803D", gold:"#C6A84B",
  bg:"#EFF7EF", card:"#fff", text:"#1A3B2A", sub:"#6B7280"
}
const AV = ["#15803D","#1E6B3B","#0D5C36","#1B4332","#2D6A4F","#40916C","#164E25","#0F5132"]

// ─── SVG Decorations ──────────────────────────────────
const IslamicBg = ({ op=0.045, col="#fff" }) => {
  const id = `ibg${col.replace(/\W/g,"")}`
  return (
    <svg style={{position:"absolute",inset:0,width:"100%",height:"100%",pointerEvents:"none"}}>
      <defs>
        <pattern id={id} x="0" y="0" width="56" height="56" patternUnits="userSpaceOnUse">
          <g fill="none" stroke={col} strokeWidth="0.7" opacity={op}>
            <polygon points="28,3 31,20 48,20 35,30 39,47 28,37 17,47 21,30 8,20 25,20"/>
            <polygon points="28,10 30,21 41,21 33,28 35,39 28,33 21,39 23,28 15,21 26,21" transform="rotate(22.5,28,28)"/>
            <circle cx="28" cy="28" r="7" strokeWidth="0.5"/>
            <rect x="20" y="20" width="16" height="16" transform="rotate(45,28,28)" strokeWidth="0.5"/>
            <line x1="0" y1="28" x2="56" y2="28" strokeWidth="0.3"/>
            <line x1="28" y1="0" x2="28" y2="56" strokeWidth="0.3"/>
          </g>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`}/>
    </svg>
  )
}
const Divider = ({ color=C.gold }) => (
  <svg width="100%" height="14" viewBox="0 0 300 14" style={{display:"block",margin:"6px 0"}}>
    <path d="M0,7 Q25,1 50,7 Q75,13 100,7 Q125,1 150,7 Q175,13 200,7 Q225,1 250,7 Q275,13 300,7"
      fill="none" stroke={color} strokeWidth="1" opacity="0.6"/>
    {[0,75,150,225,300].map(x=><circle key={x} cx={x} cy="7" r="2.5" fill={color} opacity="0.7"/>)}
  </svg>
)
const Star = ({ size=22, color=C.gold }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" style={{flexShrink:0}}>
    <polygon points="12,2 14,9 21,9 16,13 18,20 12,16 6,20 8,13 3,9 10,9" fill={color} opacity="0.85"/>
  </svg>
)

// ─── UI Components ────────────────────────────────────
const Av = ({ name, id, size=40 }) => (
  <div style={{
    width:size, height:size, borderRadius:"50%", flexShrink:0,
    background:`linear-gradient(135deg,${AV[Math.abs(id||0) % AV.length]},${C.gold})`,
    display:"flex", alignItems:"center", justifyContent:"center",
    color:"#fff", fontSize:size*0.38, fontWeight:800,
    border:"2px solid rgba(198,168,75,0.35)",
  }}>{name?.[0]||"؟"}</div>
)
const RBadge = ({ pts }) => {
  const r = getRisk(pts)
  return <span style={{padding:"2px 8px",borderRadius:10,fontSize:11,fontWeight:700,
    background:r.bg,color:r.color,whiteSpace:"nowrap"}}>{r.label}</span>
}
const Card = ({ children, style={} }) => (
  <div style={{background:C.card,borderRadius:16,padding:16,marginBottom:14,
    boxShadow:"0 2px 14px rgba(21,128,61,0.10)",border:"1px solid rgba(198,168,75,0.2)",
    position:"relative",overflow:"hidden",...style}}>
    <IslamicBg op={0.045} col={C.gold}/>
    <div style={{position:"relative"}}>{children}</div>
  </div>
)
const SecTitle = ({ children }) => (
  <div style={{display:"flex",alignItems:"center",gap:7,marginBottom:12}}>
    <Star size={20}/>
    <span style={{fontSize:15,fontWeight:700,color:C.text,flex:1}}>{children}</span>
    <Star size={20}/>
  </div>
)
const Btn = ({ children, onClick, disabled, bg=C.green, sx={} }) => (
  <button disabled={disabled} onClick={onClick} style={{
    width:"100%",padding:"12px",borderRadius:12,border:"none",
    cursor:disabled?"not-allowed":"pointer",
    background:disabled?"#E5E7EB":`linear-gradient(135deg,${bg},#0D5C36)`,
    color:disabled?"#9CA3AF":"#fff",fontSize:14,fontWeight:700,
    boxShadow:disabled?"none":`0 3px 12px ${bg}40`,
    fontFamily:"inherit",...sx,
  }}>{children}</button>
)
const GBtn = ({ children, onClick, disabled }) => (
  <button disabled={disabled} onClick={onClick} style={{
    width:"100%",padding:"12px",borderRadius:12,border:"none",
    cursor:disabled?"not-allowed":"pointer",
    background:disabled?"#E5E7EB":`linear-gradient(135deg,${C.gold},#A37C2B)`,
    color:disabled?"#9CA3AF":"#fff",fontSize:14,fontWeight:700,
    boxShadow:disabled?"none":"0 3px 12px rgba(198,168,75,0.4)",
    fontFamily:"inherit",
  }}>{children}</button>
)
const Chip = ({ label, active, onClick, color=C.green }) => (
  <button onClick={onClick} style={{
    padding:"7px 14px",borderRadius:20,
    border:`1.5px solid ${active?color:"rgba(198,168,75,0.3)"}`,
    cursor:"pointer",fontSize:13,fontWeight:600,whiteSpace:"nowrap",
    background:active?color:"rgba(240,247,240,0.5)",
    color:active?"#fff":C.text,fontFamily:"inherit",
  }}>{label}</button>
)
const Inp = ({ sx={}, ...props }) => (
  <input style={{
    width:"100%",padding:"11px 14px",borderRadius:12,
    border:"2px solid rgba(198,168,75,0.35)",fontSize:14,
    outline:"none",boxSizing:"border-box",
    color:C.text,background:"rgba(240,247,240,0.6)",fontFamily:"inherit",...sx,
  }} {...props}/>
)

// ─── Student Accordion ────────────────────────────────
const SCard = ({ student, onDelete }) => {
  const [open, setOpen] = useState(false)
  const risk = getRisk(student.abs_points)
  return (
    <div style={{borderRadius:12,overflow:"hidden",marginBottom:8,
      border:"1px solid rgba(198,168,75,0.22)",
      background:open?"rgba(198,168,75,0.04)":"#fff",
      boxShadow:"0 1px 6px rgba(0,0,0,0.05)"}}>
      <div style={{display:"flex",alignItems:"center",gap:10,padding:"11px 14px",cursor:"pointer"}}
        onClick={()=>setOpen(o=>!o)}>
        <Av name={student.name} id={student.id} size={38}/>
        <div style={{flex:1,minWidth:0}}>
          <div style={{fontSize:14,fontWeight:700,color:C.text,
            overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{student.name}</div>
          <div style={{fontSize:11,color:C.sub}}>{student.level}</div>
        </div>
        <div style={{display:"flex",alignItems:"center",gap:6}}>
          <span style={{fontSize:12,fontWeight:800,color:risk.color}}>{student.abs_points} نقطة</span>
          <RBadge pts={student.abs_points}/>
          <span style={{fontSize:13,color:"#A3A3A3",display:"inline-block",
            transform:open?"rotate(180deg)":"none",transition:"transform 0.2s"}}>▾</span>
        </div>
      </div>
      {open && (
        <div style={{padding:"0 14px 14px",borderTop:"1px solid rgba(198,168,75,0.2)"}}>
          <Divider/>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,marginTop:8}}>
            {[
              {icon:"🕌",label:"الحلقة",       val:student.halqa},
              {icon:"📚",label:"المستوى",      val:student.level?.replace("المستوى","م.")},
              {icon:"📍",label:"نقاط الغياب",  val:`${student.abs_points} نقطة`},
              {icon:"📅",label:"أيام الغياب",  val:`${pts2days(student.abs_points)} يوم`},
              {icon:"🏅",label:"التقييم",      val:risk.label},
              {icon:"ℹ️",label:"4 نقاط = يوم", val:"كل 4 جلسات"},
            ].map((item,i)=>(
              <div key={i} style={{background:"rgba(198,168,75,0.07)",borderRadius:8,
                padding:"8px 10px",border:"1px solid rgba(198,168,75,0.15)"}}>
                <div style={{fontSize:10,color:C.sub,marginBottom:2}}>{item.icon} {item.label}</div>
                <div style={{fontSize:13,fontWeight:700,color:C.text}}>{item.val}</div>
              </div>
            ))}
          </div>
          {onDelete && (
            <button onClick={()=>onDelete(student)} style={{marginTop:10,width:"100%",
              padding:"8px",borderRadius:8,border:"1px solid #FECACA",
              background:"#FEF2F2",color:"#B91C1C",fontSize:12,fontWeight:700,cursor:"pointer"}}>
              🗑 حذف الطالب
            </button>
          )}
        </div>
      )}
    </div>
  )
}

// ─── Session Row ──────────────────────────────────────
const SheetRow = ({ student, sessions, setSessions }) => {
  const ss = sessions[student.id] || {halqa:true,d1:true,d2:true,d3:true}
  const absPts = SESSION_KEYS.filter(k=>!ss[k]).length
  const toggle = k =>
    setSessions(prev=>({...prev,[student.id]:{...ss,[k]:!ss[k]}}))
  return (
    <div style={{padding:"10px 0",borderBottom:"1px solid rgba(198,168,75,0.12)"}}>
      <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:8}}>
        <Av name={student.name} id={student.id} size={34}/>
        <div style={{flex:1,minWidth:0}}>
          <div style={{fontSize:13,fontWeight:700,color:C.text,
            overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{student.name}</div>
          <div style={{fontSize:10,color:C.sub}}>
            {absPts===0?"✅ حاضر في جميع الجلسات":`⚠️ غائب ${absPts} جلسة (${absPts} نقطة)`}
          </div>
        </div>
        {absPts>0&&<span style={{fontSize:11,fontWeight:700,color:"#B91C1C",
          background:"#FEE2E2",padding:"2px 7px",borderRadius:8}}>-{absPts} نقطة</span>}
      </div>
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr 1fr",gap:5}}>
        {SESSION_KEYS.map((k,i)=>(
          <button key={k} onClick={()=>toggle(k)} style={{
            padding:"7px 4px",borderRadius:9,border:"none",cursor:"pointer",
            fontSize:10,fontWeight:700,textAlign:"center",
            background:ss[k]
              ?"linear-gradient(135deg,#15803D,#0D5C36)"
              :"linear-gradient(135deg,#EF4444,#B91C1C)",
            color:"#fff",
            boxShadow:ss[k]?"0 2px 6px rgba(21,128,61,0.35)":"0 2px 6px rgba(239,68,68,0.3)",
          }}>
            <div style={{fontSize:14}}>{ss[k]?"✓":"✗"}</div>
            <div style={{fontSize:9,marginTop:1,opacity:0.9}}>
              {["الحلقة","درس١","درس٢","درس٣"][i]}
            </div>
          </button>
        ))}
      </div>
    </div>
  )
}

// ─────────────────────── APP ──────────────────────────
export default function App() {
  const [page,       setPage]       = useState("home")
  const [students,   setStudents]   = useState(INIT_STUDENTS)
  const [halaqat,    setHalaqat]    = useState(INIT_HALAQAT)
  const [loading,    setLoading]    = useState(hasSupabase)
  const [syncStatus, setSyncStatus] = useState("")

  // Auth
  const [unlocked,  setUnlocked]  = useState(false)
  const [showPw,    setShowPw]    = useState(false)
  const [pendingPg, setPending]   = useState(null)
  const [pwVal,     setPwVal]     = useState("")
  const [pwErr,     setPwErr]     = useState(false)

  // Toast
  const [toast, setToast] = useState("")
  const showToast = m => { setToast(m); setTimeout(()=>setToast(""),2500) }

  // Sessions: { [studentId]: {halqa,d1,d2,d3} }  true=present
  const blankSessions = studs => {
    const o = {}
    studs.forEach(s=>{ o[s.id]={halqa:true,d1:true,d2:true,d3:true} })
    return o
  }
  const [sessions,     setSessions]     = useState(()=>blankSessions(INIT_STUDENTS))
  const [sessionsDate, setSessionsDate] = useState(()=>deviceToday())

  // Filters (lifted to avoid reset on re-render)
  const [sheetFH,     setSheetFH]     = useState("الكل")
  const [sheetFL,     setSheetFL]     = useState("الكل")
  const [activeHalqa, setActiveHalqa] = useState(INIT_HALAQAT[0])

  // Form
  const [form,         setForm]         = useState({name:"",halqa:"",level:LEVELS[0]})
  const [newHalqaName, setNewHalqaName] = useState("")
  const [confirmDel,   setConfirmDel]   = useState(null)
  const [importMsg,    setImportMsg]    = useState("")

  // ── Load from Supabase on mount ──────────────────────
  useEffect(()=>{
    if (!hasSupabase) return
    ;(async()=>{
      setLoading(true)
      try {
        const { data: studs,  error: e1 } = await supabase.from("students").select("*").order("id")
        const { data: halqs,  error: e2 } = await supabase.from("halaqat").select("name").order("created_at")
        const { data: metas,  error: e3 } = await supabase.from("app_meta").select("*")

        if (e1) console.error("students load:", e1.message)
        if (e2) console.error("halaqat load:",  e2.message)
        if (e3) console.error("app_meta load:", e3.message)

        if (studs  && studs.length  > 0) setStudents(studs)
        if (halqs  && halqs.length  > 0) setHalaqat(halqs.map(h=>h.name))
        if (metas  && metas.length  > 0) {
          const sessRow  = metas.find(m=>m.key==="sessions")
          const dateRow  = metas.find(m=>m.key==="sessions_date")
          if (sessRow?.value) {
            try { setSessions(JSON.parse(sessRow.value)) } catch(_){}
          }
          if (dateRow?.value) setSessionsDate(dateRow.value)
        }
      } catch(err) {
        console.error("Load failed:", err)
      }
      setLoading(false)
    })()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[])

  // ── Save sessions to Supabase ────────────────────────
  const persistSessions = useCallback(async (sess, date) => {
    if (!hasSupabase) return
    const rows = [
      { key:"sessions",      value: JSON.stringify(sess) },
      { key:"sessions_date", value: date },
    ]
    const { error } = await supabase.from("app_meta").upsert(rows, { onConflict:"key" })
    if (error) console.error("sessions save:", error.message)
  },[])

  // ── New day: reset sessions ──────────────────────────
  const dayCheckDone = useRef(false)
  useEffect(()=>{
    if (loading) return           // wait until data is loaded first
    if (dayCheckDone.current) return
    dayCheckDone.current = true
    const today = deviceToday()
    if (sessionsDate !== today) {
      const fresh = blankSessions(students)
      setSessions(fresh)
      setSessionsDate(today)
      persistSessions(fresh, today)
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[loading])

  // ── Sync sessions when students list changes ─────────
  useEffect(()=>{
    setSessions(prev=>{
      const next = {...prev}
      students.forEach(s=>{ if (!next[s.id]) next[s.id]={halqa:true,d1:true,d2:true,d3:true} })
      Object.keys(next).forEach(id=>{
        if (!students.find(s=>String(s.id)===id)) delete next[id]
      })
      return next
    })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[students.length])

  // ── Derived ──────────────────────────────────────────
  const pendingPts = s => {
    const ss = sessions[s.id]||{halqa:true,d1:true,d2:true,d3:true}
    return SESSION_KEYS.filter(k=>!ss[k]).length
  }
  const badgeCount = students.filter(s=>pendingPts(s)>0).length
  const dangerList = students.filter(s=>isDanger(s.abs_points))
  const byLevel    = [...students].sort((a,b)=>LEVELS.indexOf(a.level)-LEVELS.indexOf(b.level))

  // ── Auth ─────────────────────────────────────────────
  const navigate = t => {
    if (t==="home") { setPage("home"); return }
    if (unlocked)   { setPage(t); return }
    setPending(t); setPwVal(""); setPwErr(false); setShowPw(true)
  }
  const submitPw = () => {
    if (pwVal===PASSWORD) {
      setUnlocked(true); setShowPw(false)
      if (pendingPg) { setPage(pendingPg); setPending(null) }
    } else { setPwErr(true); setPwVal("") }
  }

  // ── Save day attendance ───────────────────────────────
  // Calculates points from current session state and adds to each student
  const saveDay = async () => {
    setSyncStatus("saving")

    // Snapshot current sessions before updating
    const currentSessions = sessions

    // Build updated students array
    const updatedStudents = students.map(s => {
      const pts = SESSION_KEYS.filter(k => !(currentSessions[s.id]?.[k] ?? true)).length
      return pts > 0 ? { ...s, abs_points: s.abs_points + pts } : s
    })

    // Update local state
    setStudents(updatedStudents)

    if (hasSupabase) {
      try {
        // Upsert ALL students to ensure DB is in sync
        const { error: stuErr } = await supabase
          .from("students")
          .upsert(updatedStudents, { onConflict:"id" })
        if (stuErr) throw stuErr

        // Save sessions state
        await persistSessions(currentSessions, sessionsDate)

        setSyncStatus("saved")
        setTimeout(()=>setSyncStatus(""),3000)
      } catch(err) {
        console.error("Save failed:", err.message)
        setSyncStatus("error")
        setTimeout(()=>setSyncStatus(""),4000)
      }
    } else {
      setSyncStatus("saved")
      setTimeout(()=>setSyncStatus(""),3000)
    }
    showToast("✅ تم حفظ الحضور")
  }

  // ── Add student ───────────────────────────────────────
  const addStudent = async () => {
    const name  = form.name.trim()
    const halqa = form.halqa || halaqat[0]
    if (!name)  return showToast("⚠️ أدخل اسم الطالب")
    if (!halqa) return showToast("⚠️ أضف حلقة أولاً")
    // Use random safe integer ID (fits BIGINT and avoids Date.now overflow issues)
    const newS = { id: uid(), name, halqa, level: form.level, abs_points: 0 }
    setStudents(p=>[...p, newS])
    setForm({name:"",halqa:"",level:LEVELS[0]})
    if (hasSupabase) {
      const { error } = await supabase.from("students").insert(newS)
      if (error) console.error("add student:", error.message)
    }
    showToast("✅ تمت إضافة الطالب")
  }

  // ── Delete student ────────────────────────────────────
  const deleteStudent = async s => {
    setStudents(p=>p.filter(x=>x.id!==s.id))
    if (hasSupabase) {
      const { error } = await supabase.from("students").delete().eq("id", s.id)
      if (error) console.error("delete student:", error.message)
    }
    showToast("🗑 تم حذف الطالب"); setConfirmDel(null)
  }

  // ── Change student halqa ──────────────────────────────
  const changeStudentHalqa = async (student, newHalqa) => {
    setStudents(p=>p.map(s=>s.id===student.id?{...s,halqa:newHalqa}:s))
    if (hasSupabase) {
      const { error } = await supabase.from("students").update({halqa:newHalqa}).eq("id",student.id)
      if (error) console.error("change halqa:", error.message)
    }
    showToast("✅ تم تغيير حلقة الطالب")
  }

  // ── Add halqa ─────────────────────────────────────────
  const addHalqa = async () => {
    const name = newHalqaName.trim()
    if (!name) return
    if (halaqat.includes(name)) return showToast("⚠️ الحلقة موجودة مسبقاً")
    setHalaqat(p=>[...p, name])
    setNewHalqaName("")
    if (hasSupabase) {
      const { error } = await supabase.from("halaqat").insert({name})
      if (error) console.error("add halqa:", error.message)
    }
    showToast("✅ تمت إضافة الحلقة")
  }

  // ── Delete halqa ──────────────────────────────────────
  const deleteHalqa = async h => {
    const rest = halaqat.filter(x=>x!==h)
    setHalaqat(rest)
    const movedStudents = students.map(s=>s.halqa===h?{...s,halqa:rest[0]||""}:s)
    setStudents(movedStudents)
    if (activeHalqa===h) setActiveHalqa(rest[0]||"")
    if (hasSupabase) {
      await supabase.from("halaqat").delete().eq("name",h)
      const toMove = movedStudents.filter(s=>s.halqa!==h || s.halqa===(rest[0]||""))
        .filter(s => students.find(x=>x.id===s.id)?.halqa===h)
      if (toMove.length) await supabase.from("students").upsert(toMove,{onConflict:"id"})
    }
    showToast("🗑 تم حذف الحلقة"); setConfirmDel(null)
  }

  // ── Export CSV ────────────────────────────────────────
  const exportCSV = () => {
    const rows = [
      ["الاسم","الحلقة","المستوى","نقاط الغياب","أيام الغياب"],
      ...students.map(s=>[s.name,s.halqa,s.level,s.abs_points,pts2days(s.abs_points)])
    ]
    const csv  = rows.map(r=>r.map(v=>`"${String(v).replace(/"/g,'""')}"`).join(",")).join("\r\n")
    const blob = new Blob(["\uFEFF"+csv],{type:"text/csv;charset=utf-8;"})
    const url  = URL.createObjectURL(blob)
    const a    = document.createElement("a")
    a.href     = url
    a.download = `سجل_الطلاب_${deviceToday()}.csv`
    a.click()
    URL.revokeObjectURL(url)
    showToast("✅ تم تحميل الملف")
  }

  // ── Import CSV ────────────────────────────────────────
  const importCSV = e => {
    const file = e.target.files[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = async ev => {
      try {
        const text  = ev.target.result.replace(/^\uFEFF/,"")
        const lines = text.split(/\r?\n/).filter(l=>l.trim())
        if (lines.length<2) return setImportMsg("⚠️ الملف فارغ")
        const sep      = lines[0].includes("\t")?"\t":","
        const parseRow = line=>line.split(sep).map(v=>v.replace(/^"|"$/g,"").trim())
        const hdrs     = parseRow(lines[0]).map(h=>h.toLowerCase())
        const ni=hdrs.findIndex(h=>h.includes("name")||h.includes("اسم"))
        const hi=hdrs.findIndex(h=>h.includes("halqa")||h.includes("حلقة"))
        const li=hdrs.findIndex(h=>h.includes("level")||h.includes("مستوى"))
        if (ni<0) return setImportMsg("⚠️ لم يُعثر على عمود الاسم")
        let added=0, skipped=0
        const newStudents=[]
        for (let i=1;i<lines.length;i++){
          const cols  = parseRow(lines[i])
          const name  = cols[ni]||""
          const halqa = hi>=0?(cols[hi]||halaqat[0]||""):(halaqat[0]||"")
          const level = li>=0?(cols[li]||LEVELS[0]):LEVELS[0]
          if (!name||students.find(s=>s.name===name)){skipped++;continue}
          newStudents.push({id:uid(), name, halqa, level, abs_points:0})
          added++
        }
        if (newStudents.length>0){
          setStudents(p=>[...p,...newStudents])
          if (hasSupabase){
            const { error } = await supabase.from("students").insert(newStudents)
            if (error) console.error("import:", error.message)
          }
        }
        setImportMsg(`✅ تمت إضافة ${added} طالب${skipped>0?` (تخطي ${skipped})`:""}`)
        setTimeout(()=>setImportMsg(""),5000)
      } catch(err){ setImportMsg("⚠️ خطأ في قراءة الملف") }
    }
    reader.readAsText(file,"UTF-8")
    e.target.value=""
  }

  // ── Sync badge ────────────────────────────────────────
  const SyncBadge = () => {
    if (!hasSupabase)        return <span style={{fontSize:10,color:"rgba(255,255,255,0.4)"}}>بدون مزامنة</span>
    if (syncStatus==="saving") return <span style={{fontSize:10,color:"#FCD34D"}}>⏳ جارٍ الحفظ...</span>
    if (syncStatus==="saved")  return <span style={{fontSize:10,color:"#86EFAC"}}>✅ تم الحفظ</span>
    if (syncStatus==="error")  return <span style={{fontSize:10,color:"#FCA5A5"}}>⚠️ خطأ في الحفظ</span>
    return <span style={{fontSize:10,color:"rgba(255,255,255,0.55)"}}>☁️ متزامن</span>
  }

  // ── Header ────────────────────────────────────────────
  const Header = () => (
    <div style={{background:`linear-gradient(160deg,${C.dark},#0D4A22 55%,#1E6B3B)`,
      padding:"13px 16px 10px",position:"sticky",top:0,zIndex:50,
      boxShadow:"0 4px 20px rgba(26,59,42,0.4)",overflow:"hidden"}}>
      <IslamicBg op={0.09} col="#fff"/>
      <div style={{position:"relative",display:"flex",alignItems:"center",gap:10}}>
        <div style={{width:42,height:42,borderRadius:12,flexShrink:0,
          background:`linear-gradient(135deg,${C.gold},#A37C2B)`,
          display:"flex",alignItems:"center",justifyContent:"center",fontSize:22,
          boxShadow:"0 2px 10px rgba(198,168,75,0.4)"}}>🎓</div>
        <div>
          <div style={{color:"#fff",fontSize:17,fontWeight:800}}>رصد الطلاب</div>
          <SyncBadge/>
        </div>
        <div style={{marginRight:"auto",fontSize:11,padding:"4px 10px",borderRadius:20,fontWeight:600,
          background:unlocked?"rgba(34,197,94,0.2)":"rgba(198,168,75,0.2)",
          color:unlocked?"#86EFAC":C.gold,
          border:`1px solid ${unlocked?"rgba(34,197,94,0.3)":"rgba(198,168,75,0.3)"}`}}>
          {unlocked?"🔓 مفتوح":"🔒 محمي"}
        </div>
      </div>
      <div style={{height:2,background:`linear-gradient(90deg,transparent,${C.gold},transparent)`,
        marginTop:10,opacity:0.55}}/>
    </div>
  )

  // ── Bottom Nav ────────────────────────────────────────
  const NAV=[
    {key:"home",   icon:"🏠",label:"الرئيسية"},
    {key:"sheet",  icon:"📅",label:"الحضور"},
    {key:"halaqat",icon:"🕌",label:"الحلقات"},
    {key:"add",    icon:"✏️",label:"إضافة"},
  ]
  const BottomNav = () => (
    <nav style={{position:"fixed",bottom:0,left:0,right:0,zIndex:100,
      background:"rgba(255,255,255,0.97)",
      borderTop:`2px solid rgba(198,168,75,0.25)`,
      display:"flex",boxShadow:"0 -4px 20px rgba(21,128,61,0.1)"}}>
      {NAV.map(n=>(
        <button key={n.key} onClick={()=>navigate(n.key)} style={{
          flex:1,padding:"10px 2px 11px",border:"none",background:"transparent",
          display:"flex",flexDirection:"column",alignItems:"center",gap:2,
          cursor:"pointer",color:page===n.key?C.green:"#9CA3AF",position:"relative"}}>
          {n.key==="sheet"&&badgeCount>0&&(
            <div style={{position:"absolute",top:6,right:"18%",width:16,height:16,
              borderRadius:"50%",background:"#EF4444",color:"#fff",fontSize:9,fontWeight:800,
              display:"flex",alignItems:"center",justifyContent:"center"}}>{badgeCount}</div>
          )}
          <span style={{fontSize:21}}>{n.icon}</span>
          <span style={{fontSize:10,fontWeight:page===n.key?700:500}}>{n.label}</span>
          {page===n.key&&<div style={{width:20,height:3,borderRadius:2,
            background:`linear-gradient(90deg,${C.gold},${C.green})`}}/>}
        </button>
      ))}
    </nav>
  )

  const P = {padding:"14px",maxWidth:480,margin:"0 auto"}

  // ── Loading ───────────────────────────────────────────
  if (loading) return (
    <div style={{minHeight:"100vh",background:C.bg,display:"flex",flexDirection:"column",
      alignItems:"center",justifyContent:"center",direction:"rtl",gap:12}}>
      <div style={{fontSize:48}}>🎓</div>
      <div style={{fontSize:16,fontWeight:700,color:C.dark}}>جارٍ تحميل البيانات...</div>
      <div style={{fontSize:12,color:C.sub}}>يتصل بقاعدة البيانات ☁️</div>
    </div>
  )

  // ── HOME ──────────────────────────────────────────────
  const HomePage = () => {
    const avgPts = students.length
      ?(students.reduce((a,s)=>a+s.abs_points,0)/students.length).toFixed(1):"0"
    return (
      <div style={P}>
        <div style={{background:`linear-gradient(150deg,${C.dark},#0D4A22 60%,#1B6B3A)`,
          borderRadius:18,padding:"20px 18px",marginBottom:14,
          boxShadow:"0 4px 20px rgba(26,59,42,0.25)",position:"relative",overflow:"hidden"}}>
          <IslamicBg op={0.1} col="#fff"/>
          <div style={{position:"relative"}}>
            <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:6}}>
              <Star size={18}/>
              <span style={{fontSize:11,color:"rgba(255,255,255,0.6)"}}>
                {new Date().toLocaleDateString("ar-SA",{weekday:"long",day:"numeric",month:"long",year:"numeric"})}
              </span>
              <Star size={18}/>
            </div>
            <div style={{fontSize:22,fontWeight:800,color:"#fff",marginBottom:14}}>لوحة المتابعة</div>
            <Divider color={C.gold}/>
            <div style={{margin:"12px 0",background:"rgba(198,168,75,0.15)",borderRadius:10,
              padding:"8px 12px",border:"1px solid rgba(198,168,75,0.3)"}}>
              <div style={{fontSize:11,color:"rgba(255,255,255,0.8)",lineHeight:1.6}}>
                📍 كل جلسة غياب = نقطة &nbsp;|&nbsp; 4 نقاط = يوم &nbsp;|&nbsp; الافتراضي: حاضر
              </div>
            </div>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:10,marginTop:14}}>
              {[
                {label:"إجمالي الطلاب",val:students.length, color:"#86EFAC",bg:"rgba(34,197,94,0.15)"},
                {label:"في الخطر",     val:dangerList.length,color:"#FCA5A5",bg:"rgba(239,68,68,0.2)"},
                {label:"متوسط النقاط", val:avgPts,           color:C.gold,  bg:"rgba(198,168,75,0.2)"},
              ].map((s,i)=>(
                <div key={i} style={{background:s.bg,borderRadius:12,padding:"12px 8px",textAlign:"center",
                  border:"1px solid rgba(255,255,255,0.1)"}}>
                  <div style={{fontSize:26,fontWeight:800,color:s.color}}>{s.val}</div>
                  <div style={{fontSize:10,color:"rgba(255,255,255,0.6)",marginTop:3}}>{s.label}</div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <Card>
          <SecTitle>⚠️ منطقة الخطر</SecTitle>
          <div style={{fontSize:11,color:C.sub,textAlign:"center",marginBottom:10}}>
            تجاوز إجمالي الغياب {DANGER_DAYS*PTS_PER_DAY} نقطة ({DANGER_DAYS} أيام)
          </div>
          {dangerList.length===0
            ?<div style={{textAlign:"center",padding:"16px 0"}}>
               <div style={{fontSize:32}}>✅</div>
               <div style={{color:C.green,fontWeight:600,marginTop:6,fontSize:14}}>لا يوجد طلاب في منطقة الخطر</div>
             </div>
            :dangerList.map(s=><SCard key={s.id} student={s}/>)
          }
        </Card>

        <Card>
          <SecTitle>📋 قائمة الطلاب</SecTitle>
          <div style={{fontSize:11,color:C.sub,marginBottom:10}}>مرتبة حسب المستوى — اضغط للتفاصيل</div>
          {LEVELS.map((lv,li)=>{
            const lvS=byLevel.filter(s=>s.level===lv)
            if (!lvS.length) return null
            return (
              <div key={lv} style={{marginBottom:12}}>
                <div style={{display:"flex",alignItems:"center",gap:6,marginBottom:8,
                  padding:"5px 10px",borderRadius:8,
                  background:"rgba(21,128,61,0.08)",borderRight:`3px solid ${C.gold}`}}>
                  <span style={{fontSize:16}}>{"🥇🥈🥉"[li]}</span>
                  <span style={{fontSize:13,fontWeight:700,color:C.text}}>{lv}</span>
                  <span style={{fontSize:11,color:C.sub,marginRight:"auto"}}>{lvS.length} طالب</span>
                </div>
                {lvS.map(s=><SCard key={s.id} student={s}/>)}
              </div>
            )
          })}
        </Card>
      </div>
    )
  }

  // ── SHEET ─────────────────────────────────────────────
  const SheetPage = () => {
    const filtered = students.filter(s=>
      (sheetFH==="الكل"||s.halqa===sheetFH)&&
      (sheetFL==="الكل"||s.level===sheetFL)
    )
    const totalPtsToday = filtered.reduce((a,s)=>a+pendingPts(s),0)
    return (
      <div style={P}>
        <Card style={{padding:"14px 16px"}}>
          <SecTitle>📅 جدول حضور اليوم</SecTitle>
          <div style={{fontSize:11,color:C.sub,marginBottom:10}}>
            {new Date().toLocaleDateString("ar-SA",{weekday:"long",day:"numeric",month:"long"})}
          </div>
          <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:5,marginBottom:12}}>
            {SESSION_NAMES.map((n,i)=>(
              <div key={i} style={{background:"rgba(21,128,61,0.08)",borderRadius:8,padding:"6px 4px",
                textAlign:"center",border:"1px solid rgba(198,168,75,0.2)"}}>
                <div style={{fontSize:9,fontWeight:700,color:C.text,lineHeight:1.3}}>{n}</div>
              </div>
            ))}
          </div>
          <div style={{background:"linear-gradient(90deg,rgba(198,168,75,0.1),rgba(21,128,61,0.1))",
            borderRadius:10,padding:"8px 12px",border:"1px solid rgba(198,168,75,0.25)",marginBottom:10}}>
            <span style={{fontSize:12,color:C.text,fontWeight:600}}>
              🟩 أخضر = حاضر &nbsp;|&nbsp; 🟥 أحمر = غائب (+1 نقطة)
            </span>
          </div>
          <div style={{display:"flex",gap:6,flexWrap:"wrap",marginBottom:6}}>
            <Chip label="الكل" active={sheetFH==="الكل"} onClick={()=>setSheetFH("الكل")}/>
            {halaqat.map(h=><Chip key={h} label={h} active={sheetFH===h} onClick={()=>setSheetFH(h)}/>)}
          </div>
          <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>
            <Chip label="الكل" active={sheetFL==="الكل"} onClick={()=>setSheetFL("الكل")} color={C.gold}/>
            {LEVELS.map(l=><Chip key={l} label={l.replace("المستوى ","")} active={sheetFL===l}
              onClick={()=>setSheetFL(l)} color={C.gold}/>)}
          </div>
        </Card>

        <Card>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:10}}>
            <SecTitle>👥 الطلاب ({filtered.length})</SecTitle>
            {totalPtsToday>0&&(
              <span style={{fontSize:12,fontWeight:700,color:"#B91C1C",
                background:"#FEE2E2",padding:"3px 8px",borderRadius:8}}>{totalPtsToday} نقطة</span>
            )}
          </div>
          {filtered.length===0
            ?<div style={{color:C.sub,textAlign:"center",padding:16,fontSize:13}}>لا يوجد طلاب</div>
            :filtered.map(s=>(
               <SheetRow key={s.id} student={s} sessions={sessions} setSessions={setSessions}/>
             ))
          }
          {filtered.length>0&&(
            <>
              <Divider/>
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,margin:"10px 0"}}>
                <div style={{background:"rgba(21,128,61,0.08)",borderRadius:10,padding:"10px",textAlign:"center"}}>
                  <div style={{fontSize:22,fontWeight:800,color:C.green}}>
                    {filtered.filter(s=>pendingPts(s)===0).length}
                  </div>
                  <div style={{fontSize:11,color:C.sub}}>حاضر كامل</div>
                </div>
                <div style={{background:"rgba(239,68,68,0.08)",borderRadius:10,padding:"10px",textAlign:"center"}}>
                  <div style={{fontSize:22,fontWeight:800,color:"#B91C1C"}}>{totalPtsToday}</div>
                  <div style={{fontSize:11,color:C.sub}}>نقطة غياب</div>
                </div>
              </div>
              <Btn onClick={saveDay} sx={{opacity:syncStatus==="saving"?0.7:1}}
                disabled={syncStatus==="saving"}>
                {syncStatus==="saving"?"⏳ جارٍ الحفظ...":"💾 حفظ الحضور"}
              </Btn>
            </>
          )}
        </Card>

        <Card>
          <SecTitle>📊 تصدير واستيراد البيانات</SecTitle>
          <div style={{background:"rgba(21,128,61,0.06)",borderRadius:12,padding:14,
            border:"1px solid rgba(21,128,61,0.15)",marginBottom:10}}>
            <div style={{fontSize:13,fontWeight:700,color:C.text,marginBottom:8}}>📥 تحميل البيانات</div>
            <Btn onClick={exportCSV}>⬇️ تحميل ملف CSV</Btn>
          </div>
          <div style={{background:"rgba(198,168,75,0.06)",borderRadius:12,padding:14,
            border:"1px solid rgba(198,168,75,0.2)"}}>
            <div style={{fontSize:13,fontWeight:700,color:C.text,marginBottom:6}}>📤 استيراد قائمة طلاب</div>
            <div style={{fontSize:11,color:C.sub,marginBottom:10,lineHeight:1.6}}>
              أعمدة مطلوبة: name أو اسم، halqa أو حلقة، level أو مستوى.
            </div>
            <label style={{display:"block",width:"100%",padding:"12px",borderRadius:12,
              background:`linear-gradient(135deg,${C.gold},#A37C2B)`,
              color:"#fff",fontSize:14,fontWeight:700,textAlign:"center",
              cursor:"pointer",boxSizing:"border-box",
              boxShadow:"0 3px 12px rgba(198,168,75,0.35)"}}>
              ⬆️ استيراد ملف CSV
              <input type="file" accept=".csv,.xlsx,.xls" onChange={importCSV} style={{display:"none"}}/>
            </label>
            {importMsg&&(
              <div style={{marginTop:8,padding:"7px 12px",borderRadius:8,fontSize:12,fontWeight:600,
                background:importMsg.startsWith("✅")?"#DCFCE7":"#FEE2E2",
                color:importMsg.startsWith("✅")?C.green:"#B91C1C"}}>{importMsg}</div>
            )}
          </div>
        </Card>
      </div>
    )
  }

  // ── HALAQAT ───────────────────────────────────────────
  const HalaqatPage = () => {
    const halqaStudents = students.filter(s=>s.halqa===activeHalqa)
    const otherStudents = students.filter(s=>s.halqa!==activeHalqa)
    return (
      <div style={P}>
        <Card>
          <SecTitle>🕌 إدارة الحلقات</SecTitle>
          <div style={{display:"flex",flexWrap:"wrap",gap:8,marginBottom:14}}>
            {halaqat.map(h=><Chip key={h} label={h} active={activeHalqa===h} onClick={()=>setActiveHalqa(h)}/>)}
            {!halaqat.length&&<div style={{color:C.sub,fontSize:13}}>لا توجد حلقات</div>}
          </div>
          <Divider/>
          <div style={{fontSize:12,fontWeight:600,color:C.text,margin:"10px 0 6px"}}>➕ إضافة حلقة جديدة</div>
          <div style={{display:"flex",gap:8}}>
            <Inp sx={{flex:1}} placeholder="اسم الحلقة..." value={newHalqaName}
              onChange={e=>setNewHalqaName(e.target.value)} onKeyDown={e=>e.key==="Enter"&&addHalqa()}/>
            <button onClick={addHalqa} style={{padding:"0 16px",borderRadius:12,border:"none",
              cursor:"pointer",background:`linear-gradient(135deg,${C.gold},#A37C2B)`,
              color:"#fff",fontWeight:700,fontSize:13,fontFamily:"inherit"}}>+ إضافة</button>
          </div>
        </Card>

        {activeHalqa&&(
          <Card>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:12}}>
              <SecTitle>👥 {activeHalqa} ({halqaStudents.length})</SecTitle>
              <button onClick={()=>setConfirmDel({type:"halqa",name:activeHalqa})} style={{
                padding:"5px 12px",borderRadius:8,border:"1px solid #FECACA",
                background:"#FEF2F2",color:"#B91C1C",fontSize:12,fontWeight:700,cursor:"pointer"}}>
                🗑 حذف الحلقة
              </button>
            </div>
            {halqaStudents.length===0
              ?<div style={{color:C.sub,textAlign:"center",padding:14,fontSize:13}}>
                 لا يوجد طلاب في هذه الحلقة
               </div>
              :halqaStudents.map(s=>(
                 <div key={s.id} style={{display:"flex",alignItems:"center",gap:8,padding:"9px 0",
                   borderBottom:"1px solid rgba(198,168,75,0.12)"}}>
                   <Av name={s.name} id={s.id} size={36}/>
                   <div style={{flex:1,minWidth:0}}>
                     <div style={{fontSize:13,fontWeight:700,color:C.text,
                       overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{s.name}</div>
                     <div style={{fontSize:11,color:C.sub}}>{s.level} • {s.abs_points} نقطة</div>
                   </div>
                   {halaqat.filter(h=>h!==activeHalqa).length>0&&(
                     <select value="" onChange={e=>{ if(e.target.value) changeStudentHalqa(s,e.target.value) }}
                       style={{padding:"4px 8px",borderRadius:8,border:"1px solid rgba(198,168,75,0.4)",
                         fontSize:11,color:C.text,background:"#FEF9C3",cursor:"pointer",fontFamily:"inherit"}}>
                       <option value="">↔️ نقل</option>
                       {halaqat.filter(h=>h!==activeHalqa).map(h=>(
                         <option key={h} value={h}>{h}</option>
                       ))}
                     </select>
                   )}
                   <button onClick={()=>setConfirmDel({type:"student",student:s})}
                     style={{padding:"4px 10px",borderRadius:8,border:"1px solid #FECACA",
                       background:"#FEF2F2",color:"#B91C1C",fontSize:11,fontWeight:700,
                       cursor:"pointer",flexShrink:0}}>🗑</button>
                 </div>
               ))
            }
            {halaqat.length>1&&otherStudents.length>0&&(
              <div style={{marginTop:14,paddingTop:12,borderTop:"1px solid rgba(198,168,75,0.2)"}}>
                <div style={{fontSize:12,fontWeight:600,color:C.text,marginBottom:8}}>➕ نقل طالب إلى هذه الحلقة</div>
                <select value="" onChange={e=>{
                  if(e.target.value) changeStudentHalqa(students.find(s=>String(s.id)===e.target.value),activeHalqa)
                }} style={{width:"100%",padding:"10px 14px",borderRadius:12,
                  border:"2px solid rgba(198,168,75,0.35)",fontSize:13,
                  color:C.text,background:"rgba(240,247,240,0.6)",fontFamily:"inherit",outline:"none"}}>
                  <option value="">— اختر طالباً للنقل إلى هذه الحلقة —</option>
                  {halaqat.filter(h=>h!==activeHalqa).map(h=>{
                    const hs=otherStudents.filter(s=>s.halqa===h)
                    if(!hs.length) return null
                    return <optgroup key={h} label={h}>
                      {hs.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}
                    </optgroup>
                  })}
                </select>
              </div>
            )}
          </Card>
        )}

        <Card>
          <SecTitle>📋 جميع الطلاب ({students.length})</SecTitle>
          {!students.length
            ?<div style={{color:C.sub,textAlign:"center",padding:14,fontSize:13}}>لا يوجد طلاب</div>
            :students.map(s=>(
               <div key={s.id} style={{display:"flex",alignItems:"center",gap:8,padding:"9px 0",
                 borderBottom:"1px solid rgba(198,168,75,0.12)"}}>
                 <Av name={s.name} id={s.id} size={36}/>
                 <div style={{flex:1,minWidth:0}}>
                   <div style={{fontSize:13,fontWeight:700,color:C.text,
                     overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{s.name}</div>
                   <div style={{fontSize:11,color:C.sub}}>🕌 {s.halqa} &nbsp;|&nbsp; 📚 {s.level} &nbsp;|&nbsp; {s.abs_points} نقطة</div>
                 </div>
                 {halaqat.length>1&&(
                   <select value={s.halqa} onChange={e=>changeStudentHalqa(s,e.target.value)}
                     style={{padding:"4px 6px",borderRadius:8,border:"1px solid rgba(198,168,75,0.4)",
                       fontSize:11,color:C.text,background:"#F8FAFC",cursor:"pointer",
                       fontFamily:"inherit",maxWidth:100}}>
                     {halaqat.map(h=><option key={h} value={h}>{h}</option>)}
                   </select>
                 )}
                 <button onClick={()=>setConfirmDel({type:"student",student:s})}
                   style={{padding:"4px 10px",borderRadius:8,border:"1px solid #FECACA",
                     background:"#FEF2F2",color:"#B91C1C",fontSize:11,fontWeight:700,
                     cursor:"pointer",flexShrink:0}}>🗑</button>
               </div>
             ))
          }
        </Card>
      </div>
    )
  }

  // ── ADD ───────────────────────────────────────────────
  const AddPage = () => (
    <div style={P}>
      <Card>
        <SecTitle>✏️ إضافة طالب جديد</SecTitle>
        <div style={{marginBottom:14}}>
          <label style={{fontSize:13,fontWeight:600,color:C.text,marginBottom:5,display:"block"}}>اسم الطالب</label>
          <Inp placeholder="أدخل الاسم كاملاً..." value={form.name}
            onChange={e=>setForm(p=>({...p,name:e.target.value}))}/>
        </div>
        <div style={{marginBottom:14}}>
          <label style={{fontSize:13,fontWeight:600,color:C.text,marginBottom:5,display:"block"}}>🕌 الحلقة</label>
          {!halaqat.length
            ?<div style={{background:"#FEF2F2",borderRadius:10,padding:"10px 14px",color:"#B91C1C",fontSize:13}}>
               ⚠️ أضف حلقة أولاً من صفحة الحلقات
             </div>
            :<div style={{display:"flex",flexWrap:"wrap",gap:8}}>
               {halaqat.map(h=>(
                 <Chip key={h} label={h} active={(form.halqa||halaqat[0])===h}
                   onClick={()=>setForm(p=>({...p,halqa:h}))}/>
               ))}
             </div>
          }
        </div>
        <div style={{marginBottom:18}}>
          <label style={{fontSize:13,fontWeight:600,color:C.text,marginBottom:5,display:"block"}}>📚 المستوى</label>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:8}}>
            {LEVELS.map((lv,i)=>(
              <button key={lv} onClick={()=>setForm(p=>({...p,level:lv}))} style={{
                padding:"10px 6px",borderRadius:12,
                border:`1.5px solid ${form.level===lv?C.green:"rgba(198,168,75,0.3)"}`,
                cursor:"pointer",textAlign:"center",
                background:form.level===lv?C.green:"rgba(240,247,240,0.5)",
                color:form.level===lv?"#fff":C.text,fontFamily:"inherit"}}>
                <div style={{fontSize:20}}>{"🥇🥈🥉"[i]}</div>
                <div style={{fontSize:11,fontWeight:700,marginTop:3}}>{lv.replace("المستوى ","م.")}</div>
              </button>
            ))}
          </div>
        </div>
        <Divider/>
        <div style={{marginTop:12}}>
          <GBtn disabled={!form.name.trim()||!halaqat.length} onClick={addStudent}>✏️ إضافة الطالب</GBtn>
        </div>
      </Card>
      <Card>
        <SecTitle>📋 الطلاب المسجلون ({students.length})</SecTitle>
        {!students.length
          ?<div style={{color:C.sub,textAlign:"center",padding:14,fontSize:13}}>لا يوجد طلاب مسجلون بعد</div>
          :byLevel.map(s=><SCard key={s.id} student={s} onDelete={s=>setConfirmDel({type:"student",student:s})}/>)
        }
      </Card>
    </div>
  )

  // ── Modals ────────────────────────────────────────────
  const PwModal = () => (
    <div style={{position:"fixed",inset:0,background:"rgba(26,59,42,0.72)",
      display:"flex",alignItems:"center",justifyContent:"center",zIndex:200,padding:20}}
      onClick={()=>setShowPw(false)}>
      <div style={{background:"#fff",borderRadius:20,padding:28,width:"100%",maxWidth:340,
        border:`2px solid rgba(198,168,75,0.35)`,position:"relative",overflow:"hidden"}}
        onClick={e=>e.stopPropagation()}>
        <IslamicBg op={0.05} col={C.gold}/>
        <div style={{position:"relative",textAlign:"center",marginBottom:20}}>
          <div style={{fontSize:46,marginBottom:8}}>🔒</div>
          <div style={{display:"flex",justifyContent:"center",gap:8,alignItems:"center"}}>
            <Star size={24}/><span style={{fontSize:18,fontWeight:700,color:C.text}}>أدخل كلمة السر</span><Star size={24}/>
          </div>
          <Divider color={C.gold}/>
        </div>
        <Inp sx={{textAlign:"center",fontSize:22,letterSpacing:8,marginBottom:8,
          border:pwErr?"2px solid #B91C1C":"2px solid rgba(198,168,75,0.4)"}}
          type="password" placeholder="••••••••" value={pwVal}
          onChange={e=>{ setPwVal(e.target.value); setPwErr(false) }}
          onKeyDown={e=>e.key==="Enter"&&submitPw()} autoFocus/>
        {pwErr&&<div style={{color:"#B91C1C",fontSize:13,textAlign:"center",marginBottom:8,fontWeight:600}}>
          ❌ كلمة السر غير صحيحة
        </div>}
        <GBtn onClick={submitPw}>دخول</GBtn>
        <Btn bg="#9CA3AF" sx={{marginTop:8,background:"#F9FAFB",color:"#6B7280",
          boxShadow:"none",border:"1px solid #E5E7EB"}} onClick={()=>setShowPw(false)}>إلغاء</Btn>
      </div>
    </div>
  )

  const DelModal = () => {
    if (!confirmDel) return null
    const isStu = confirmDel.type==="student"
    const lbl   = isStu?confirmDel.student.name:confirmDel.name
    return (
      <div style={{position:"fixed",inset:0,background:"rgba(26,59,42,0.72)",
        display:"flex",alignItems:"center",justifyContent:"center",zIndex:200,padding:20}}
        onClick={()=>setConfirmDel(null)}>
        <div style={{background:"#fff",borderRadius:20,padding:24,width:"100%",maxWidth:320,
          border:`2px solid rgba(198,168,75,0.3)`,position:"relative",overflow:"hidden"}}
          onClick={e=>e.stopPropagation()}>
          <IslamicBg op={0.04} col={C.gold}/>
          <div style={{position:"relative",textAlign:"center",marginBottom:16}}>
            <div style={{fontSize:42,marginBottom:8}}>🗑</div>
            <div style={{fontSize:16,fontWeight:700,color:C.text,marginBottom:4}}>تأكيد الحذف</div>
            <div style={{fontSize:13,color:C.sub}}>هل تريد حذف {isStu?"الطالب":"الحلقة"}:</div>
            <div style={{fontSize:15,fontWeight:700,color:"#B91C1C",marginTop:6}}>"{lbl}"</div>
            {!isStu&&<div style={{fontSize:12,color:C.sub,marginTop:8,background:"#FEF9C3",
              borderRadius:8,padding:"8px 10px",border:"1px solid rgba(198,168,75,0.3)"}}>
              ⚠️ سيتم نقل طلابها إلى أول حلقة متاحة
            </div>}
          </div>
          <Btn bg="#B91C1C" sx={{marginBottom:8}} onClick={()=>{
            if(isStu) deleteStudent(confirmDel.student)
            else deleteHalqa(confirmDel.name)
          }}>نعم، احذف</Btn>
          <Btn bg="#9CA3AF" sx={{background:"#F9FAFB",color:"#6B7280",
            boxShadow:"none",border:"1px solid #E5E7EB"}} onClick={()=>setConfirmDel(null)}>إلغاء</Btn>
        </div>
      </div>
    )
  }

  return (
    <div style={{minHeight:"100vh",background:C.bg,direction:"rtl",
      fontFamily:"'Segoe UI',Tahoma,Arial,sans-serif",paddingBottom:80}}>
      <Header/>
      {page==="home"    &&<HomePage/>}
      {page==="sheet"   &&<SheetPage/>}
      {page==="halaqat" &&<HalaqatPage/>}
      {page==="add"     &&<AddPage/>}
      <BottomNav/>
      {showPw    &&<PwModal/>}
      {confirmDel&&<DelModal/>}
      {toast&&(
        <div style={{position:"fixed",bottom:90,left:"50%",transform:"translateX(-50%)",
          background:C.dark,color:"#fff",padding:"9px 22px",borderRadius:30,
          fontSize:13,fontWeight:600,zIndex:300,whiteSpace:"nowrap",
          boxShadow:"0 4px 16px rgba(0,0,0,0.3)",
          border:`1px solid rgba(198,168,75,0.3)`}}>{toast}</div>
      )}
    </div>
  )
}
