/* ==========================================================================
   LADYBIRD WHOLE-SCHOOL ACADEMIC RESULT MANAGEMENT SYSTEM
   01 - SEED DATA
   All of this is DEMO data. It is clearly marked with isDemo:true where
   relevant and can be wiped from Settings > Backup > "Clear demo data".
   ========================================================================== */

var STORAGE_KEY = "ladybird_whole_school_v1";


function seedState(){
  var sectionNursery = uid("sec"), sectionPrimary = uid("sec"), sectionJSS = uid("sec"), sectionSS = uid("sec");

  var deptScience = uid("dept"), deptArts = uid("dept"), deptCommercial = uid("dept");

  // Class-Arms: a "ClassArm" is a concrete teachable group, e.g. "JSS1A" or "SS1 Science A"
  function ca(section, name, dept){ return { id: uid("ca"), sectionId: section, name: name, departmentId: dept || null, active: true }; }

  var classArms = [
    ca(sectionNursery, "Nursery 1"),
    ca(sectionNursery, "Nursery 2"),
    ca(sectionPrimary, "Primary 1A"),
    ca(sectionPrimary, "Primary 1B"),
    ca(sectionPrimary, "Primary 2A"),
    ca(sectionJSS, "JSS1A"),
    ca(sectionJSS, "JSS1B"),
    ca(sectionJSS, "JSS2A"),
    ca(sectionSS, "SS1 Science A", deptScience),
    ca(sectionSS, "SS1 Arts A", deptArts),
    ca(sectionSS, "SS2 Commercial A", deptCommercial)
  ];

  var sessionId = uid("sess");
  var term1 = uid("term"), term2 = uid("term"), term3 = uid("term");

  var schemeSecondary = uid("ascheme");
  var schemePrimary = uid("ascheme");
  var schemeNursery = uid("ascheme");

  var gradingSecondary = uid("gscheme");
  var gradingNursery = uid("gscheme");

  function findCA(name){ for (var i=0;i<classArms.length;i++){ if (classArms[i].name===name) return classArms[i]; } return null; }

  var subjects = [
    { id: uid("subj"), name:"English Language", code:"ENG", sectionIds:[sectionJSS,sectionSS], departmentIds:[], core:true, includeInAverage:true, includeInRanking:true, passMark:40, order:1, active:true },
    { id: uid("subj"), name:"Mathematics", code:"MTH", sectionIds:[sectionJSS,sectionSS], departmentIds:[], core:true, includeInAverage:true, includeInRanking:true, passMark:40, order:2, active:true },
    { id: uid("subj"), name:"Biology", code:"BIO", sectionIds:[sectionSS], departmentIds:[deptScience], core:false, includeInAverage:true, includeInRanking:true, passMark:40, order:3, active:true },
    { id: uid("subj"), name:"Physics", code:"PHY", sectionIds:[sectionSS], departmentIds:[deptScience], core:false, includeInAverage:true, includeInRanking:true, passMark:40, order:4, active:true },
    { id: uid("subj"), name:"Commerce", code:"COM", sectionIds:[sectionSS], departmentIds:[deptCommercial], core:false, includeInAverage:true, includeInRanking:true, passMark:40, order:5, active:true },
    { id: uid("subj"), name:"Literature-in-English", code:"LIT", sectionIds:[sectionSS], departmentIds:[deptArts], core:false, includeInAverage:true, includeInRanking:true, passMark:40, order:6, active:true },
    { id: uid("subj"), name:"Islamic Studies", code:"ISL", sectionIds:[sectionJSS,sectionSS], departmentIds:[], core:false, includeInAverage:true, includeInRanking:true, passMark:40, order:7, active:true },
    { id: uid("subj"), name:"Basic Science", code:"BSC", sectionIds:[sectionJSS], departmentIds:[], core:true, includeInAverage:true, includeInRanking:true, passMark:40, order:8, active:true },
    { id: uid("subj"), name:"Number Work", code:"NUM", sectionIds:[sectionNursery,sectionPrimary], departmentIds:[], core:true, includeInAverage:true, includeInRanking:true, passMark:0, order:1, active:true },
    { id: uid("subj"), name:"Letter Work", code:"LET", sectionIds:[sectionNursery,sectionPrimary], departmentIds:[], core:true, includeInAverage:true, includeInRanking:true, passMark:0, order:2, active:true }
  ];

  var teacherA = uid("user"), teacherB = uid("user"), formTeacherC = uid("user"),
      admin1 = uid("user"), principal1 = uid("user"), superAdmin1 = uid("user"), supervisor1 = uid("user");

  var users = [
    { id: superAdmin1, username:"superadmin", password:"demo123", name:"Super Admin", role:"SUPER_ADMIN", photo:"", signature:"", active:true, isDemo:true },
    { id: admin1, username:"admin", password:"demo123", name:"Mrs. Grace Okoro", role:"ADMIN", photo:"", signature:"", active:true, isDemo:true },
    { id: principal1, username:"principal", password:"demo123", name:"Dr. Musa Ibrahim", role:"PRINCIPAL", photo:"", signature:"", active:true, isDemo:true },
    { id: supervisor1, username:"supervisor", password:"demo123", name:"Mr. Femi Adewale", role:"ACADEMIC_SUPERVISOR", photo:"", signature:"", active:true, isDemo:true },
    { id: teacherA, username:"teachera", password:"demo123", name:"Mr. Ahmad Sule", role:"TEACHER", photo:"", signature:"", active:true, isDemo:true },
    { id: teacherB, username:"teacherb", password:"demo123", name:"Mrs. Bimpe Alade", role:"TEACHER", photo:"", signature:"", active:true, isDemo:true },
    { id: formTeacherC, username:"teacherc", password:"demo123", name:"Mrs. Aisha Bello", role:"TEACHER", photo:"", signature:"", active:true, isDemo:true }
  ];

  var engSubj = subjects.filter(function(s){return s.code==="ENG";})[0];
  var mthSubj = subjects.filter(function(s){return s.code==="MTH";})[0];
  var jss1a = findCA("JSS1A"), jss1b = findCA("JSS1B");

  var teacherAssignments = [
    { id: uid("ta"), teacherId: teacherA, subjectId: engSubj.id, classArmId: jss1a.id, sessionId: sessionId, termId: term1, active:true },
    { id: uid("ta"), teacherId: teacherA, subjectId: engSubj.id, classArmId: jss1b.id, sessionId: sessionId, termId: term1, active:true },
    { id: uid("ta"), teacherId: teacherB, subjectId: mthSubj.id, classArmId: jss1a.id, sessionId: sessionId, termId: term1, active:true }
  ];

  var formTeacherAssignments = [
    { id: uid("fta"), teacherId: formTeacherC, classArmId: jss1a.id, sessionId: sessionId, active:true },
    { id: uid("fta"), teacherId: teacherA, classArmId: jss1a.id, sessionId: sessionId, active:false }
  ];

  function stu(name, gender, classArmId, sectionId, dept){
    return {
      id: uid("stu"), admissionNo: "LB/" + Math.floor(1000+Math.random()*9000),
      name:name, gender:gender, dob:"", photo:"",
      sectionId:sectionId, classArmId:classArmId, departmentId: dept||null,
      status:"Active", guardianPhone:"", address:"", customFields:{},
      enrollmentHistory:[{ sessionId:sessionId, classArmId:classArmId, sectionId:sectionId, departmentId: dept||null }],
      createdAt: Date.now(), isDemo:true
    };
  }

  var students = [
    stu("Ahmad Musa","Male", jss1a.id, sectionJSS),
    stu("Aisha Ali","Female", jss1a.id, sectionJSS),
    stu("Umar Bello","Male", jss1a.id, sectionJSS),
    stu("Chidinma Eze","Female", jss1a.id, sectionJSS),
    stu("Tunde Bakare","Male", jss1b.id, sectionJSS),
    stu("Grace Danladi","Female", findCA("SS1 Science A").id, sectionSS, deptScience),
    stu("Peter Obi","Male", findCA("SS1 Arts A").id, sectionSS, deptArts)
  ];
  students[1].customFields = {}; // Aisha profile intentionally incomplete (no DOB/photo/guardian phone)
  students[0].dob = "2013-04-12"; students[0].guardianPhone="0803 000 1111"; students[0].address="12 Palm Street, Kano";
  students[2].dob = "2013-01-02"; students[2].guardianPhone="0803 222 3333"; students[2].address="4 Zoo Road, Kano";
  students[3].dob = "2013-06-19"; students[3].guardianPhone="0803 444 5555"; students[3].address="9 Ring Road, Kano";

  var commentTemplates = [
    { id: uid("ct"), text:"Excellent performance. Keep it up.", category:"positive", sectionId:null, active:true },
    { id: uid("ct"), text:"Very good performance this term.", category:"positive", sectionId:null, active:true },
    { id: uid("ct"), text:"Good effort; continue working hard.", category:"neutral", sectionId:null, active:true },
    { id: uid("ct"), text:"Shows good potential; needs more consistency.", category:"neutral", sectionId:null, active:true },
    { id: uid("ct"), text:"Needs more concentration in class.", category:"improvement", sectionId:null, active:true },
    { id: uid("ct"), text:"Needs improvement in academic performance.", category:"improvement", sectionId:null, active:true },
    { id: uid("ct"), text:"Must improve class participation.", category:"improvement", sectionId:null, active:true }
  ];

  return {
    __app: "ladybird-whole-school", __version: 1,
    currentUser: null,
    view: "login",
    viewParams: {},
    school: {
      name: "Ladybird College",
      motto: "Knowledge, Character, Excellence",
      address: "12 Unity Road, Kano, Nigeria",
      phone: "0800 000 0000",
      email: "info@ladybirdcollege.example",
      website: "www.ladybirdcollege.example",
      logo: "",
      stamp: ""
    },
    sessions: [{ id: sessionId, name: "2026/2027", active:true }],
    currentSessionId: sessionId,
    terms: [
      { id: term1, sessionId: sessionId, name:"First Term", order:1, nextTermStartDate:"" },
      { id: term2, sessionId: sessionId, name:"Second Term", order:2, nextTermStartDate:"" },
      { id: term3, sessionId: sessionId, name:"Third Term", order:3, nextTermStartDate:"" }
    ],
    currentTermId: term1,
    sections: [
      { id: sectionNursery, name:"Nursery", order:1 },
      { id: sectionPrimary, name:"Primary", order:2 },
      { id: sectionJSS, name:"Junior Secondary", order:3 },
      { id: sectionSS, name:"Senior Secondary", order:4 }
    ],
    departments: [
      { id: deptScience, sectionId: sectionSS, name:"Science", active:true },
      { id: deptArts, sectionId: sectionSS, name:"Arts", active:true },
      { id: deptCommercial, sectionId: sectionSS, name:"Commercial", active:true }
    ],
    classArms: classArms,
    subjects: subjects,
    assessmentSchemes: [
      { id: schemeSecondary, name:"Secondary Standard", scope:"section", sectionIds:[sectionJSS,sectionSS],
        components:[
          { id: uid("comp"), name:"CA1", maxScore:15, weight:15, order:1, active:true },
          { id: uid("comp"), name:"CA2", maxScore:15, weight:15, order:2, active:true },
          { id: uid("comp"), name:"Exam", maxScore:70, weight:70, order:3, active:true }
        ] },
      { id: schemePrimary, name:"Primary Standard", scope:"section", sectionIds:[sectionPrimary],
        components:[
          { id: uid("comp"), name:"Test 1", maxScore:20, weight:20, order:1, active:true },
          { id: uid("comp"), name:"Test 2", maxScore:20, weight:20, order:2, active:true },
          { id: uid("comp"), name:"Exam", maxScore:60, weight:60, order:3, active:true }
        ] },
      { id: schemeNursery, name:"Nursery Descriptive", scope:"section", sectionIds:[sectionNursery],
        components:[
          { id: uid("comp"), name:"Continuous Assessment", maxScore:100, weight:100, order:1, active:true }
        ] }
    ],
    gradingSchemes: [
      { id: gradingSecondary, name:"WAEC-Style A1-F9", scope:"section", sectionIds:[sectionJSS,sectionSS,sectionPrimary],
        bands:[
          {grade:"A1",min:75,max:100,point:1,remark:"Excellent"},
          {grade:"B2",min:70,max:74,point:2,remark:"Very Good"},
          {grade:"B3",min:65,max:69,point:3,remark:"Good"},
          {grade:"C4",min:60,max:64,point:4,remark:"Credit"},
          {grade:"C5",min:55,max:59,point:5,remark:"Credit"},
          {grade:"C6",min:50,max:54,point:6,remark:"Credit"},
          {grade:"D7",min:45,max:49,point:7,remark:"Pass"},
          {grade:"E8",min:40,max:44,point:8,remark:"Pass"},
          {grade:"F9",min:0,max:39,point:9,remark:"Fail"}
        ]},
      { id: gradingNursery, name:"Descriptive Only", scope:"section", sectionIds:[sectionNursery],
        bands:[
          {grade:"Excellent",min:90,max:100,point:1,remark:"Excellent"},
          {grade:"Very Good",min:75,max:89,point:2,remark:"Very Good"},
          {grade:"Good",min:60,max:74,point:3,remark:"Good"},
          {grade:"Developing",min:40,max:59,point:4,remark:"Developing"},
          {grade:"Needs Improvement",min:0,max:39,point:5,remark:"Needs Improvement"}
        ]}
    ],
    rankingConfig: { basis:"average", scope:"classArm", tieMethod:"competition", requireCompleteResults:true },
    users: users,
    teacherAssignments: teacherAssignments,
    formTeacherAssignments: formTeacherAssignments,
    students: students,
    scores: [], // { id, studentId, subjectId, classArmId, sessionId, termId, components:{compId:val|'ABS'|'EXC'|null}, status }
    subjectProgress: {},    // key `${classArmId}::${subjectId}::${sessionId}::${termId}` -> {percent, names, at, by}
    classSubjectStatus: {}, // key `${classArmId}_${subjectId}_${sessionId}_${termId}` -> status
    classApproval: {}, // key `${classArmId}_${sessionId}_${termId}` -> {status, reviewedBy, approvedBy, publishedAt}
    studentComments: {}, // key `${studentId}_${sessionId}_${termId}` -> {formTeacherComment, principalComment, nextFees, examFee}
    commentTemplates: commentTemplates,
    signatures: [
      { id: uid("sig"), role:"PRINCIPAL", userId: principal1, name:"Dr. Musa Ibrahim", image:"", active:true }
    ],
    affectiveDomains: [
      {id:uid("dom"), name:"Punctuality", active:true}, {id:uid("dom"), name:"Neatness", active:true},
      {id:uid("dom"), name:"Cooperation", active:true}, {id:uid("dom"), name:"Leadership", active:true},
      {id:uid("dom"), name:"Honesty", active:true}
    ],
    psychomotorDomains: [
      {id:uid("dom"), name:"Handwriting", active:true}, {id:uid("dom"), name:"Sports", active:true},
      {id:uid("dom"), name:"Creativity", active:true}
    ],
    ratingLevels: ["Excellent","Very Good","Good","Fair","Poor"],
    domainScores: {}, // key `${studentId}_${sessionId}_${termId}` -> {affective:{domId:rating}, psychomotor:{domId:rating}}
    attendance: {}, // key `${studentId}_${sessionId}_${termId}` -> {totalDays, present, absent, late}
    reportTemplates: [
      { id: uid("rt"), name:"SS Premium Academic", sectionIds:[sectionSS], style:"classic-navy", showPhoto:true, showAttendance:true, showAffective:true, showFees:true, isDefault:true, active:true },
      { id: uid("rt"), name:"SS Modern Executive", sectionIds:[sectionSS], style:"modern-teal", showPhoto:true, showAttendance:true, showAffective:true, showFees:true, isDefault:false, active:true },
      { id: uid("rt"), name:"SS Royal Premium", sectionIds:[sectionSS], style:"royal-purple", showPhoto:true, showAttendance:true, showAffective:true, showFees:true, isDefault:false, active:true },
      { id: uid("rt"), name:"JSS Premium Academic", sectionIds:[sectionJSS], style:"crimson-gold", showPhoto:true, showAttendance:true, showAffective:true, showFees:true, isDefault:true, active:true },
      { id: uid("rt"), name:"JSS Corporate Slate", sectionIds:[sectionJSS], style:"corporate-slate", showPhoto:true, showAttendance:true, showAffective:true, showFees:true, isDefault:false, active:true },
      { id: uid("rt"), name:"JSS Elegant Serif", sectionIds:[sectionJSS], style:"elegant-serif", showPhoto:true, showAttendance:true, showAffective:true, showFees:true, isDefault:false, active:true },
      { id: uid("rt"), name:"Primary Child-Friendly", sectionIds:[sectionPrimary], style:"sunburst-orange", showPhoto:true, showAttendance:true, showAffective:true, showFees:true, isDefault:true, active:true },
      { id: uid("rt"), name:"Primary Forest Green", sectionIds:[sectionPrimary], style:"forest-green", showPhoto:true, showAttendance:true, showAffective:true, showFees:true, isDefault:false, active:true },
      { id: uid("rt"), name:"Nursery Early Learning", sectionIds:[sectionNursery], style:"minimal-mono", showPhoto:true, showAttendance:false, showAffective:true, showFees:true, isDefault:true, active:true },
      { id: uid("rt"), name:"Nursery Elegant Maroon", sectionIds:[sectionNursery], style:"double-frame-formal", showPhoto:true, showAttendance:false, showAffective:true, showFees:true, isDefault:false, active:true },
      { id: uid("rt"), name:"SS Premium Onyx & Gold", sectionIds:[sectionSS], style:"luxury-onyx-gold", showPhoto:true, showAttendance:true, showAffective:true, showFees:true, showPosition:true, isDefault:false, active:true },
      { id: uid("rt"), name:"SS Imperial Emerald", sectionIds:[sectionSS], style:"luxury-imperial-emerald", showPhoto:true, showAttendance:true, showAffective:true, showFees:true, showPosition:true, isDefault:false, active:true },
      { id: uid("rt"), name:"SS Sapphire Regal", sectionIds:[sectionSS], style:"luxury-sapphire-regal", showPhoto:true, showAttendance:true, showAffective:true, showFees:true, showPosition:true, isDefault:false, active:true },
      { id: uid("rt"), name:"JSS Burgundy Royal", sectionIds:[sectionJSS], style:"luxury-burgundy-royal", showPhoto:true, showAttendance:true, showAffective:true, showFees:true, showPosition:true, isDefault:false, active:true },
      { id: uid("rt"), name:"JSS Platinum Silver", sectionIds:[sectionJSS], style:"luxury-platinum-silver", showPhoto:true, showAttendance:true, showAffective:true, showFees:true, showPosition:true, isDefault:false, active:true },
      { id: uid("rt"), name:"JSS Midnight Champagne", sectionIds:[sectionJSS], style:"luxury-midnight-champagne", showPhoto:true, showAttendance:true, showAffective:true, showFees:true, showPosition:true, isDefault:false, active:true },
      { id: uid("rt"), name:"Primary Ivory & Gold", sectionIds:[sectionPrimary], style:"luxury-ivory-gold", showPhoto:true, showAttendance:true, showAffective:true, showFees:true, showPosition:true, isDefault:false, active:true },
      { id: uid("rt"), name:"Primary Rosewood Prestige", sectionIds:[sectionPrimary], style:"luxury-rosewood", showPhoto:true, showAttendance:true, showAffective:true, showFees:true, showPosition:true, isDefault:false, active:true },
      { id: uid("rt"), name:"Nursery Arabesque Emerald", sectionIds:[sectionNursery], style:"luxury-arabesque-emerald", showPhoto:true, showAttendance:false, showAffective:true, showFees:true, showPosition:true, isDefault:false, active:true },
      { id: uid("rt"), name:"Nursery Obsidian Copper", sectionIds:[sectionNursery], style:"luxury-obsidian-copper", showPhoto:true, showAttendance:false, showAffective:true, showFees:true, showPosition:true, isDefault:false, active:true }
    ],
    customFieldDefs: [], // {id,name,type,required,sectionIds,order,active}
    auditLog: [],
    notifications: [],
    isDemoData: true
  };
}

function addAudit(state, action, details){
  state.auditLog.unshift({
    id: uid("log"), time: new Date().toISOString(),
    user: state.currentUser ? state.currentUser.name : "System",
    role: state.currentUser ? state.currentUser.role : "",
    action: action, details: details || ""
  });
  if (state.auditLog.length > 500) state.auditLog.length = 500;
}
/* ==========================================================================
   02 - LIVE STATE SYNC (Netlify Functions -> Neon PostgreSQL) + GENERIC HELPERS
   ==========================================================================
   MIGRATION NOTE: this file used to talk to Firebase Firestore directly.
   It now talks to a small set of Netlify Functions (see netlify/functions/)
   which talk to Neon. Every OTHER source file (03-auth.js through
   23-boot.js) is UNCHANGED and still just reads/writes the module-level
   `state` object and calls scheduleSave()/persistNow() exactly as before -
   see master prompt section 62/63 ("keep the state object"). All Firebase
   references were confined to this one file plus firebase-config.js and
   the <script> tags in index.html (now removed).

   All shared school data still lives in ONE JSON document (school_state.state
   in Neon), mirroring the old records/core Firestore document. Photos/
   logo/signatures are still stored separately (Neon `media` table), one row
   per image, for the same reason as before (keep the main document small).

   Sync strategy: Firestore pushed changes to the browser (onSnapshot).
   Neon/Netlify Functions have no equivalent for a static frontend, so this
   file instead POLLS state-get.js every ~2s while the tab is visible and
   the user is logged in (see startLiveSync()). Revisions still work the
   same way: a poll that comes back with the same revision we already have
   is ignored; a newer revision is merged in and re-rendered - same "live"
   feel as before, just pull instead of push.
   ========================================================================== */

var state = null;
var saveTimer = null;
var _ladybirdNavStack = [];
var _ladybirdBackReady = false;
var _ladybirdBackListenerReady = false;

function initLadybirdBackNavigation(){
  if(_ladybirdBackReady || !state || !state.currentUser || !window.history || !window.history.pushState) return;
  var initial={view:state.view||"dashboard",params:JSON.parse(JSON.stringify(state.viewParams||{}))};
  _ladybirdNavStack=[initial];
  try{
    window.history.replaceState({ladybird:true,view:initial.view,params:initial.params},"");
    window.history.pushState({ladybirdBackGuard:true},"");
    _ladybirdBackReady=true;
  }catch(e){ return; }
  if(!_ladybirdBackListenerReady && window.addEventListener){
    _ladybirdBackListenerReady=true;
    window.addEventListener("popstate",function(){
      if(!state || !state.currentUser){
        try{window.history.pushState({ladybirdBackGuard:true},"");}catch(e){}
        return;
      }
      if(_ladybirdNavStack.length>1){
        _ladybirdNavStack.pop();
        var previous=_ladybirdNavStack[_ladybirdNavStack.length-1];
        state.view=previous.view;
        state.viewParams=JSON.parse(JSON.stringify(previous.params||{}));
        renderApp();
        if(window.scrollTo) window.scrollTo(0,0);
      }else{
        // Keep one in-app history entry at the root so Android Back cannot
        // immediately close the installed app or leave the school website.
        try{window.history.pushState({ladybirdBackGuard:true},"");}catch(e){}
      }
    });
  }
}
var _mediaCache = {};
var _mediaUnloaded = {};   // photos the school HAS but this device has not managed to load yet
var _mediaLoading = false;
var _mediaLastTry = 0;
var _lastKnownRev = -1;
var _firstSnapshotReceived = false;
var MEDIA_MARKER = "@media";
var _liveSyncTimer = null;
var _pendingSave = false;
var _saveInFlight = false;
var LOCAL_STATE_CACHE_KEY = "ladybird_state_cache_v1";

function uid(prefix){
  return (prefix||"id") + "_" + Math.random().toString(36).slice(2,9) + Date.now().toString(36).slice(-4);
}

var API_BASE = "/.netlify/functions";

function apiCall(path, options){
  return fetch(API_BASE + path, Object.assign({ credentials: "same-origin" }, options))
    .then(function(resp){
      return resp.json().catch(function(){ return {}; }).then(function(json){
        if (!resp.ok && json.ok === undefined) json.ok = false;
        if (!resp.ok && !json.error) json.error = "Request failed (" + resp.status + ")";
        json._httpStatus = resp.status;
        return json;
      });
    })
    .catch(function(err){
      return { ok:false, error:"Network error - check your internet connection.", _networkError:true };
    });
}

function apiLogin(identifier, password, portalType){
  return apiCall("/auth-login", { method:"POST", headers:{"Content-Type":"application/json"}, body: JSON.stringify({ identifier:identifier, password:password, portalType:portalType || "STAFF" }) });
}
function apiLogout(){
  return apiCall("/auth-logout", { method:"POST" });
}
function apiGetSession(){
  return apiCall("/auth-session", { method:"GET" });
}
function apiGetState(since){
  return apiCall("/state-get?since=" + encodeURIComponent(since), { method:"GET" });
}
var _incrementalSyncDisabledUntil = 0;
function apiGetStateChanges(since){
  if (Date.now() < _incrementalSyncDisabledUntil) return Promise.resolve(null);
  return apiCall("/state-changes?since=" + encodeURIComponent(since), { method:"GET" }).then(function(res){
    if (res && (res._httpStatus === 404 || res.reason === "feed-schema-unavailable")){
      // Keep old deployments and schools without migration 0016 on the
      // proven snapshot path without paying for a second request every poll.
      _incrementalSyncDisabledUntil = Date.now() + 60000;
      return null;
    }
    return res;
  });
}
/* The last version of the shared school record this device received from the server
   (photos as "@media" markers). Saves send only the difference from it - see 02b-delta.js.
   null = unknown yet (first-ever setup of an empty school / offline). */
var _serverBase = null;
var _authGeneration = 0;
function deltaClone(v){ return JSON.parse(JSON.stringify(v)); }

function apiSaveState(payload, baseRevision, patch, opId){
  // patch = only what this person changed (source/02b-delta.js); the whole record is sent only for first-time setup
  var body = patch ? { patch: patch, baseRevision: baseRevision } : { state: payload, baseRevision: baseRevision };
  if (opId) body.opId = opId;
  return apiCall("/state-save", { method:"POST", headers:{"Content-Type":"application/json"}, body: JSON.stringify(body) });
}
function apiGetMedia(key, etag){
  // etag = the version this device already holds: if unchanged the server answers with a tiny "notModified"
  return apiCall("/media-get?key=" + encodeURIComponent(key) + (etag ? "&etag=" + encodeURIComponent(etag) : ""), { method:"GET" });
}
function apiSaveMedia(key, dataUrl){
  return apiCall("/media-save", { method:"POST", headers:{"Content-Type":"application/json"}, body: JSON.stringify({ key:key, dataUrl:dataUrl }) });
}
/* UPGRADE D7: reserve N sequential admission numbers from the server (never issues the same number twice). */
function apiNextAdmissionNos(count){
  return apiCall("/admission-next?count=" + encodeURIComponent(count), { method:"GET" });
}
function apiDeleteMedia(key){
  return apiCall("/media-delete", { method:"POST", headers:{"Content-Type":"application/json"}, body: JSON.stringify({ key:key }) });
}

/* ---------- media (photos/logo/signatures) field registry ---------- */
function collectMediaFields(s){
  var fields = [];
  fields.push({ key:"logo", get:function(){return s.school.logo;}, set:function(v){s.school.logo=v;} });
  fields.push({ key:"stamp", get:function(){return s.school.stamp;}, set:function(v){s.school.stamp=v;} });
  (s.signatures||[]).forEach(function(sig){
    fields.push({ key:"sig_"+sig.id, get:function(){return sig.image;}, set:function(v){sig.image=v;} });
  });
  (s.students||[]).forEach(function(stu){
    fields.push({ key:"student_"+stu.id, get:function(){return stu.photo;}, set:function(v){stu.photo=v;} });
  });
  return fields;
}

/* PHOTO SAFETY (this block fixes a data-loss bug):
   The shared school data only holds a small "@media" marker for each photo;
   the picture itself is fetched separately. Before, if a photo failed to
   download on ONE device (slow network, server busy), that device treated it
   as "no photo" and its next save wrote an empty photo into the shared data
   for EVERYONE - every other device then showed no picture, and could even
   delete the stored image. Now:
   - a photo that exists but has not loaded yet is remembered in
     _mediaUnloaded and its marker is ALWAYS kept when saving;
   - a photo only gets deleted from storage when someone on THIS device
     actually removes it, never because another device's data had none. */
function rehydrateMediaFields(target){
  collectMediaFields(target).forEach(function(f){
    var v = f.get();
    if (v === MEDIA_MARKER){
      if (_mediaCache[f.key]){ f.set(_mediaCache[f.key]); delete _mediaUnloaded[f.key]; }
      else { f.set(""); _mediaUnloaded[f.key] = true; }
    } else if (!v){
      // The shared data says there is no photo (another device removed it).
      // Forget our local copy quietly - never delete storage because of it.
      if (f.key in _mediaCache) mediaCacheDelete(f.key);
      delete _mediaCache[f.key];
      delete _mediaUnloaded[f.key];
    }
  });
  // Photos load in the background, a few at a time, so the app opens at once
  // and a slow or busy server can no longer make loading fail wholesale.
  setTimeout(loadMediaInBackground, 50);
}

/* Kept for the existing callers: photos no longer block the app from
   opening (see loadMediaInBackground). */
function prefetchMedia(target){ return Promise.resolve(); }

/* ---------- photos kept on THIS device (mobile-data saver) ----------
   Before: every time the app opened, every student's photo was downloaded again (all
   300+, ~30 KB each as text) and nothing was ever kept. Now each photo is downloaded
   ONCE per device and stored in the browser's own database (IndexedDB). Later opens
   read it from the device for free. At most once a day each stored photo is re-checked
   with a tiny "has it changed?" request (the server answers "not modified" in a few
   bytes), so a replaced photo still shows up within a day. */
var MEDIA_REVALIDATE_MS = 24 * 60 * 60 * 1000;
var _mediaDbPromise = null;
function mediaDb(){
  if (_mediaDbPromise) return _mediaDbPromise;
  _mediaDbPromise = new Promise(function(resolve){
    try {
      if (typeof indexedDB === "undefined") return resolve(null);
      var req = indexedDB.open("ladybird-media", 1);
      req.onupgradeneeded = function(){ req.result.createObjectStore("photos", { keyPath: "k" }); };
      req.onsuccess = function(){ resolve(req.result); };
      req.onerror = function(){ resolve(null); };
      req.onblocked = function(){ resolve(null); };
    } catch (e) { resolve(null); }
  });
  return _mediaDbPromise;
}
function mediaStore(mode, fn){
  return mediaDb().then(function(db){
    if (!db) return null;
    return new Promise(function(resolve){
      try {
        var tx = db.transaction("photos", mode), r = fn(tx.objectStore("photos"));
        tx.oncomplete = function(){ resolve(r && r.result !== undefined ? r.result : true); };
        tx.onerror = tx.onabort = function(){ resolve(null); };
      } catch (e) { resolve(null); }
    });
  });
}
function mediaCacheGet(key){ return mediaStore("readonly", function(st){ return st.get(key); }).then(function(v){ return v && v.dataUrl ? v : null; }); }
function mediaCachePut(key, dataUrl, etag){ return mediaStore("readwrite", function(st){ return st.put({ k:key, dataUrl:dataUrl, etag:etag || "", checkedAt:Date.now() }); }); }
function mediaCacheDelete(key){ return mediaStore("readwrite", function(st){ return st.delete(key); }); }
function mediaCacheClear(){ return mediaStore("readwrite", function(st){ return st.clear(); }); }

/* Teachers only ever need the pictures of the classes they teach; whole-school roles need all.
   (Logo, stamp and signatures are always needed.) */
function mediaKeyInScope(key){
  try {
    var u = state && state.currentUser;
    if (!u) return false;
    if (key.indexOf("student_") !== 0 || isWholeSchoolRole(u.role)) return true;
    var stu = byId(state.students, key.slice(8));
    return !!stu && accessibleClassArmIds(u).indexOf(stu.classArmId) > -1;
  } catch (e) { return true; }
}

function applyLoadedMedia(key, dataUrl, force){
  _mediaCache[key] = dataUrl; delete _mediaUnloaded[key];
  collectMediaFields(state).forEach(function(f){ if (f.key === key && (force || !f.get())) f.set(dataUrl); });
  queueMediaPatch(key, dataUrl);   // swap the picture in place - NO full-screen redraw
}

var _mediaStale = {};            // key -> etag held on this device, due for the daily re-check
var _mediaRevalTimer = null;
function scheduleMediaRevalidation(){
  if (_mediaRevalTimer || !Object.keys(_mediaStale).length) return;
  _mediaRevalTimer = setTimeout(function(){ _mediaRevalTimer = null; revalidateMedia(); }, 4000);   // after the app has settled
}
function revalidateMedia(){
  if (!state || !state.currentUser) return;
  var keys = Object.keys(_mediaStale).slice(0, 4);
  if (!keys.length) return;
  Promise.all(keys.map(function(key){
    var etag = _mediaStale[key]; delete _mediaStale[key];
    return apiGetMedia(key, etag).then(function(res){
      if (!res || !res.ok) return;                                   // network trouble: next app open tries again
      if (res.found && res.notModified) return mediaCacheGet(key).then(function(r){ if (r) return mediaCachePut(key, r.dataUrl, r.etag); });   // same picture: just note the check
      if (res.found && res.dataUrl){ applyLoadedMedia(key, res.dataUrl, true); return mediaCachePut(key, res.dataUrl, res.etag); }   // changed elsewhere
      if (res.found === false) return mediaCacheDelete(key);
    }).catch(function(){});
  })).then(function(){
    // the long "let the app settle" wait is only before the FIRST batch; the rest follow closely
    if (Object.keys(_mediaStale).length && !_mediaRevalTimer) _mediaRevalTimer = setTimeout(function(){ _mediaRevalTimer = null; revalidateMedia(); }, 300);
  });
}

function loadMediaInBackground(){
  if (_mediaLoading || !state || !state.currentUser) return;
  var todo = collectMediaFields(state).filter(function(f){ return _mediaUnloaded[f.key] && !(f.key in _mediaCache) && mediaKeyInScope(f.key); });
  if (!todo.length){ scheduleMediaRevalidation(); return; }
  _mediaLoading = true; _mediaLastTry = Date.now();
  var next = 0, WORKERS = 6;
  function worker(){
    if (next >= todo.length) return Promise.resolve();
    var key = todo[next++].key;
    return mediaCacheGet(key).then(function(rec){
      if (rec){                                                      // already on this device: no download at all
        applyLoadedMedia(key, rec.dataUrl);
        if (Date.now() - (rec.checkedAt || 0) > MEDIA_REVALIDATE_MS) _mediaStale[key] = rec.etag || "";
        return;
      }
      return apiGetMedia(key).then(function(res){
        if (res && res.ok && res.found && res.dataUrl){
          applyLoadedMedia(key, res.dataUrl);
          mediaCachePut(key, res.dataUrl, res.etag);
        } else if (res && res.ok && res.found === false){
          delete _mediaUnloaded[key];   // storage really has no such picture - stop waiting for it
        }
        // any other failure: keep it marked as "not loaded yet" and retry later
      });
    }).catch(function(){}).then(worker);
  }
  var pool = [];
  for (var w = 0; w < Math.min(WORKERS, todo.length); w++) pool.push(worker());
  Promise.all(pool).then(function(){ _mediaLoading = false; scheduleMediaRevalidation(); });
}

/* PHOTO GLITCH FIX: photos used to trigger a redraw of the WHOLE screen every 25
   pictures and again at the end (each redraw re-embedding every photo), so the
   page flickered and froze until the last photo had loaded. Now each picture is
   swapped into the spot already on screen (every photo/logo spot carries a
   data-pk="<media key>" tag), a few per animation frame, and nothing else moves. */
var _mediaPatchQueue = [];
var _mediaPatchBusy = false;
function patchMediaInDom(key, dataUrl){
  if (typeof document === "undefined") return;
  var nodes = document.querySelectorAll('[data-pk="' + key + '"]');
  for (var i = 0; i < nodes.length; i++){
    var n = nodes[i];
    if (n.tagName === "IMG"){
      if (n.getAttribute("src") !== dataUrl) n.setAttribute("src", dataUrl);
    } else {
      var img = document.createElement("img");
      img.className = String(n.className).split(/\s+/).filter(function(c){ return c && !/fallback$/.test(c); }).join(" ");
      img.setAttribute("data-pk", key);
      img.setAttribute("decoding", "async");
      img.setAttribute("alt", "");
      img.setAttribute("src", dataUrl);
      if (n.parentNode) n.parentNode.replaceChild(img, n);
    }
  }
}
function queueMediaPatch(key, dataUrl){
  _mediaPatchQueue.push([key, dataUrl]);
  if (_mediaPatchBusy) return;
  _mediaPatchBusy = true;
  var step = function(){
    var n = 0;
    while (_mediaPatchQueue.length && n < 8){ var it = _mediaPatchQueue.shift(); patchMediaInDom(it[0], it[1]); n++; }
    if (_mediaPatchQueue.length) (window.requestAnimationFrame || setTimeout)(step); else _mediaPatchBusy = false;
  };
  (window.requestAnimationFrame || setTimeout)(step);
}

/* Uploads/deletes any changed media based on the LIVE (unclonded) state,
   comparing against what we already know is stored (_mediaCache), so we
   never re-upload an unchanged photo just because something else changed. */
function syncMediaFromState(liveState){
  collectMediaFields(liveState).forEach(function(f){
    var current = f.get();
    var cached = _mediaCache[f.key];
    if (current && current.indexOf("data:") === 0 && current !== cached){
      _mediaCache[f.key] = current;
      delete _mediaUnloaded[f.key];
      apiSaveMedia(f.key, current).then(function(res){
        if (!res.ok) console.error("Media upload failed for "+f.key, res.error);
        else mediaCachePut(f.key, current, res.etag);
      });
    } else if ((!current || current === "") && cached !== undefined){
      delete _mediaCache[f.key];
      mediaCacheDelete(f.key);
      apiDeleteMedia(f.key).then(function(res){
        if (!res.ok) console.error("Media delete failed for "+f.key, res.error);
      });
    }
  });
}

function applyMediaMarkers(payload){
  collectMediaFields(payload).forEach(function(f){
    f.set((_mediaCache[f.key] || _mediaUnloaded[f.key]) ? MEDIA_MARKER : "");
  });
}

/* ---------- local offline cache (best-effort, see master prompt #21) ---------- */
function cacheStateLocally(){
  try{
    // This cache is only for rendering the public sign-in screen offline.
    // Never persist student, score, parent, attendance, user, fee or other
    // school records in localStorage. Pending edits live separately in the
    // user/school-scoped IndexedDB queue and are replayed only after the
    // server verifies the matching session.
    var school = state && state.school ? state.school : {};
    var publicState = {
      school: {
        name: String(school.name || ""),
        motto: String(school.motto || "")
      },
      publicInfo: { demo:false }
    };
    localStorage.setItem(LOCAL_STATE_CACHE_KEY, JSON.stringify({ rev:_lastKnownRev, state:publicState }));
  }catch(e){ /* storage full/unavailable - offline sign-in branding is optional */ }
}
function loadCachedStateLocally(){
  try{
    var raw = localStorage.getItem(LOCAL_STATE_CACHE_KEY);
    if (!raw) return null;
    var parsed = JSON.parse(raw);
    return parsed && parsed.state ? parsed.state : null;
  }catch(e){ return null; }
}

/* ---------- boot / sync ---------- */
function loadState(callback){
  apiGetSession().then(function(sessionRes){
    var authedUser = (sessionRes && sessionRes.ok && sessionRes.authenticated) ? sessionRes.user : null;
    return apiGetState(-1).then(function(res){
      if (!res.ok) { var e = new Error(res.error || "Could not load school data."); e._res = res; throw e; }

      var incoming = res.state || {};
      var neverSeeded = Object.keys(incoming).length === 0 && !res.authenticated && authedUser === null && res.revision === 0;

      if (neverSeeded){
        // Brand new deployment: db/schema.sql inserted an empty state row.
        // Seed it now, exactly like the old "Firestore doc doesn't exist
        // yet" path did. This one save is allowed unauthenticated by
        // state-save.js because the row is still empty.
        state = seedState();
        _lastKnownRev = 0;
        _firstSnapshotReceived = true;
        return persistNow().then(function(){
          state.currentUser = null; state.view = "login"; state.viewParams = {};
        });
      }

      _lastKnownRev = res.revision;
      _firstSnapshotReceived = true;

      if (!authedUser){
        // Not logged in: only school branding is available pre-auth (see
        // state-get.js). Fill in empty collections so renderLoginView()
        // and friends don't have to special-case a half-populated state.
        state = Object.assign({
          students:[], scores:[], users:[], subjects:[], classArms:[], sections:[],
          departments:[], sessions:[], terms:[], teacherAssignments:[],
          formTeacherAssignments:[], commentTemplates:[], signatures:[],
          affectiveDomains:[], psychomotorDomains:[], customFieldDefs:[],
          reportTemplates:[], auditLog:[], notifications:[],
          classSubjectStatus:{}, subjectProgress:{}, classApproval:{}, studentComments:{},
          domainScores:{}, attendance:{}, school:{}
        }, incoming);
        state.currentUser = null; state.view = "login"; state.viewParams = {};
        _serverBase = null;
        return;
      }

      return prefetchMedia(incoming).then(function(){
        _serverBase = deltaClone(incoming);   // what the server has, BEFORE photos are filled in
        rehydrateMediaFields(incoming);
        state = incoming;
        if (typeof ensureBuiltInLuxuryTemplates === "function" && ensureBuiltInLuxuryTemplates(state)) scheduleSave();
        state.currentUser = authedUser;
        state.view = "dashboard";
        state.viewParams = {};
        cacheStateLocally();
        if (typeof ladybirdSaveOfflineSnapshot === "function"){
          ladybirdSaveOfflineSnapshot(_lastKnownRev, deltaClone(incoming)).catch(function(err){ console.warn("Private offline snapshot was not updated.", err); });
        }
        startLiveSync();
        // Resume durable work after a refresh/restart, but only after the
        // server has authenticated this same user and loaded the school scope.
        if (typeof ladybirdNextQueuedOperation === "function" && navigator.onLine !== false){
          ladybirdNextQueuedOperation().then(function(op){
            if (op && state && state.currentUser && String(state.currentUser.id) === String(op.userId)){
              _pendingSave = true;
              persistNow();
            }
          }).catch(function(err){ console.warn("Offline queue could not be resumed yet.", err); });
        }
      });
    });
  }).then(function(){
    if (callback) callback();
  }).catch(function(err){
    console.error("Could not load state", err);
    var cached = loadCachedStateLocally();
    if (cached){
      // A failed network check is NOT proof of authentication. Use only the
      // cached public school branding; keep all school records out of the
      // in-memory state until a fresh server session and state read succeed.
      state = {
        school: cached.school || {},
        publicInfo: { demo:false },
        students:[], scores:[], users:[], subjects:[], classArms:[], sections:[],
        departments:[], sessions:[], terms:[], teacherAssignments:[],
        formTeacherAssignments:[], commentTemplates:[], signatures:[],
        affectiveDomains:[], psychomotorDomains:[], customFieldDefs:[],
        reportTemplates:[], auditLog:[], notifications:[],
        classSubjectStatus:{}, subjectProgress:{}, classApproval:{}, studentComments:{},
        domainScores:{}, attendance:{}, fees:[], parents:[], currentUser:null,
        view:"login", viewParams:{}, offlineMode:true
      };
      _serverBase = null;
      if (callback) callback();
      setTimeout(function(){ toast("Offline sign-in only. School records stay locked until the server verifies your session.", "warn"); }, 300);
    } else {
      if (typeof showBootConnectionError === "function") showBootConnectionError();
      else alert("Could not connect to the school server. Check your internet connection, then reload this page.");
    }
  });
}

/* Called after a successful login (see tryLogin() in source/03-auth.js) to
   pull the REAL full state now that we're authenticated - before login we
   only ever had the public school-branding subset. */
function refreshFullStateAfterLogin(authedUser, expectedGeneration){
  var loginGeneration = Number.isInteger(expectedGeneration) ? expectedGeneration : _authGeneration;
  if (loginGeneration !== _authGeneration) return Promise.reject(new Error("Login attempt was superseded."));
  return apiGetState(-1).then(function(res){
    if (loginGeneration !== _authGeneration) throw new Error("Login attempt was superseded.");
    if (!res.ok) throw new Error(res.error || "Could not load school data.");
    var incoming = res.state || {};
    return prefetchMedia(incoming).then(function(){
      // Logout or a newer login may happen while media is loading. Never let
      // an older authentication response repopulate the private school state.
      if (loginGeneration !== _authGeneration) throw new Error("Login attempt was superseded.");
      _serverBase = deltaClone(incoming);
      rehydrateMediaFields(incoming);
      var keepView = state ? state.view : "dashboard";
      var keepParams = state ? state.viewParams : {};
      state = incoming;
      if (typeof ensureBuiltInLuxuryTemplates === "function" && ensureBuiltInLuxuryTemplates(state)) scheduleSave();
      state.currentUser = authedUser;
      state.view = keepView;
      state.viewParams = keepParams;
      _lastKnownRev = res.revision;
      cacheStateLocally();
      if (typeof ladybirdSaveOfflineSnapshot === "function"){
        ladybirdSaveOfflineSnapshot(_lastKnownRev, deltaClone(incoming)).catch(function(err){ console.warn("Private offline snapshot was not updated.", err); });
      }
      startLiveSync();
      if (typeof ladybirdNextQueuedOperation === "function" && navigator.onLine !== false){
        ladybirdNextQueuedOperation().then(function(op){
          if (op && state && state.currentUser && String(state.currentUser.id) === String(op.userId)){
            _pendingSave = true;
            persistNow();
          }
        }).catch(function(err){ console.warn("Offline queue could not be resumed after login.", err); });
      }
    });
  });
}

/* Restores "who's logged in on THIS device" after loadState() has already
   run (see window.addEventListener("DOMContentLoaded", ...) in
   source/23-boot.js: `loadState(function(){ restoreLocalSession(); ... })`.
   The real authentication already happened inside loadState() via the
   server session cookie (apiGetSession()) - this function just reports
   whether that succeeded, so 23-boot.js's existing call sequence keeps
   working unmodified. */
function restoreLocalSession(){
  return !!(state && state.currentUser);
}

/* Kept for the same "stay logged in" feel as before, though the actual
   auth boundary is now the server-side session cookie (see _auth.js),
   not this value. */
function persistLocalSession(user){
  try{ localStorage.setItem("ladybird_local_session", JSON.stringify({ userId: user.id })); }catch(e){}
}
function clearLocalSession(){
  try{ localStorage.removeItem("ladybird_local_session"); }catch(e){}
  try{ localStorage.removeItem(LOCAL_STATE_CACHE_KEY); }catch(e){}
}

/* How often to look for other people's changes: every 5 s while someone is actually using the
   screen, easing off to 15 s after a minute without a tap/keypress and 45 s after five minutes
   (an open-but-forgotten tab used to ask every 5 s all day - each ask is a request, a database
   query and keeps the database awake). Coming back to the tab always checks straight away. */
var _lastActivityAt = Date.now(), _timerPollAt = 0, _activityListening = false;
function noteActivity(){ _lastActivityAt = Date.now(); }
function pollEveryMs(){
  var idle = Date.now() - _lastActivityAt;
  return idle < 60000 ? 5000 : idle < 300000 ? 15000 : 45000;
}
function startLiveSync(){
  stopLiveSync();
  if (!_activityListening && typeof document !== "undefined" && document.addEventListener){
    _activityListening = true;
    ["pointerdown", "keydown", "touchstart", "scroll"].forEach(function(ev){ document.addEventListener(ev, noteActivity, { passive:true, capture:true }); });
  }
  _liveSyncTimer = setInterval(function(){
    if (!state || !state.currentUser) return;
    if (document.visibilityState === "hidden") return;
    if (navigator.onLine === false) return;
    if (Date.now() - _timerPollAt < pollEveryMs() - 250) return;
    _timerPollAt = Date.now();
    pollOnce();
  }, 5000);
}
function stopLiveSync(){
  if (_liveSyncTimer){ clearInterval(_liveSyncTimer); _liveSyncTimer = null; }
}

/* ---------- unsaved-work guard ----------
   Live-sync must NEVER replace what is on this screen while the person is
   typing, has a modal form open, or has a save that hasn't finished.
   Otherwise another device's save wipes out what they were filling in. */
var _lastInputAt = 0;
var _editedDuringFlight = false;
var _pollInFlight = false;
var _pollStartedAt = 0;
var _lastPollAt = 0;
var _retryTimer = null;
var _lastSaveFailToastAt = 0;
var TEXTLIKE = { text:1, number:1, tel:1, email:1, date:1, url:1, password:1, "":1 };

function fieldIsTextLike(f){
  if (!f || !f.tagName) return false;
  if (f.tagName === "TEXTAREA") return true;
  if (f.tagName !== "INPUT") return false;
  return !!TEXTLIKE[(f.type || "").toLowerCase()];
}

function userIsBusy(){
  // A form/dialog is open (add student, edit teacher, etc.)
  var mr = document.getElementById("modal-root");
  if (mr && mr.children && mr.children.length > 0) return true;
  var active = document.activeElement;
  var fields = document.querySelectorAll("input, textarea");
  for (var i = 0; i < fields.length; i++){
    var f = fields[i];
    if (!fieldIsTextLike(f)) continue;
    if (f.value === f.defaultValue) continue;          // nothing typed here
    if (f === active) return true;                      // typing right now
    if (Date.now() - _lastInputAt < 90000) return true; // typed in the last 90s
  }
  return false;
}

function hasUnsavedLocalWork(){
  return !!(saveTimer || _saveInFlight || _pendingSave || userIsBusy());
}

document.addEventListener("input", function(){ _lastInputAt = Date.now(); }, true);
document.addEventListener("change", function(){ _lastInputAt = Date.now(); }, true);

function applyIncrementalRootPatch(base, patch){
  if (!base || typeof base !== "object" || !patch || patch.v !== 1 ||
      !patch.o || typeof patch.o !== "object" || Array.isArray(patch.o)) return null;
  var next;
  try { next = deltaClone(base); } catch (e) { return null; }
  var keys = Object.keys(patch.o);
  for (var i = 0; i < keys.length; i++){
    var node = patch.o[keys[i]];
    // The first protocol version intentionally supports root replacement
    // only. Unknown patch operations always recover through a full snapshot.
    if (!node || typeof node !== "object" || !Object.prototype.hasOwnProperty.call(node, "=")) return null;
    try { next[keys[i]] = deltaClone(node["="]); } catch (e) { return null; }
  }
  return next;
}

function pollOnce(){
  if (_pollInFlight && Date.now() - _pollStartedAt < 20000) return;
  // Don't even ask the server while there is unsaved work: it saves a full
  // download of the school data on slow connections, and we could not apply
  // the answer safely anyway. We catch up as soon as the work is saved.
  if (hasUnsavedLocalWork()) return;
  if (Date.now() - _lastPollAt < 2500) return;
  _lastPollAt = Date.now();
  if (!_mediaLoading && Date.now() - _mediaLastTry > 60000 && Object.keys(_mediaUnloaded).length) loadMediaInBackground();
  _pollInFlight = true; _pollStartedAt = Date.now();

  function snapshotFallback(){
    return apiGetState(-1).then(function(res){ return { response:res, fullSnapshot:true }; });
  }

  apiGetStateChanges(_lastKnownRev).then(function(change){
    if (!change) return apiGetState(_lastKnownRev).then(function(res){ return { response:res, fullSnapshot:true }; });
    if (!change.ok){
      if (change._httpStatus === 401) return { response:change };
      if (change._networkError) return { skip:true };
      return snapshotFallback();
    }
    if (change.mode === "unchanged") return { skip:true };
    if (change.mode === "snapshot-required") return snapshotFallback();
    if (change.mode !== "patch" || change.fromRevision !== _lastKnownRev ||
        !Number.isSafeInteger(Number(change.revision)) || Number(change.revision) <= _lastKnownRev) return snapshotFallback();

    var keys = change.patch && change.patch.o ? Object.keys(change.patch.o) : [];
    if (!keys.length){
      // A no-op save may advance the revision without changing any state.
      _lastKnownRev = Number(change.revision);
      return { skip:true };
    }
    var patched = applyIncrementalRootPatch(_serverBase, change.patch);
    if (!patched) return snapshotFallback();
    return { response:{ ok:true, changed:true, state:patched, revision:Number(change.revision) }, fullSnapshot:false };
  }).then(function(result){
    if (!result || result.skip) return;
    var res = result.response;
    if (!res || !res.ok){
      if (res && res._httpStatus === 401){ sessionExpired(); }
      return;
    }
    if (res.authenticated === false){ sessionExpired(); return; }
    if (!res.changed) return;
    return prefetchMedia(res.state).then(function(){
      // The person may have started typing while this was downloading.
      // If so, throw this copy away - we will fetch a fresh one later.
      if (hasUnsavedLocalWork()) return;
      _serverBase = deltaClone(res.state);
      rehydrateMediaFields(res.state);
      var keepUser = state.currentUser, keepView = state.view, keepParams = state.viewParams;
      state = res.state;
      state.currentUser = keepUser; state.view = keepView; state.viewParams = keepParams;
      _lastKnownRev = res.revision;
      cacheStateLocally();
      toast(result.fullSnapshot ? "Updated from another device." : "Changes synced from another device.");
      renderApp();
    });
  }).catch(function(){ /* transient network hiccup - next poll will retry */ })
    .then(function(){ _pollInFlight = false; });
}

function clearPrivateStateAfterAuthLoss(){
  // Retain only public school branding. The separate IndexedDB sync queue is
  // intentionally untouched so pending changes and their audit patches can
  // be recovered only after the same user authenticates again.
  if (saveTimer){ clearTimeout(saveTimer); saveTimer = null; }
  if (_retryTimer){ clearTimeout(_retryTimer); _retryTimer = null; }
  _pendingSave = false;
  _editedDuringFlight = false;
  _serverBase = null;
  var school = state && state.school || {};
  state = {
    school:{ name:String(school.name || ""), motto:String(school.motto || "") },
    publicInfo:{ demo:false },
    students:[], scores:[], users:[], subjects:[], classArms:[], sections:[],
    departments:[], sessions:[], terms:[], teacherAssignments:[],
    formTeacherAssignments:[], commentTemplates:[], signatures:[],
    affectiveDomains:[], psychomotorDomains:[], customFieldDefs:[],
    reportTemplates:[], auditLog:[], notifications:[],
    classSubjectStatus:{}, subjectProgress:{}, classApproval:{}, studentComments:{},
    domainScores:{}, attendance:{}, fees:[], parents:[],
    currentUser:null, view:"login", viewParams:{}, offlineMode:navigator.onLine === false
  };
  clearLocalSession();
  if (typeof mediaCacheClear === "function") mediaCacheClear();
}

function sessionExpired(){
  _authGeneration++;
  stopLiveSync();
  clearPrivateStateAfterAuthLoss();
  toast("Your session has expired - please sign in again. Saved offline changes remain protected for recovery after sign-in.", "warn");
  renderApp();
}

function scheduleSave(){
  if (_saveInFlight) _editedDuringFlight = true;
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(function(){ saveTimer = null; persistNow(); }, 1500);
}

function scheduleRetry(){
  if (_retryTimer) return;
  _retryTimer = setTimeout(function(){
    _retryTimer = null;
    if (_pendingSave && !_saveInFlight && navigator.onLine !== false){ _pendingSave = false; persistNow(); }
  }, 8000);
}

function setSaveIndicator(text){
  var ind = document.getElementById("save-indicator");
  if (ind) ind.textContent = text;
}

function persistNow(){
  if (!state) return Promise.resolve();
  var saveAuthGeneration = _authGeneration;
  if (saveTimer){ clearTimeout(saveTimer); saveTimer = null; }
  if (_saveInFlight){ _pendingSave = true; _editedDuringFlight = true; return Promise.resolve(); }
  syncMediaFromState(state);
  var currentPayload;
  try{ currentPayload = JSON.parse(JSON.stringify(state)); }
  catch(e){ console.error("Could not serialize state for saving", e); return Promise.resolve(); }
  delete currentPayload.currentUser; delete currentPayload.view; delete currentPayload.viewParams;
  applyMediaMarkers(currentPayload);

  // Send only what THIS device changed since it last heard from the server.
  // (No baseline yet = first-ever setup of an empty school: send everything.)
  var currentPatch = null;
  if (_serverBase){
    currentPatch = deltaBuild(_serverBase, currentPayload);
  }

  _saveInFlight = true;
  _editedDuringFlight = false; // edits after this point are newer than the selected operation

  var queuedOperation = null;
  var sendPayload = currentPayload, sendPatch = currentPatch, sendRevision = _lastKnownRev, opId = null;
  var preparation;
  if (_serverBase && typeof ladybirdNextQueuedOperation === "function" && typeof ladybirdQueueOperation === "function"){
    preparation = ladybirdNextQueuedOperation().then(function(existing){
      if (existing){
        queuedOperation = existing;
        sendPayload = existing.snapshot;
        sendPatch = existing.payload;
        sendRevision = existing.baseRevision;
        opId = existing.opId;
        if (!sendPayload || !sendPatch){
          throw new Error("A saved offline operation is incomplete and has been retained for recovery.");
        }
        // Preserve edits made after the queued snapshot; they will be saved as a
        // separate delta only after this immutable operation is acknowledged.
        if (deltaBuild(sendPayload, currentPayload)) _editedDuringFlight = true;
        return true;
      }
      if (!currentPatch){
        _saveInFlight = false;
        if (!saveTimer) setSaveIndicator("All changes saved");
        return false;
      }
      return ladybirdQueueOperation({
        type:"school-state-patch",
        recordId:"school-state",
        payload:currentPatch,
        snapshot:currentPayload,
        baseRevision:_lastKnownRev
      }).then(function(created){
        queuedOperation = created;
        opId = created.opId;
        return true;
      });
    });
  } else {
    preparation = Promise.resolve(true);
  }

  return preparation.then(function(shouldSend){
    if (!shouldSend) return null;
    return apiSaveState(sendPayload, sendRevision, sendPatch, opId);
  }).then(function(result){
    if (!result || !result.ok || !result.replayed) return result;
    // A previous request may have committed while its response was lost.
    // The ledger intentionally stores a compact response, so fetch the
    // authoritative current school state before advancing the local baseline.
    return apiGetState(-1).then(function(fresh){
      if (!fresh || !fresh.ok || !fresh.state) throw new Error("The saved operation was replayed, but the latest school state could not be refreshed. It remains queued for safe retry.");
      result._replayState = fresh.state;
      result._replayRevision = fresh.revision;
      return result;
    });
  }).then(function(result){
    if (saveAuthGeneration !== _authGeneration){
      _saveInFlight = false;
      // A request may have committed just before logout/expiry. Acknowledge
      // its exact queued operation, but never restore private state from its response.
      if (result && result.ok && queuedOperation && typeof ladybirdUpdateQueuedOperation === "function"){
        ladybirdUpdateQueuedOperation(queuedOperation.opId, { status:"synced", syncedAt:Date.now(), lastError:null }).catch(function(){});
      }
      // A different user may have signed in and edited while the old request
      // was still in flight. Resume that user's pending save after releasing
      // the previous request lock; never apply the old response to their state.
      if (state && state.currentUser && _pendingSave){
        _pendingSave = false;
        persistNow();
      }
      return;
    }
    if (!result) return;
    _saveInFlight = false;
    if (!result.ok){
      if (result._httpStatus === 401){ sessionExpired(); return; }
      if (result._httpStatus === 403 || result._httpStatus === 422){
        if (queuedOperation && typeof ladybirdUpdateQueuedOperation === "function"){
          ladybirdUpdateQueuedOperation(queuedOperation.opId, { status:"failed", lastError:result.error || "Server rejected this change." }).catch(function(){});
        }
        toast(result.error || "You don't have permission to save that change.", "error");
        setSaveIndicator(result._httpStatus === 422 ? "Not saved - please correct and try again" : "Not saved - no permission");
        return;
      }
      if (queuedOperation && typeof ladybirdUpdateQueuedOperation === "function"){
        ladybirdUpdateQueuedOperation(queuedOperation.opId, { status:"retry", attempts:(queuedOperation.attempts||0)+1, lastError:result.error || "Temporary save failure." }).catch(function(){});
      }
      if (Date.now() - _lastSaveFailToastAt > 30000){
        _lastSaveFailToastAt = Date.now();
        toast("Could not save to the school server - your change is kept on this device for retry.", "error");
      }
      setSaveIndicator(queuedOperation ? "Saved on this device — waiting to sync" : "Not saved yet — keep this page open");
      _pendingSave = true;
      scheduleRetry();
      return;
    }

    // Acknowledge only after the server has confirmed the operation. If this
    // local acknowledgement fails, replay is still safe because the server
    // returns the stored response for this exact operation ID.
    if (queuedOperation && typeof ladybirdUpdateQueuedOperation === "function"){
      ladybirdUpdateQueuedOperation(queuedOperation.opId, { status:"synced", syncedAt:Date.now(), lastError:null })
        .catch(function(ackError){ console.error("Could not acknowledge local sync queue item; safe replay will recover it.", ackError); });
    }

    var newerLocalEdits = _editedDuringFlight || !!saveTimer;
    if (result.notice) toast(result.notice, "warn");
    if (result._replayState){
      // The server already committed this exact operation before the client
      // restarted/retried. Advance the baseline to the authoritative state,
      // then save any edits made after the queued snapshot as a new delta.
      _lastKnownRev = result._replayRevision;
      _serverBase = deltaClone(result._replayState);
      if (deltaBuild(_serverBase, currentPayload)) newerLocalEdits = true;
      result.revision = result._replayRevision;
      result.state = result._replayState;
      result.merged = true;
    }

    if (!result.merged){
      _lastKnownRev = result.revision;
      _serverBase = deltaClone(sendPayload);   // exactly the snapshot represented by the acknowledged operation
    } else if (newerLocalEdits){
      _pendingSave = true;
    } else if (userIsBusy()){
      // Person is typing/has a form open: don't replace the screen.
    } else {
      _lastKnownRev = result.revision;
      _serverBase = deltaClone(result.state);
      rehydrateMediaFields(result.state);
      var keepUser = state.currentUser, keepView = state.view, keepParams = state.viewParams;
      state = result.state;
      state.currentUser = keepUser; state.view = keepView; state.viewParams = keepParams;
      if (!result.notice) toast("Some changes made elsewhere while you were away have been merged in alongside yours.", "warn");
      renderApp();
    }
    cacheStateLocally();
    if (typeof ladybirdSaveOfflineSnapshot === "function"){
      var savedSnapshot = result.state || sendPayload;
      ladybirdSaveOfflineSnapshot(_lastKnownRev, deltaClone(savedSnapshot)).catch(function(err){ console.warn("Private offline snapshot was not updated.", err); });
    }
    if (_pendingSave){ _pendingSave = false; setSaveIndicator("Saving…"); persistNow(); }
    else {
      if (!saveTimer) setSaveIndicator("All changes saved");
      setTimeout(pollOnce, 400);
    }
  }).catch(function(err){
    _saveInFlight = false;
    if (saveAuthGeneration !== _authGeneration){
      // The old request finished after logout/expiry. Do not schedule retries
      // or surface its private error under the signed-out screen.
      if (state && state.currentUser && _pendingSave){ _pendingSave = false; persistNow(); }
      return;
    }
    console.error("Save failed", err);
    if (queuedOperation && typeof ladybirdUpdateQueuedOperation === "function"){
      ladybirdUpdateQueuedOperation(queuedOperation.opId, { status:"retry", attempts:(queuedOperation.attempts||0)+1, lastError:err.message || "Network or local storage failure." }).catch(function(){});
    }
    if (Date.now() - _lastSaveFailToastAt > 30000){
      _lastSaveFailToastAt = Date.now();
      toast("Could not save to the school server - your change is kept on this device for retry.", "error");
    }
    setSaveIndicator(queuedOperation ? "Saved on this device — waiting to sync" : "Not saved yet — keep this page open");
    _pendingSave = true;
    scheduleRetry();
  });
}

window.addEventListener("online", function(){
  if (_pendingSave) persistNow();
});

document.addEventListener("visibilitychange", function(){
  if (document.visibilityState === "hidden"){
    if (saveTimer) persistNow();                       // flush before the phone suspends the page
  } else if (state && state.currentUser){
    pollOnce();                                        // catch up the moment the app is reopened
  }
});

document.addEventListener("focusout", function(){
  setTimeout(function(){
    if (state && state.currentUser && !hasUnsavedLocalWork()) pollOnce();
  }, 1500);
}, true);

function resetToDemo(){
  if (state.students.some(function(s){ return !s.isDemo; })){
    alert("This school has real student records, so Reload Demo Data is disabled to protect them. Use Export Backup first if you really need to start over, then Wipe All Data.");
    return;
  }
  if (!window.confirm("This will erase everything for the WHOLE SCHOOL (all devices) and reload the built-in demo data. Continue?")) return;
  if (window.prompt("Type RELOAD to confirm:") !== "RELOAD"){ alert("Cancelled - no changes made."); return; }
  var keepUser = state.currentUser;
  state = seedState();
  state.currentUser = keepUser;
  persistNow();
  renderApp();
}

function wipeAllData(){
  if (!window.confirm("This will PERMANENTLY erase all school data for EVERYONE (students, scores, settings, everything, on every device). This cannot be undone. Continue?")) return;
  if (!window.confirm("Are you absolutely sure? This affects the live database used by the whole school.")) return;
  var confirmText = window.prompt("Type WIPE to confirm total data deletion:");
  if (confirmText !== "WIPE") { alert("Cancelled - no changes made."); return; }
  var keepUser = state.currentUser;
  state = seedState();
  state.students = []; state.scores = []; state.studentComments = {}; state.classApproval = {};
  state.classSubjectStatus = {}; state.subjectProgress = {}; state.auditLog = []; state.isDemoData = false;
  state.currentUser = keepUser;
  persistNow();
  renderApp();
}

function exportBackup(){
  var payload = Object.assign({}, state, { currentUser: null, view:"login" });
  var blob = new Blob([JSON.stringify(payload, null, 2)], { type:"application/json" });
  var url = URL.createObjectURL(blob);
  var a = document.createElement("a");
  var dateStr = new Date().toISOString().slice(0,10);
  var safeSchool = (state.school.name || "Ladybird").replace(/[^a-z0-9]+/gi,"-");
  a.href = url; a.download = safeSchool + "-Backup-" + dateStr + ".json";
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  setTimeout(function(){ URL.revokeObjectURL(url); }, 1000);
  addAudit(state, "Backup exported", "");
  scheduleSave();
}

function importBackupFromFile(file){
  var reader = new FileReader();
  reader.onload = function(){
    try{
      var data = JSON.parse(reader.result);
      if (!data || data.__app !== "ladybird-whole-school"){
        alert("This file doesn't look like a valid backup for this system.");
        return;
      }
      if (!window.confirm("Import this backup? This will REPLACE all data for the WHOLE SCHOOL (all devices) with the contents of this file.")) return;
      var keepUser = state.currentUser;
      data.currentUser = keepUser; data.view = state.view; data.viewParams = {};
      state = data;
      persistNow();
      renderApp();
      alert("Backup imported successfully.");
    }catch(e){
      alert("Could not read that file. Please make sure it's a valid exported backup .json file.");
      console.error(e);
    }
  };
  reader.readAsText(file);
}

/* ---------- generic lookup helpers ---------- */
function byId(arr, id){ for (var i=0;i<arr.length;i++){ if (arr[i].id===id) return arr[i]; } return null; }
function whereEq(arr, key, val){ return arr.filter(function(x){ return x[key]===val; }); }

function sectionName(id){ var s = byId(state.sections, id); return s ? s.name : ""; }
function classArmName(id){ var c = byId(state.classArms, id); return c ? c.name : ""; }
function departmentName(id){ if(!id) return ""; var d = byId(state.departments, id); return d ? d.name : ""; }
function subjectName(id){ var s = byId(state.subjects, id); return s ? s.name : ""; }
function userName(id){ var u = byId(state.users, id); return u ? u.name : ""; }
function termName(id){ var t = byId(state.terms, id); return t ? t.name : ""; }
function sessionName(id){ var s = byId(state.sessions, id); return s ? s.name : ""; }

function formatNaira(n){
  n = Number(n)||0;
  return "\u20A6" + n.toLocaleString("en-NG", {maximumFractionDigits:2});
}

function escapeHtml(str){
  if (str===undefined || str===null) return "";
  return String(str).replace(/[&<>"']/g, function(c){
    return { "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c];
  });
}

function el(id){ return document.getElementById(id); }
function qs(sel, root){ return (root||document).querySelector(sel); }
function qsa(sel, root){ return Array.prototype.slice.call((root||document).querySelectorAll(sel)); }

function toast(msg, kind){
  var host = el("toast-host");
  if (!host){
    host = document.createElement("div");
    host.id = "toast-host";
    host.style.cssText = "position:fixed;bottom:80px;left:50%;transform:translateX(-50%);z-index:9999;display:flex;flex-direction:column;gap:8px;align-items:center;";
    document.body.appendChild(host);
  }
  var t = document.createElement("div");
  t.textContent = msg;
  var bg = kind==="error" ? "linear-gradient(135deg,#C0304A,#8E1F33)" : (kind==="warn" ? "linear-gradient(135deg,#D19A2A,#A66A00)" : "linear-gradient(135deg,#12906A,#0A5F46)");
  t.style.cssText = "background:"+bg+";color:#fff;padding:12px 22px;border-radius:14px;font-size:13px;font-weight:700;letter-spacing:.01em;border:1px solid rgba(255,255,255,.2);box-shadow:0 1px 0 rgba(255,255,255,.28) inset,0 18px 38px -12px rgba(8,26,51,.55);opacity:0;transition:opacity .2s;max-width:88vw;text-align:center;";
  host.appendChild(t);
  requestAnimationFrame(function(){ t.style.opacity = "1"; });
  setTimeout(function(){ t.style.opacity="0"; setTimeout(function(){ t.remove(); }, 250); }, 2600);
}

function goto(view, params){
  if(state && state.currentUser && !_ladybirdBackReady) initLadybirdBackNavigation();
  state.view = view;
  state.viewParams = params || {};
  if(_ladybirdBackReady && window.history && window.history.pushState){
    var entry={view:view,params:JSON.parse(JSON.stringify(state.viewParams||{}))};
    _ladybirdNavStack.push(entry);
    try{window.history.pushState({ladybird:true,view:entry.view,params:entry.params},"");}catch(e){}
  }
  renderApp();
  if(window.scrollTo) window.scrollTo(0,0);
}
/* ==========================================================================
   02a - PERSISTENT OFFLINE QUEUE (Slice 5)
   Durable, user-scoped queue integrated with the state-save patch path.
   Server operation IDs provide safe replay after a lost response. Failed
   items remain recoverable; dedicated feature endpoints are not queued here.
   No credentials, session cookies or password material are stored here.
   ========================================================================== */
"use strict";

var LADYBIRD_SYNC_DB = "ladybird-sync";
var LADYBIRD_SYNC_DB_VERSION = 1;
var _ladybirdSyncDbPromise = null;

function ladybirdSyncIdentity(){
  var user = state && state.currentUser;
  if (!user || !user.id) return null;
  var school = state && state.school || {};
  var tenantId = String(school.id || school.schoolId || school.slug || "default");
  return { userId:String(user.id), tenantId:tenantId };
}

function ladybirdOpenSyncDb(){
  if (_ladybirdSyncDbPromise) return _ladybirdSyncDbPromise;
  _ladybirdSyncDbPromise = new Promise(function(resolve){
    if (typeof indexedDB === "undefined") return resolve(null);
    var req;
    try { req = indexedDB.open(LADYBIRD_SYNC_DB, LADYBIRD_SYNC_DB_VERSION); }
    catch (e) { return resolve(null); }
    req.onupgradeneeded = function(){
      var db = req.result;
      if (!db.objectStoreNames.contains("ops")){
        var ops = db.createObjectStore("ops", { keyPath:"opId" });
        ops.createIndex("by_status_created", ["status","createdAt"], { unique:false });
        ops.createIndex("by_user_tenant", ["userId","tenantId"], { unique:false });
      }
      if (!db.objectStoreNames.contains("snapshots")){
        db.createObjectStore("snapshots", { keyPath:"scopeKey" });
      }
      if (!db.objectStoreNames.contains("drafts")){
        var drafts = db.createObjectStore("drafts", { keyPath:"draftId" });
        drafts.createIndex("by_user_tenant", ["userId","tenantId"], { unique:false });
      }
      if (!db.objectStoreNames.contains("meta")){
        db.createObjectStore("meta", { keyPath:"key" });
      }
    };
    req.onsuccess = function(){ resolve(req.result); };
    req.onerror = req.onblocked = function(){ resolve(null); };
  });
  return _ladybirdSyncDbPromise;
}

function ladybirdSyncTransaction(storeNames, mode, work){
  return ladybirdOpenSyncDb().then(function(db){
    if (!db) return Promise.reject(new Error("Persistent offline storage is unavailable on this device."));
    return new Promise(function(resolve,reject){
      var tx, result;
      try {
        tx = db.transaction(storeNames, mode);
        result = work(tx);
      } catch (e) { reject(e); return; }
      tx.oncomplete = function(){ resolve(result); };
      tx.onerror = tx.onabort = function(){ reject(tx.error || new Error("Offline storage transaction failed.")); };
    });
  });
}

function ladybirdQueueOperation(operation){
  var identity = ladybirdSyncIdentity();
  if (!identity) return Promise.reject(new Error("Sign in before saving offline work."));
  if (!operation || !operation.type || !operation.recordId){
    return Promise.reject(new Error("Offline operation is missing its type or record identifier."));
  }
  var op = {
    opId:operation.opId || (typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : "op-" + Date.now() + "-" + Math.random().toString(36).slice(2)),
    userId:identity.userId,
    tenantId:identity.tenantId,
    type:String(operation.type),
    recordId:String(operation.recordId),
    payload:operation.payload,
    snapshot:operation.snapshot || null,
    baseRevision:Number.isFinite(Number(operation.baseRevision)) ? Number(operation.baseRevision) : null,
    createdAt:Date.now(),
    status:"queued",
    attempts:0,
    lastError:null
  };
  return ladybirdSyncTransaction(["ops"], "readwrite", function(tx){
    tx.objectStore("ops").add(op);
    return op;
  }).then(function(saved){
    if (typeof ladybirdRefreshSyncStatus === "function") ladybirdRefreshSyncStatus();
    return saved;
  });
}

function ladybirdListQueuedOperations(){
  var identity = ladybirdSyncIdentity();
  if (!identity) return Promise.resolve([]);
  return ladybirdSyncTransaction(["ops"], "readonly", function(tx){
    return new Promise(function(resolve,reject){
      var req = tx.objectStore("ops").index("by_user_tenant").getAll([identity.userId,identity.tenantId]);
      req.onsuccess = function(){
        resolve((req.result || []).filter(function(op){ return op.status === "queued" || op.status === "retry" || op.status === "sending"; })
          .sort(function(a,b){ return a.createdAt-b.createdAt; }));
      };
      req.onerror = function(){ reject(req.error || new Error("Could not read offline queue.")); };
    });
  });
}

function ladybirdUpdateQueuedOperation(opId, changes){
  var identity = ladybirdSyncIdentity();
  if (!identity) return Promise.resolve(false);
  return ladybirdSyncTransaction(["ops"], "readwrite", function(tx){
    var store = tx.objectStore("ops");
    return new Promise(function(resolve,reject){
      var req = store.get(opId);
      req.onsuccess = function(){
        var current = req.result;
        // A late callback from a previous login must never mutate another
        // user's or school's durable queue entry.
        if (!current || current.userId !== identity.userId || current.tenantId !== identity.tenantId){
          resolve(false);
          return;
        }
        // Only lifecycle metadata may change. The operation itself is
        // immutable: its ID, scope, patch, snapshot, target and base revision
        // must remain byte-for-byte equivalent across every retry.
        var allowed = changes || {};
        var next = Object.assign({}, current);
        if (Object.prototype.hasOwnProperty.call(allowed, "status")){
          if (["queued","retry","sending","failed","synced"].indexOf(allowed.status) < 0){
            resolve(false);
            return;
          }
          next.status = allowed.status;
        }
        if (Object.prototype.hasOwnProperty.call(allowed, "attempts")){
          var attempts = Number(allowed.attempts);
          if (!Number.isInteger(attempts) || attempts < 0){ resolve(false); return; }
          next.attempts = attempts;
        }
        if (Object.prototype.hasOwnProperty.call(allowed, "lastError")){
          next.lastError = allowed.lastError == null ? null : String(allowed.lastError);
        }
        if (Object.prototype.hasOwnProperty.call(allowed, "syncedAt")){
          var syncedAt = Number(allowed.syncedAt);
          if (!Number.isFinite(syncedAt) || syncedAt < 0){ resolve(false); return; }
          next.syncedAt = syncedAt;
        }
        // Once the server confirms an operation, retain only its small audit
        // metadata locally; large patches/snapshots are no longer needed.
        if (next.status === "synced"){
          delete next.payload;
          delete next.snapshot;
        }
        store.put(next);
        resolve(true);
      };
      req.onerror = function(){ reject(req.error || new Error("Could not update offline queue operation.")); };
    });
  }).then(function(updated){
    if (updated && typeof ladybirdRefreshSyncStatus === "function") ladybirdRefreshSyncStatus();
    return updated;
  });
}

function ladybirdSaveOfflineSnapshot(revision, snapshot){
  var identity = ladybirdSyncIdentity();
  if (!identity) return Promise.resolve(false);
  var scopeKey = identity.tenantId + ":" + identity.userId;
  var authGeneration = typeof _authGeneration === "number" ? _authGeneration : null;
  return ladybirdSyncTransaction(["snapshots","meta"], "readwrite", function(tx){
    // A snapshot save can outlive the request that started it. Re-check both
    // the authenticated scope and auth generation immediately before writing,
    // so a delayed callback cannot recreate private data after logout/account switch.
    var current = ladybirdSyncIdentity();
    if (!current || current.userId !== identity.userId || current.tenantId !== identity.tenantId ||
        (authGeneration !== null && authGeneration !== _authGeneration)) return false;
    var savedAt = Date.now(), safeRevision = Number(revision);
    if (!Number.isFinite(safeRevision) || safeRevision < 0) safeRevision = 0;
    tx.objectStore("snapshots").put({
      scopeKey:scopeKey, userId:identity.userId, tenantId:identity.tenantId,
      revision:safeRevision, savedAt:savedAt, state:snapshot
    });
    tx.objectStore("meta").put({ key:"last-snapshot:" + scopeKey, at:savedAt, revision:safeRevision });
    return true;
  });
}

function ladybirdLoadOfflineSnapshot(){
  var identity = ladybirdSyncIdentity();
  if (!identity) return Promise.resolve(null);
  var scopeKey = identity.tenantId + ":" + identity.userId;
  return ladybirdSyncTransaction(["snapshots"], "readonly", function(tx){
    return new Promise(function(resolve,reject){
      var req = tx.objectStore("snapshots").get(scopeKey);
      req.onsuccess = function(){
        var item = req.result;
        var current = ladybirdSyncIdentity();
        // Never surface expired, malformed, or cross-scope snapshots.
        var age = item && Number.isFinite(Number(item.savedAt)) ? Date.now() - Number(item.savedAt) : Infinity;
        if (!item || !current || item.userId !== identity.userId || item.tenantId !== identity.tenantId ||
            current.userId !== identity.userId || current.tenantId !== identity.tenantId ||
            age < 0 || age > 7*24*60*60*1000 ||
            !item.state || typeof item.state !== "object" || Array.isArray(item.state)) {
          resolve(null); return;
        }
        resolve(item);
      };
      req.onerror = function(){ reject(req.error || new Error("Could not load offline snapshot.")); };
    });
  });
}

/* Explicit sign-out removes the private read snapshot but deliberately leaves
   queued operations intact. Session expiry does not call this: the same user
   may authenticate again and recover their pending work. */
function ladybirdClearOfflineSnapshot(){
  var identity = ladybirdSyncIdentity();
  if (!identity) return Promise.resolve(false);
  var scopeKey = identity.tenantId + ":" + identity.userId;
  return ladybirdSyncTransaction(["snapshots","meta"], "readwrite", function(tx){
    tx.objectStore("snapshots").delete(scopeKey);
    tx.objectStore("meta").delete("last-snapshot:" + scopeKey);
    return true;
  });
}


/* Return the oldest recoverable operation for this signed-in user/school.
   A queued operation is immutable: retries must send its original patch,
   revision and operation ID, never a newly calculated replacement. */
function ladybirdNextQueuedOperation(){
  return ladybirdListQueuedOperations().then(function(items){ return items.length ? items[0] : null; });
}


/* Read queue metadata for the currently authenticated user/school. Failed
   entries are included here for visibility but are never auto-replayed. */
function ladybirdGetSyncStatus(){
  var identity = ladybirdSyncIdentity();
  if (!identity) return Promise.resolve({ pending:0, failed:0, sending:0, items:[] });
  return ladybirdSyncTransaction(["ops"], "readonly", function(tx){
    return new Promise(function(resolve,reject){
      var req = tx.objectStore("ops").index("by_user_tenant").getAll([identity.userId,identity.tenantId]);
      req.onsuccess = function(){
        var items = req.result || [];
        var active = items.filter(function(op){ return op.status==="queued" || op.status==="retry" || op.status==="sending"; });
        resolve({
          pending:active.length,
          failed:items.filter(function(op){ return op.status==="failed"; }).length,
          sending:items.filter(function(op){ return op.status==="sending"; }).length,
          items:items.filter(function(op){ return op.status!=="synced"; }).sort(function(a,b){ return a.createdAt-b.createdAt; })
        });
      };
      req.onerror = function(){ reject(req.error || new Error("Could not read offline sync status.")); };
    });
  });
}

/* Manual recovery is explicit: failed operations remain untouched until the
   signed-in user chooses retry. The immutable payload and operation ID stay
   intact, preserving server-side idempotency. */
function ladybirdRetryFailedOperations(){
  return ladybirdSyncTransaction(["ops"], "readwrite", function(tx){
    var identity = ladybirdSyncIdentity();
    if (!identity) throw new Error("Sign in before retrying saved work.");
    var store = tx.objectStore("ops");
    var req = store.index("by_user_tenant").getAll([identity.userId,identity.tenantId]);
    req.onsuccess = function(){
      var oldest = (req.result || []).filter(function(op){ return op.status==="failed"; }).sort(function(a,b){ return a.createdAt-b.createdAt; })[0];
      if (oldest){ oldest.status="retry"; oldest.lastError=null; store.put(oldest); }
    };
    return true;
  }).then(function(){
    _pendingSave = true;
    return persistNow();
  });
}

function ladybirdRefreshSyncStatus(){
  var chip = document.getElementById("sync-status-chip");
  var identity = ladybirdSyncIdentity();
  if (!chip || !identity || typeof ladybirdGetSyncStatus !== "function") return;
  // Async reads belong to the identity that started them. A response from a
  // previous login must not overwrite the new account's sync indicator.
  function identityIsCurrent(){
    var currentIdentity = ladybirdSyncIdentity();
    return !!currentIdentity && currentIdentity.userId === identity.userId &&
      currentIdentity.tenantId === identity.tenantId;
  }
  chip.style.display = "";
  chip.textContent = "Checking sync…";
  ladybirdGetSyncStatus().then(function(status){
    var current = document.getElementById("sync-status-chip");
    if (!current || !identityIsCurrent()) return;
    var label = status.pending ? (status.pending + " pending") : "Synced";
    if (status.failed) label += " · " + status.failed + " failed";
    current.textContent = label;
    current.classList.toggle("has-sync-issues", !!(status.pending || status.failed));
    current.title = status.failed ? "Tap to review and retry failed offline saves." : (status.pending ? "Tap to retry pending synchronization." : "All saved changes are synchronized.");
    current.setAttribute("aria-label", current.title);
  }).catch(function(){
    var current = document.getElementById("sync-status-chip");
    if (current && identityIsCurrent()) current.textContent = "Sync status unavailable";
  });
}
/* ==========================================================================
   02b - DELTA SAVES (the fix for "someone else's update erased mine")

   THE PROBLEM this replaces: every save used to send the WHOLE school record,
   and the server could not tell what this person had actually changed - so any
   record where this screen was slightly out of date (very common: live-sync
   pauses while someone types, a tab sits in the background, a phone sleeps)
   was treated as "their change" and overwrote whatever another person had
   saved a moment earlier.

   NOW: the browser remembers the last version of the school record it received
   from the server (_serverBase, photos as "@media" markers). On every save it
   sends ONLY the difference between that and what is on this screen - field by
   field - and the server applies exactly those changes on top of the freshest
   data (see netlify/functions/_patch.js). A save can no longer overwrite what
   somebody else changed, because it never mentions it.

   Patch format (compact JSON), one "node" per changed value:
     {"=": value}                       replace this value
     {"o": {key: node}, "x": [keys]}    object: change some keys / remove keys
     {"a": {"u": [...], "d": [ids]}}    list of records with an id:
                                          u = {id, r: newRecord} or {id, n: node}
                                          d = ids that were deleted
     {"+": [entries]}                   append-only lists (audit log, notifications)
   ========================================================================== */

var DELTA_LOCAL_KEYS = { currentUser:1, view:1, viewParams:1, _rev:1, _lastWriter:1 };   // never shared
var DELTA_APPEND_KEYS = { auditLog:1, notifications:1 };

function deltaIsObj(v){ return v !== null && typeof v === "object" && !Array.isArray(v); }

function deltaEq(a, b){
  if (a === b) return true;
  if (a === null || b === null || typeof a !== "object" || typeof b !== "object") return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  var i, k;
  if (Array.isArray(a)){
    if (a.length !== b.length) return false;
    for (i = 0; i < a.length; i++){ if (!deltaEq(a[i], b[i])) return false; }
    return true;
  }
  var ka = Object.keys(a), kb = Object.keys(b);
  if (ka.length !== kb.length) return false;
  for (i = 0; i < ka.length; i++){
    k = ka[i];
    if (!Object.prototype.hasOwnProperty.call(b, k) || !deltaEq(a[k], b[k])) return false;
  }
  return true;
}

/* an array of records that each have a string id, all ids different */
function deltaIsRecordList(a){
  if (!Array.isArray(a)) return false;
  var seen = {};
  for (var i = 0; i < a.length; i++){
    var r = a[i];
    if (!deltaIsObj(r) || typeof r.id !== "string" || seen[r.id]) return false;
    seen[r.id] = 1;
  }
  return true;
}

/* A value that did not exist in the baseline. Objects are described field by field,
   so if someone else created the same record meanwhile (e.g. two people writing the
   FIRST comment for one student), their fields are merged instead of replaced. */
function deltaNew(v){
  if (deltaIsObj(v) && Object.keys(v).length){
    var o = {};
    Object.keys(v).forEach(function(k){ o[k] = deltaNew(v[k]); });
    return { o: o };
  }
  return { "=": v };
}

function deltaNode(b, c){
  if (deltaEq(b, c)) return undefined;
  var k, n;
  if (deltaIsObj(b) && deltaIsObj(c)){
    var o = {}, x = [], hasO = false;
    Object.keys(c).forEach(function(key){
      if (!Object.prototype.hasOwnProperty.call(b, key)){ o[key] = deltaNew(c[key]); hasO = true; return; }
      var sub = deltaNode(b[key], c[key]);
      if (sub !== undefined){ o[key] = sub; hasO = true; }
    });
    Object.keys(b).forEach(function(key){ if (!Object.prototype.hasOwnProperty.call(c, key)) x.push(key); });
    var node = {};
    if (hasO) node.o = o;
    if (x.length) node.x = x;
    return (hasO || x.length) ? node : undefined;
  }
  if (Array.isArray(b) && Array.isArray(c) && (b.length || c.length) && deltaIsRecordList(b) && deltaIsRecordList(c)){
    var baseById = {}, inCur = {}, u = [], d = [];
    b.forEach(function(r){ baseById[r.id] = r; });
    c.forEach(function(r){
      inCur[r.id] = 1;
      var br = baseById[r.id];
      if (br === undefined){ u.push({ id: r.id, r: r }); return; }
      n = deltaNode(br, r);
      if (n !== undefined) u.push({ id: r.id, n: n });
    });
    b.forEach(function(r){ if (!inCur[r.id]) d.push(r.id); });
    if (!u.length && !d.length) return undefined;
    var a = {}; if (u.length) a.u = u; if (d.length) a.d = d;
    return { a: a };
  }
  return { "=": c };
}

/* Returns the patch describing what changed between base and cur, or null if nothing did.
   Both are plain JSON-able objects of the whole shared school record. */
function deltaBuild(base, cur){
  var o = {}, x = [], any = false;
  Object.keys(cur).forEach(function(key){
    if (DELTA_LOCAL_KEYS[key]) return;
    var hasBase = Object.prototype.hasOwnProperty.call(base, key);
    if (DELTA_APPEND_KEYS[key] && Array.isArray(cur[key]) && (!hasBase || Array.isArray(base[key]))){
      var known = {};
      (hasBase ? base[key] : []).forEach(function(e){ known[JSON.stringify(e)] = 1; });
      var fresh = cur[key].filter(function(e){ return !known[JSON.stringify(e)]; });
      if (fresh.length){ o[key] = { "+": fresh }; any = true; }
      return;
    }
    if (!hasBase){ o[key] = deltaNew(cur[key]); any = true; return; }
    var n = deltaNode(base[key], cur[key]);
    if (n !== undefined){ o[key] = n; any = true; }
  });
  Object.keys(base).forEach(function(key){
    if (DELTA_LOCAL_KEYS[key]) return;
    if (!Object.prototype.hasOwnProperty.call(cur, key)){ x.push(key); any = true; }
  });
  if (!any) return null;
  var patch = { v: 1 };
  if (Object.keys(o).length) patch.o = o;
  if (x.length) patch.x = x;
  return patch;
}
/* ==========================================================================
   03 - AUTH + PERMISSIONS
   MIGRATION NOTE: tryLogin()/logout() used to check/clear state entirely in
   the browser (comparing plaintext state.currentUser.password locally).
   They now call the server (netlify/functions/auth-login.js /
   auth-logout.js), which checks a bcrypt hash and issues an HTTP-only
   session cookie - see README section 8 / docs/migration.md for why that
   matters. Every permission-check function below (isWholeSchoolRole,
   canManageSettings, canEnterScores, isFormTeacherOf, assertPermission,
   etc.) is UNCHANGED: it's still simulated client-side RBAC for immediate
   UI behavior, mirrored - and actually enforced - server-side in
   netlify/functions/_auth.js and _state.js (see master prompt section 15).
   ========================================================================== */

var ROLE_LABELS = {
  SUPER_ADMIN: "Super Admin",
  ADMIN: "Admin",
  PRINCIPAL: "Principal",
  ACADEMIC_SUPERVISOR: "Academic Supervisor",
  TEACHER: "Teacher",
  PROPRIETOR: "Proprietor",
  ACCOUNTANT: "Accountant / Bursar"
};

var LOCAL_SESSION_KEY = "ladybird_local_session";

function isWholeSchoolRole(role){
  return role==="SUPER_ADMIN" || role==="ADMIN" || role==="PRINCIPAL" || role==="ACADEMIC_SUPERVISOR";
}

function currentUser(){ return state.currentUser; }

/* tryLogin() is now async (returns a Promise) because it has to ask the
   server. Callers (see bindLoginEvents() in source/06-login.js) already
   handle this as a Promise. */
function tryLogin(username, password, portalType){
  // Every login attempt owns the auth generation it started under. Logout or
  // a newer login invalidates it, including while state/media requests are in flight.
  var loginGeneration = _authGeneration;
  return apiLogin(username, password, portalType).then(function(res){
    if (loginGeneration !== _authGeneration){
      return { ok:false, error:"This login attempt was cancelled. Please sign in again." };
    }
    if (!res.ok){
      return { ok:false, error: res.error || "Login failed." };
    }
    var authedUser = res.user; // { id, name, role, username } - server-verified
    return refreshFullStateAfterLogin(authedUser, loginGeneration).then(function(){
      if (loginGeneration !== _authGeneration){
        return { ok:false, error:"This login attempt was cancelled. Please sign in again." };
      }
      persistLocalSession(authedUser);
      addAudit(state, "Login", authedUser.username);
      state.view = "dashboard";
      scheduleSave();
      return { ok:true };
    });
  }).catch(function(err){
    console.error("Login failed", err);
    return { ok:false, error:"Could not reach the school server. Check your internet connection." };
  });
}

function logout(){
  // Revoke the server session and invalidate callbacks from the old session.
  // Local private data is cleared immediately; durable queued operations remain.
  _authGeneration++;
  stopLiveSync();
  apiLogout().catch(function(){ /* privacy cleanup must still happen */ });
  if (typeof ladybirdClearOfflineSnapshot === "function"){
    ladybirdClearOfflineSnapshot().catch(function(err){ console.warn("Could not clear the signed-out offline snapshot.", err); });
  }
  clearPrivateStateAfterAuthLoss();
  renderApp();
}

/* form-teacher class-arms this user is actively assigned to */
function myFormClassArmIds(userId){
  return state.formTeacherAssignments
    .filter(function(a){ return a.teacherId===userId && a.active; })
    .map(function(a){ return a.classArmId; });
}

/* subject-teacher assignments this user currently has: [{subjectId, classArmId}] */
function mySubjectAssignments(userId){
  return state.teacherAssignments.filter(function(a){ return a.teacherId===userId && a.active; });
}

/* Whether a person can browse a class's full roster/profile/report cards.
   Deliberately narrower than "can enter scores there" - a Subject Teacher
   who only teaches one subject in a class does not get the whole class's
   student roster, comments, fees, or report cards just because they teach
   one subject there. That access is Form Teacher/Admin territory; a Subject
   Teacher's access is Score Entry for their own subject only. */
function canAccessClassArm(user, classArmId){
  if (!user) return false;
  if (isWholeSchoolRole(user.role)) return true;
  return myFormClassArmIds(user.id).indexOf(classArmId) > -1;
}

function canEnterScores(user, subjectId, classArmId, sessionId, termId){
  if (!user) return false;
  if (isWholeSchoolRole(user.role)) return true;
  var mine = mySubjectAssignments(user.id);
  for (var i=0;i<mine.length;i++){
    if (mine[i].subjectId===subjectId && mine[i].classArmId===classArmId &&
        (sessionId==null || mine[i].sessionId===sessionId) && (termId==null || mine[i].termId===termId)) return true;
  }
  return false;
}

function isFormTeacherOf(user, classArmId){
  if (!user) return false;
  if (isWholeSchoolRole(user.role)) return true;
  return myFormClassArmIds(user.id).indexOf(classArmId) > -1;
}

function canManageSettings(user){
  return user && (user.role==="SUPER_ADMIN" || user.role==="ADMIN");
}

function canPublish(user){
  return user && (user.role==="SUPER_ADMIN" || user.role==="ADMIN" || user.role==="PRINCIPAL");
}

/* Guard used by every data-mutating function below in other files.
   Throws a soft (caught) error and shows a toast rather than crashing. */
function assertPermission(cond, message){
  if (!cond){
    toast(message || "You don't have permission to do that.", "error");
    addAudit(state, "Permission denied", message || "");
    throw new Error("PERMISSION_DENIED");
  }
}
/* ==========================================================================
   04 - ASSESSMENT / GRADING / RESULT CALCULATION ENGINE
   Handles: configurable assessment components & weights, configurable
   grading bands, blank vs absent vs excused vs zero, weighted totals,
   class averages and configurable ranking (competition/dense/ordinal).
   ========================================================================== */

var SCORE_STATES = { NONE:null, ABSENT:"ABSENT", EXCUSED:"EXCUSED" };

function getAssessmentScheme(subject, classArm){
  if (subject && subject.assessmentSchemeId){
    var forced = byId(state.assessmentSchemes, subject.assessmentSchemeId);
    if (forced) return forced;
  }
  var candidates = state.assessmentSchemes.filter(function(sc){
    return sc.sectionIds && sc.sectionIds.indexOf(classArm.sectionId) > -1;
  });
  return candidates[0] || state.assessmentSchemes[0];
}

function getGradingScheme(subject, classArm){
  if (subject && subject.gradingSchemeId){
    var forced = byId(state.gradingSchemes, subject.gradingSchemeId);
    if (forced) return forced;
  }
  var candidates = state.gradingSchemes.filter(function(sc){
    return sc.sectionIds && sc.sectionIds.indexOf(classArm.sectionId) > -1;
  });
  return candidates[0] || state.gradingSchemes[0];
}

function gradeFor(total, gradingScheme){
  // Bands are whole-number ranges (e.g. 70-74, 75-100) but totals can be
  // fractional (e.g. 74.5). The old exact-range test left those totals in
  // the "gap" between two bands and gave them no grade at all. Taking the
  // highest band whose minimum the total reaches closes every gap and gives
  // exactly the same answer for whole-number totals.
  if (!gradingScheme || !gradingScheme.bands || typeof total !== "number" || isNaN(total)) return { grade:"-", remark:"", point:null };
  var sorted = gradingScheme.bands.slice().sort(function(a,b){ return b.min - a.min; });
  for (var i=0;i<sorted.length;i++){
    if (total >= sorted[i].min) return sorted[i];
  }
  return { grade:"-", remark:"", point:null };
}

function scoreKey(studentId, subjectId, classArmId, sessionId, termId){
  return [studentId, subjectId, classArmId, sessionId, termId].join("::");
}

function getScoreRecord(studentId, subjectId, classArmId, sessionId, termId){
  return state.scores.filter(function(s){
    return s.studentId===studentId && s.subjectId===subjectId && s.classArmId===classArmId &&
           s.sessionId===sessionId && s.termId===termId;
  })[0] || null;
}

function ensureScoreRecord(studentId, subjectId, classArmId, sessionId, termId){
  var rec = getScoreRecord(studentId, subjectId, classArmId, sessionId, termId);
  if (rec) return rec;
  rec = { id: uid("score"), studentId:studentId, subjectId:subjectId, classArmId:classArmId,
          sessionId:sessionId, termId:termId, components:{}, status:"DRAFT", updatedAt:Date.now() };
  state.scores.push(rec);
  return rec;
}

/* Computes the weighted total for one student's subject score record.
   Returns isComplete=false if any active component is blank (null/undefined) -
   blank never silently becomes 0. ABSENT/EXCUSED count as "complete" (handled)
   but contribute 0 to the total and are flagged separately. */
function computeSubjectTotal(rec, scheme){
  var total = 0, missing = [], hasAbsent = false, hasExcused = false, anyEntered = false;
  if (rec && rec.attendanceState==="ABSENT"){ return { total:0, isComplete:true, missingComponents:[], hasAbsent:true, hasExcused:false, anyEntered:false }; }
  if (rec && rec.attendanceState==="EXCUSED"){ return { total:0, isComplete:true, missingComponents:[], hasAbsent:false, hasExcused:true, anyEntered:false }; }
  scheme.components.filter(function(c){return c.active;}).forEach(function(c){
    var v = rec ? rec.components[c.id] : undefined;
    if (v === SCORE_STATES.ABSENT){ hasAbsent = true; return; }
    if (v === SCORE_STATES.EXCUSED){ hasExcused = true; return; }
    if (v === undefined || v === null || v === ""){ missing.push(c.name); return; }
    var num = Number(v);
    if (isNaN(num)) { missing.push(c.name); return; }
    anyEntered = true;
    var weighted = (num / c.maxScore) * c.weight;
    total += weighted;
  });
  total = Math.round(total * 100) / 100;
  return {
    total: total,
    isComplete: missing.length === 0,
    missingComponents: missing,
    hasAbsent: hasAbsent,
    hasExcused: hasExcused,
    anyEntered: anyEntered
  };
}

/* All students currently enrolled in a class-arm (active status only by default) */
function studentsInClassArm(classArmId, includeInactive){
  return state.students.filter(function(s){
    return s.classArmId === classArmId && (includeInactive || s.status==="Active" || s.status==="Repeated");
  });
}

/* ADMIN SWITCH-OFF: a subject can be switched off for one class (for one term,
   or every term of a session) when that class simply does not take it - e.g.
   Hausa for two of the Primary classes. subject.notTaken is a list of
   {classArmId, termId}. Nothing is deleted: scores already entered stay
   stored and return if the switch is removed. termId defaults to the
   currently selected term. */
function subjectOffForClass(subject, classArmId, termId){
  if (!subject || !subject.notTaken || !subject.notTaken.length) return false;
  var t = termId || state.currentTermId;
  return subject.notTaken.some(function(x){ return x.classArmId === classArmId && x.termId === t; });
}

/* subjects applicable to a class-arm in general (used for class-level lists
   like "which subjects does this class have" - not tied to one student) */
function subjectsForClassArm(classArm, termId){
  return state.subjects.filter(function(su){
    if (!su.active) return false;
    if (subjectOffForClass(su, classArm.id, termId)) return false;
    var sectionOk = su.sectionIds.indexOf(classArm.sectionId) > -1;
    if (!sectionOk) return false;
    if (su.departmentIds && su.departmentIds.length){
      return classArm.departmentId && su.departmentIds.indexOf(classArm.departmentId) > -1;
    }
    return true;
  }).sort(function(a,b){ return (a.order||0)-(b.order||0); });
}

/* Whether a specific student takes a specific subject. Subjects with no
   department restriction apply to everyone. Department-restricted subjects
   use the student's own explicit subject selections if the Form Teacher has
   set any (student.subjectIds); otherwise they fall back to a simple
   department match, so students who've only had a Department set (not yet
   fine-tuned subject-by-subject) still work sensibly. */
function studentTakesSubject(student, subject){
  // Religion group: Islamic Studies and CRK. A subject can be limited to one
  // group; a student belongs to the CRK group only if marked CRK, otherwise
  // they are in the Islamic Studies group (the school default).
  if (subject.religiousTrack){
    var track = student.religiousTrack || "ISLAMIC";
    if (track !== subject.religiousTrack) return false;
  }
  if (!subject.departmentIds || !subject.departmentIds.length) return true;
  if (student.subjectIds !== undefined && student.subjectIds !== null){
    return student.subjectIds.indexOf(subject.id) > -1;
  }
  return !!(student.departmentId && subject.departmentIds.indexOf(student.departmentId) > -1);
}

/* Subjects a SPECIFIC student takes. This is the one that matters for a
   student's own average/report card/score entry - it uses the STUDENT's own
   subject selections (falling back to department), not the class's. This is
   what makes mixed classes (e.g. one SS1 class with Science/Arts/Commercial
   students together) work correctly: a subject with no department
   restriction applies to everyone (general/compulsory subjects); a subject
   restricted to one or more departments only applies to students who
   personally take it, regardless of what department (if any) the class
   itself is tagged with. */
function subjectsForStudent(student, classArm, termId){
  return state.subjects.filter(function(su){
    if (!su.active) return false;
    if (subjectOffForClass(su, classArm.id, termId)) return false;
    if (su.sectionIds.indexOf(classArm.sectionId) === -1) return false;
    return studentTakesSubject(student, su);
  }).sort(function(a,b){ return (a.order||0)-(b.order||0); });
}

/* Which students in a class-arm actually take a given subject. */
function studentsForSubject(subject, classArmId, termId){
  if (subjectOffForClass(subject, classArmId, termId)) return [];
  var all = studentsInClassArm(classArmId);
  if ((!subject.departmentIds || !subject.departmentIds.length) && !subject.religiousTrack) return all;
  return all.filter(function(stu){ return studentTakesSubject(stu, subject); });
}

/* Builds a full results table for one class-arm/subject/session/term:
   rows = [{student, rec, scheme, total, grade, ...}], with class average
   and position computed with the configured tie method. */
function computeSubjectClassResults(classArmId, subjectId, sessionId, termId){
  var classArm = byId(state.classArms, classArmId);
  var subject = byId(state.subjects, subjectId);
  var scheme = getAssessmentScheme(subject, classArm);
  var grading = getGradingScheme(subject, classArm);
  var students = studentsForSubject(subject, classArmId, termId);

  var rows = students.map(function(stu){
    var rec = getScoreRecord(stu.id, subjectId, classArmId, sessionId, termId);
    var calc = computeSubjectTotal(rec, scheme);
    var band = calc.isComplete && !calc.hasAbsent && !calc.hasExcused ? gradeFor(calc.total, grading) : { grade:"-", remark:"", point:null };
    return { student: stu, rec: rec, calc: calc, grade: band.grade, remark: band.remark };
  });

  var completeRows = rows.filter(function(r){ return r.calc.isComplete && !r.calc.hasAbsent && !r.calc.hasExcused; });
  var classAverage = completeRows.length
    ? Math.round((completeRows.reduce(function(a,r){return a+r.calc.total;},0) / completeRows.length) * 100) / 100
    : null;

  assignPositions(rows, function(r){ return r.calc.isComplete && !r.calc.hasAbsent && !r.calc.hasExcused ? r.calc.total : null; });

  return { classArm: classArm, subject: subject, scheme: scheme, grading: grading, rows: rows, classAverage: classAverage };
}

/* Generic position assignment supporting competition/dense/ordinal tie methods.
   valueFn(row) should return a number to rank by, or null to exclude from ranking. */
function assignPositions(rows, valueFn){
  var method = (state.rankingConfig && state.rankingConfig.tieMethod) || "competition";
  var ranked = rows.map(function(r, idx){ return { r:r, v: valueFn(r), idx: idx }; })
                   .filter(function(x){ return x.v !== null && x.v !== undefined; })
                   .sort(function(a,b){ return b.v - a.v; });

  var lastValue = null, lastPosition = 0;
  ranked.forEach(function(entry, i){
    var position;
    if (method === "ordinal"){
      position = i + 1;
    } else if (method === "dense"){
      if (entry.v !== lastValue){ lastPosition += 1; }
      position = lastPosition;
    } else { // competition (1,2,2,4)
      if (entry.v !== lastValue){ lastPosition = i + 1; }
      position = lastPosition;
    }
    lastValue = entry.v;
    entry.r.position = position;
  });
  rows.forEach(function(r){ if (r.position === undefined) r.position = null; });
}

/* Full student overall summary across all applicable subjects for a term,
   used on report cards and the Form Teacher review screen. */
function computeStudentOverall(studentId, classArmId, sessionId, termId){
  var classArm = byId(state.classArms, classArmId);
  var student = byId(state.students, studentId);
  var applicable = subjectsForStudent(student, classArm, termId);
  var subjectRows = applicable.map(function(subject){
    var scheme = getAssessmentScheme(subject, classArm);
    var grading = getGradingScheme(subject, classArm);
    var rec = getScoreRecord(studentId, subject.id, classArmId, sessionId, termId);
    var calc = computeSubjectTotal(rec, scheme);
    var band = calc.isComplete && !calc.hasAbsent && !calc.hasExcused ? gradeFor(calc.total, grading) : { grade:"-", remark:"", point:null };
    return { subject: subject, calc: calc, grade: band.grade, remark: band.remark };
  });

  var forAverage = subjectRows.filter(function(r){ return r.subject.includeInAverage; });
  var complete = forAverage.filter(function(r){ return r.calc.isComplete && !r.calc.hasAbsent && !r.calc.hasExcused; });
  var grandTotal = complete.reduce(function(a,r){ return a + r.calc.total; }, 0);
  var average = complete.length ? Math.round((grandTotal / complete.length) * 100) / 100 : null;
  var allComplete = forAverage.length > 0 && complete.length === forAverage.length;

  return { subjectRows: subjectRows, grandTotal: Math.round(grandTotal*100)/100, average: average, allComplete: allComplete,
           totalSubjects: forAverage.length, completedSubjects: complete.length };
}

/* True when EVERY student who takes this subject in this class has all score
   parts entered (or is marked Absent/Excused). Used so dashboards count a
   subject as done only when it really is, not merely because a teacher
   pressed Submit. */
function isSubjectResultComplete(classArmId, subjectId, sessionId, termId){
  var classArm = byId(state.classArms, classArmId);
  var subject = byId(state.subjects, subjectId);
  if (!classArm || !subject) return false;
  var scheme = getAssessmentScheme(subject, classArm);
  var eligible = studentsForSubject(subject, classArmId, termId);
  if (!eligible.length) return false;
  return eligible.every(function(stu){
    var rec = getScoreRecord(stu.id, subjectId, classArmId, sessionId, termId);
    return computeSubjectTotal(rec, scheme).isComplete;
  });
}

/* HOW MUCH OF THE MARKS ARE RECORDED for one subject in one class.
   A score column (CA1, CA2, Exam...) counts as recorded only when EVERY
   student who takes the subject has a value in it (or is marked
   Absent/Excused). The recorded percentage is the weight of those columns
   out of the whole scheme, so with CA1 = 20 of 100, a teacher who has
   finished CA1 only has recorded 20%, with 80% remaining. */
function computeSubjectProgress(classArmId, subjectId, sessionId, termId){
  var classArm = byId(state.classArms, classArmId);
  var subject = byId(state.subjects, subjectId);
  var empty = { components:[], students:0, totalWeight:0, recordedWeight:0, percentRecorded:0, percentRemaining:100 };
  if (!classArm || !subject) return empty;
  var scheme = getAssessmentScheme(subject, classArm);
  var students = studentsForSubject(subject, classArmId, termId);
  var comps = scheme.components.filter(function(c){return c.active;}).sort(function(a,b){return a.order-b.order;});
  var totalWeight = comps.reduce(function(a,c){return a + c.weight;}, 0);
  var parts = comps.map(function(c){
    var done = students.filter(function(stu){
      var rec = getScoreRecord(stu.id, subjectId, classArmId, sessionId, termId);
      if (!rec) return false;
      if (rec.attendanceState === "ABSENT" || rec.attendanceState === "EXCUSED") return true;
      var v = rec.components[c.id];
      if (v === SCORE_STATES.ABSENT || v === SCORE_STATES.EXCUSED) return true;
      if (v === undefined || v === null || v === "") return false;
      return !isNaN(Number(v));
    }).length;
    return { id:c.id, name:c.name, weight:c.weight, done:done, total:students.length,
             complete: students.length > 0 && done === students.length };
  });
  var recordedWeight = parts.filter(function(p){return p.complete;}).reduce(function(a,p){return a + p.weight;}, 0);
  var pct = totalWeight > 0 ? Math.round((recordedWeight / totalWeight) * 100) : 0;
  return { components: parts, students: students.length, totalWeight: totalWeight, recordedWeight: recordedWeight,
           percentRecorded: pct, percentRemaining: 100 - pct };
}

/* What the Form Teacher should see for a subject: once the subject is fully
   submitted the live figure (100%); before that, the progress the subject
   teacher last SUBMITTED (not whatever they have typed since). */
function submittedProgressFor(status, progress, snapshot){
  var full = ["SUBMITTED","APPROVED","ADMIN_REVIEW","PUBLISHED","LOCKED"].indexOf(status) > -1;
  if (full) return { percent: progress.percentRecorded, remaining: progress.percentRemaining, names: progress.components.filter(function(p){return p.complete;}).map(function(p){return p.name;}), submitted: true };
  if (snapshot) return { percent: snapshot.percent, remaining: 100 - snapshot.percent, names: snapshot.names || [], submitted: true, at: snapshot.at };
  return { percent: 0, remaining: 100, names: [], submitted: false };
}

/* Whole-class overview used by Form Teacher review + Admin approval screens */
function computeClassOverview(classArmId, sessionId, termId){
  var classArm = byId(state.classArms, classArmId);
  var students = studentsInClassArm(classArmId);
  // A religion group (CRK / Islamic Studies) is listed only where some student takes it.
  var subjects = subjectsForClassArm(classArm, termId).filter(function(su){
    return !su.religiousTrack || students.some(function(stu){ return studentTakesSubject(stu, su); });
  });

  var subjectStatuses = subjects.map(function(su){
    var key = [classArmId, su.id, sessionId, termId].join("::");
    var teacherAssign = state.teacherAssignments.filter(function(a){
      return a.subjectId===su.id && a.classArmId===classArmId && a.active && a.sessionId===sessionId && a.termId===termId;
    })[0];
    var status = state.classSubjectStatus[key] || (teacherAssign ? "PENDING" : "UNASSIGNED");
    var eligible = studentsForSubject(su, classArmId, termId);
    var entered = eligible.filter(function(stu){
      var rec = getScoreRecord(stu.id, su.id, classArmId, sessionId, termId);
      return rec && (Object.keys(rec.components).length > 0);
    }).length;
    var progress = computeSubjectProgress(classArmId, su.id, sessionId, termId);
    var snapshot = (state.subjectProgress || {})[key] || null;
    return { subject: su, status: status, teacherId: teacherAssign ? teacherAssign.teacherId : null,
              entered: entered, totalStudents: eligible.length,
              complete: isSubjectResultComplete(classArmId, su.id, sessionId, termId),
              progress: progress, submitted: submittedProgressFor(status, progress, snapshot) };
  });

  var overallRows = students.map(function(stu){
    var overall = computeStudentOverall(stu.id, classArmId, sessionId, termId);
    return { student: stu, overall: overall };
  });
  assignPositions(overallRows, function(r){ return r.overall.allComplete ? r.overall.average : null; });

  var classAverage = null;
  var completeOverall = overallRows.filter(function(r){ return r.overall.allComplete; });
  if (completeOverall.length){
    classAverage = Math.round((completeOverall.reduce(function(a,r){return a+r.overall.average;},0)/completeOverall.length)*100)/100;
  }

  return { classArm: classArm, subjects: subjects, subjectStatuses: subjectStatuses, students: overallRows, classAverage: classAverage };
}

/* One subject's class-average + this specific student's position within it
   (used on the report card's per-subject Class Average / Position columns) */
function getSubjectStatForStudent(classArmId, subjectId, sessionId, termId, studentId){
  var res = computeSubjectClassResults(classArmId, subjectId, sessionId, termId);
  var row = res.rows.filter(function(r){ return r.student.id === studentId; })[0];
  return { classAverage: res.classAverage, position: row ? row.position : null, totalStudents: res.rows.length };
}

function calcAge(dobStr){
  if (!dobStr) return "";
  var dob = new Date(dobStr);
  if (isNaN(dob.getTime())) return "";
  var diffMs = Date.now() - dob.getTime();
  var age = Math.floor(diffMs / (365.25 * 24 * 3600 * 1000));
  return age >= 0 && age < 100 ? age : "";
}
/* ==========================================================================
   05 - APP SHELL: layout, navigation, router, global event delegation
   ========================================================================== */

var NAV_ITEMS = [
  { id:"dashboard", label:"Dashboard", icon:"grid", roles:"ALL" },
  { id:"students", label:"Students", icon:"users", roles:"ALL" },
  { id:"teachers", label:"Teachers", icon:"id", roles:["SUPER_ADMIN","ADMIN","PRINCIPAL","ACADEMIC_SUPERVISOR"] },
  { id:"score-entry", label:"Score Entry", icon:"pencil", roles:"ALL" },
  { id:"form-review", label:"Class Review", icon:"check", roles:"ALL" },
  { id:"approvals", label:"Approvals", icon:"stamp", roles:["SUPER_ADMIN","ADMIN","PRINCIPAL","ACADEMIC_SUPERVISOR"] },
  { id:"reports", label:"Report Cards", icon:"doc", roles:"ALL" },
  { id:"attendance", label:"Attendance", icon:"calendar", roles:["SUPER_ADMIN","ADMIN","PRINCIPAL","ACADEMIC_SUPERVISOR","TEACHER"], needsForm:true },
  { id:"timetable", label:"Timetable", icon:"calendar", roles:["SUPER_ADMIN","ADMIN","PRINCIPAL","ACADEMIC_SUPERVISOR","TEACHER"] },
  { id:"parents", label:"Parents", icon:"users", roles:["SUPER_ADMIN","ADMIN","PRINCIPAL","TEACHER"], needsForm:true },
  { id:"fees", label:"Fees", icon:"wallet", roles:["SUPER_ADMIN","ADMIN","ACCOUNTANT","PROPRIETOR"] },
  { id:"analytics", label:"Analytics", icon:"chart", roles:["SUPER_ADMIN","ADMIN","PRINCIPAL","ACADEMIC_SUPERVISOR"] },
  { id:"settings", label:"Settings", icon:"gear", roles:["SUPER_ADMIN","ADMIN"] },
  { id:"audit", label:"Audit Log", icon:"clock", roles:["SUPER_ADMIN","ADMIN"] }
];

var ADMIN_MOBILE_PRIORITY = ["dashboard","approvals","reports","teachers","students","attendance","parents","fees","settings","analytics","audit"];
var TEACHER_MOBILE_PRIORITY = ["dashboard","score-entry","form-review","timetable","students","reports","settings"];

function mobileNavIdsFor(user){
  var visible = navVisibleFor(user);
  var priority = isWholeSchoolRole(user.role) ? ADMIN_MOBILE_PRIORITY : (OVERSIGHT_NAV[user.role] ? ["dashboard","fees","students","reports","analytics"] : TEACHER_MOBILE_PRIORITY);
  return priority.filter(function(id){ return visible.some(function(n){ return n.id===id; }); }).slice(0,5);
}

/* Oversight roles added by the upgrade: they see only these pages (the server also refuses their writes). */
var OVERSIGHT_NAV = {
  PROPRIETOR: ["dashboard","students","fees","analytics","reports"],
  ACCOUNTANT: ["dashboard","students","fees"]
};

function navVisibleFor(user){
  if (OVERSIGHT_NAV[user.role]) return NAV_ITEMS.filter(function(n){ return OVERSIGHT_NAV[user.role].indexOf(n.id) > -1; });
  return NAV_ITEMS.filter(function(n){
    if (n.roles==="ALL") return true;
    if (n.needsForm && user.role==="TEACHER" && !myFormClassArmIds(user.id).length) return false;   // only Form Teachers
    return n.roles.indexOf(user.role) > -1;
  });
}

function ICONS(name){
  var paths = {
    grid:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    users:'<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><circle cx="17" cy="9" r="2.6"/><path d="M15.5 14.2c2.7.2 4.8 2.6 4.8 5.8"/>',
    id:'<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8.5" cy="11" r="2"/><path d="M5.5 16c.5-1.8 1.8-2.8 3-2.8s2.5 1 3 2.8"/><path d="M14 9h5M14 13h5"/>',
    pencil:'<path d="M4 20l1-4 11-11 3 3-11 11-4 1z"/><path d="M14 6l3 3"/>',
    check:'<path d="M4 12l5 5L20 6"/>',
    stamp:'<rect x="6" y="14" width="12" height="6" rx="1"/><path d="M9 14v-3a3 3 0 016 0v3"/><path d="M4 20h16"/>',
    doc:'<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4"/><path d="M9 12h6M9 16h6"/>',
    chart:'<path d="M4 20V10M11 20V4M18 20v-7"/><path d="M2 20h20"/>',
    gear:'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 00.3 1.9l.1.1a2 2 0 11-2.9 2.9l-.1-.1a1.7 1.7 0 00-1.9-.3 1.7 1.7 0 00-1 1.6V21a2 2 0 11-4 0v-.2a1.7 1.7 0 00-1-1.6 1.7 1.7 0 00-1.9.3l-.1.1a2 2 0 11-2.9-2.9l.1-.1a1.7 1.7 0 00.3-1.9 1.7 1.7 0 00-1.6-1H3a2 2 0 110-4h.2a1.7 1.7 0 001.6-1 1.7 1.7 0 00-.3-1.9l-.1-.1a2 2 0 112.9-2.9l.1.1a1.7 1.7 0 001.9.3H9a1.7 1.7 0 001-1.6V3a2 2 0 114 0v.2a1.7 1.7 0 001 1.6 1.7 1.7 0 001.9-.3l.1-.1a2 2 0 112.9 2.9l-.1.1a1.7 1.7 0 00-.3 1.9V9a1.7 1.7 0 001.6 1H21a2 2 0 110 4h-.2a1.7 1.7 0 00-1.6 1z"/>',
    clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
    logout:'<path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4"/><path d="M16 17l5-5-5-5"/><path d="M21 12H9"/>',
    calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M8 15l2.5 2.5L16 13"/>',
    wallet:'<path d="M3 8a2 2 0 012-2h12a2 2 0 012 2v1"/><rect x="3" y="8" width="18" height="12" rx="2"/><path d="M16 14h2.5"/>',
    plus:'<path d="M12 5v14M5 12h14"/>',
    camera:'<path d="M4 8h3l1.5-2h7L17 8h3a1 1 0 011 1v10a1 1 0 01-1 1H4a1 1 0 01-1-1V9a1 1 0 011-1z"/><circle cx="12" cy="14" r="3.5"/>',
    trash:'<path d="M4 7h16M9 7V5a1 1 0 011-1h4a1 1 0 011 1v2M6 7l1 13a1 1 0 001 1h8a1 1 0 001-1l1-13"/>',
    x:'<path d="M5 5l14 14M19 5L5 19"/>',
    shield:'<path d="M12 3l8 3v5c0 5-3.4 8.5-8 10-4.6-1.5-8-5-8-10V6z"/><path d="M8.5 12l2.2 2.2 4.8-5"/>',
    graduation:'<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c3.5 2.5 8.5 2.5 12 0v-5M22 9v6"/>',
    heart:'<path d="M20.8 8.8c0 5.2-8.8 11-8.8 11S3.2 14 3.2 8.8A4.8 4.8 0 0112 6.2a4.8 4.8 0 018.8 2.6z"/>',
    message:'<path d="M20 11.5a7.5 7.5 0 01-7.5 7.5H5l-1-4.5A7.5 7.5 0 1112.5 19"/><path d="M8 11h8M8 14h5"/>',
  };
  return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="icon">'+(paths[name]||'')+'</svg>';
}

function schoolBrandSubtitle(){
  var name=String(state&&state.school&&state.school.name||"").toLowerCase();
  return name.indexOf("ladybird")>-1 ? "Audu Bako Memorial College" : String(state&&state.school&&state.school.motto||"Result Management");
}
function schoolLoginSubtitle(){
  var name=String(state&&state.school&&state.school.name||"").toLowerCase();
  return name.indexOf("ladybird")>-1 ? "Audu Bako Memorial College" : String(state&&state.school&&state.school.motto||"");
}

function renderApp(){
  if (state && state.currentUser && typeof initLadybirdBackNavigation === "function") initLadybirdBackNavigation();
  try { if (state && state.school && state.school.name) document.title = state.school.name + " - Results"; } catch (e) { /* title is cosmetic */ }
  if (typeof applyLadybirdDesign === "function" && state && state.school) applyLadybirdDesign(state.school.designTokens);
  var root = el("app-root");
  if (!state.currentUser || state.view==="login"){
    root.innerHTML = renderLoginView();
    bindLoginEvents();
    return;
  }
  root.innerHTML = renderShell();
  var content = el("view-content");
  content.innerHTML = renderCurrentView();
  bindGlobalEvents();
  if (typeof afterRenderHook === "function") afterRenderHook();
  if (typeof ladybirdRefreshSyncStatus === "function") ladybirdRefreshSyncStatus();
}

function renderShell(){
  var user = state.currentUser;
  var nav = navVisibleFor(user);
  var navHtml = nav.map(function(n){
    var active = state.view===n.id ? " active" : "";
    return '<button class="nav-item'+active+'" data-action="goto" data-view="'+n.id+'">'+ICONS(n.icon)+'<span>'+n.label+'</span></button>';
  }).join("");

  var mobileNav = mobileNavIdsFor(user)
    .map(function(id){
      var n = NAV_ITEMS.filter(function(x){return x.id===id;})[0];
      var active = state.view===id ? " active" : "";
      return '<button class="mnav-item'+active+'" data-action="goto" data-view="'+id+'">'+ICONS(n.icon)+'<span>'+n.label+'</span></button>';
    }).join("");

  var sessionOptions = state.sessions.map(function(s){
    return '<option value="'+s.id+'"'+(s.id===state.currentSessionId?' selected':'')+'>'+escapeHtml(s.name)+'</option>';
  }).join("");
  var termOptions = state.terms.filter(function(t){return t.sessionId===state.currentSessionId;}).map(function(t){
    return '<option value="'+t.id+'"'+(t.id===state.currentTermId?' selected':'')+'>'+escapeHtml(t.name)+'</option>';
  }).join("");

  return ''+
  '<header class="topbar">'+
    '<div class="topbar-left">'+
      '<button class="icon-btn hide-desktop" data-action="toggle-sidebar" aria-label="Menu"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button>'+
      '<div class="brand">'+
        (state.school.logo ? '<img src="'+state.school.logo+'" class="brand-logo" data-pk="logo" decoding="async" alt="School crest"/>' : '<img src="icons/icon-192.png" class="brand-logo" data-pk="logo" decoding="async" alt="School crest or app icon"/>')+
        '<div class="brand-text"><strong>'+escapeHtml(state.school.name)+'</strong><span class="brand-subtitle">'+escapeHtml(schoolBrandSubtitle())+'</span></div>'+
      '</div>'+
    '</div>'+
    '<div class="topbar-right">'+
      '<button class="sync-status-chip" id="sync-status-chip" data-action="sync-retry" type="button" aria-live="polite" title="Offline synchronization status" style="display:none">Sync status</button>'+
      '<div class="user-menu">'+
        '<button class="user-chip" data-action="toggle-user-menu">'+
          '<span class="avatar-sm">'+escapeHtml(user.name.split(" ").map(function(w){return w[0];}).slice(0,2).join(""))+'</span>'+
          '<span class="hide-mobile">'+escapeHtml(user.name)+'</span>'+
        '</button>'+
        '<div class="user-dropdown" id="user-dropdown" style="display:none">'+
          '<div class="user-dropdown-role">'+ROLE_LABELS[user.role]+'</div>'+
          '<button class="dropdown-item" data-action="goto" data-view="settings" data-tab="profile">My Profile</button>'+
          '<button class="dropdown-item install-app-btn" style="display:'+(installPromptAvailable?'':'none')+'" onclick="triggerInstall()">'+ICONS("plus")+' Install App</button>'+
          '<button class="dropdown-item danger" data-action="logout">'+ICONS("logout")+' Logout</button>'+
        '</div>'+
      '</div>'+
    '</div>'+
  '</header>'+
  '<div class="app-body">'+
    '<nav class="sidebar" id="sidebar">'+navHtml+'</nav>'+
    '<main class="content" id="view-content"></main>'+
  '</div>'+
  '<nav class="mobile-nav">'+mobileNav+'</nav>';
}

function renderCurrentView(){
  try{
    switch(state.view){
      case "dashboard": return renderDashboard();
      case "students": return renderStudentsView();
      case "student-profile": return renderStudentProfile();
      case "teachers": return renderTeachersView();
      case "score-entry": return renderScoreEntryView();
      case "form-review": return renderFormReviewView();
      case "approvals": return renderApprovalsView();
      case "reports": return renderReportsView();
      case "fees": return renderFeesView();
      case "attendance": return renderAttendanceView();
      case "timetable": return renderTimetableView();
      case "parents": return renderParentsView();
      case "analytics": return renderAnalyticsView();
      case "settings": return renderSettingsView();
      case "audit": return renderAuditView();
      default: return renderDashboard();
    }
  }catch(err){
    console.error(err);
    if (err && err.message==="PERMISSION_DENIED"){
      return '<div class="empty-state"><h3>Access denied</h3><p>You do not have permission to view this page.</p></div>';
    }
    return '<div class="empty-state"><h3>Something went wrong rendering this page.</h3><p>'+escapeHtml(err.message)+'</p></div>';
  }
}

/* ---------- global event delegation ---------- */
function bindGlobalEvents(){
  var root = el("app-root");
  root.onclick = function(e){
    var t = e.target.closest("[data-action]");
    if (!t) return;
    var action = t.dataset.action;
    // Select controls must run their action only on change, never on click.
    // Handling the click re-renders the app before the native mobile picker opens.
    if (action === "change-session" || action === "change-term") return;
    if (GLOBAL_ACTIONS[action]) { GLOBAL_ACTIONS[action](t, e); return; }
    if (typeof window[action] === "function") { window[action](t, e); return; }
  };
  root.onchange = function(e){
    var t = e.target.closest("[data-action]");
    if (!t) return;
    var action = t.dataset.action;
    if (GLOBAL_ACTIONS[action]) { GLOBAL_ACTIONS[action](t, e); return; }
    if (typeof window[action] === "function") { window[action](t, e); return; }
  };
}

var GLOBAL_ACTIONS = {
  "goto": function(t){ goto(t.dataset.view, { tab: t.dataset.tab }); },
  "toggle-sidebar": function(){ el("sidebar").classList.toggle("open"); },
  "toggle-user-menu": function(){
    var d = el("user-dropdown");
    d.style.display = d.style.display==="none" ? "block" : "none";
  },
  "logout": function(){ logout(); },
  "sync-retry": function(){
    if (typeof ladybirdGetSyncStatus !== "function") return;
    ladybirdGetSyncStatus().then(function(status){
      if (status.failed){
        var failedItems=(status.items||[]).filter(function(op){return op.status==="failed";}).sort(function(a,b){return a.createdAt-b.createdAt;});
        var details=failedItems.slice(0,8).map(function(op,index){
          return (index+1)+". "+String(op.type||"save")+" / "+String(op.recordId||"record")+" — "+String(op.lastError||"Server rejected this change.");
        }).join("\n");
        var prompt="There are "+status.failed+" failed save(s). Review the reasons before retrying:\n\n"+details+
          (status.failed>8?"\n… and "+(status.failed-8)+" more.":"")+
          "\n\nRetry the oldest failed save only? Its original operation ID and change will be preserved.";
        if (!window.confirm(prompt)) return;
        return ladybirdRetryFailedOperations().then(function(){ toast("One failed save queued for retry. Checking the school server…"); ladybirdRefreshSyncStatus(); });
      }
      if (status.pending){ _pendingSave = true; persistNow(); toast("Pending changes are being synchronized."); }
      else toast("There are no pending offline changes.");
    }).catch(function(err){ toast(err.message || "Could not read offline sync status.", "error"); });
  },
  "change-session": function(t){
    state.currentSessionId = t.value;
    var firstTerm = state.terms.filter(function(x){return x.sessionId===t.value;})[0];
    if (firstTerm) state.currentTermId = firstTerm.id;
    scheduleSave(); renderApp();
  },
  "change-term": function(t){ state.currentTermId = t.value; scheduleSave(); renderApp(); }
};

document.addEventListener("click", function(e){
  if (!e.target.closest(".user-menu")){
    var d = el("user-dropdown");
    if (d) d.style.display = "none";
  }
});
/* ==========================================================================
   05b - GENERIC MODAL SYSTEM
   ========================================================================== */

function openModal(innerHtml, opts){
  var root = el("modal-root");
  root.innerHTML = '<div class="modal-overlay" onclick="if(event.target===this)closeModal()"><div class="modal-card'+(opts&&opts.wide?' modal-wide':'')+'">'+innerHtml+'</div></div>';
  root.style.display = "block";
  document.body.style.overflow = "hidden";
}
function closeModal(){
  var root = el("modal-root");
  root.innerHTML = "";
  root.style.display = "none";
  document.body.style.overflow = "";
}
/* ==========================================================================
   06 - LOGIN VIEW: role-aware entry points on one school website.
   ========================================================================== */
var LOGIN_PORTAL = "ADMIN";
var DEMO_ACCOUNTS_DISPLAY = [
  { u:"superadmin", label:"Super Admin", portal:"ADMIN" },
  { u:"admin", label:"Admin", portal:"ADMIN" },
  { u:"principal", label:"Principal", portal:"ADMIN" },
  { u:"supervisor", label:"Academic Supervisor", portal:"ADMIN" },
  { u:"teachera", label:"Teacher (Mr. Ahmad - English, JSS1A/B)", portal:"STAFF" },
  { u:"teacherb", label:"Teacher (Mrs. Bimpe - Maths, JSS1A)", portal:"STAFF" },
  { u:"teacherc", label:"Teacher + Form Teacher (Mrs. Aisha - JSS1A)", portal:"STAFF" }
];
function selectLoginPortal(portal){
  if(portal==="PARENT"){ window.location.href="/?portal=parent"; return; }
  LOGIN_PORTAL = portal==="STAFF" ? "STAFF" : "ADMIN";
  renderApp();
}
function loginSchoolSubtitle(){
  var school=state&&state.school||{};
  var name=String(school.name||"").toLowerCase();
  return name.indexOf("ladybird")>-1 ? "Audu Bako Memorial College" : String(school.motto||"");
}

function renderLoginView(){
  var showDemo = !!(state.publicInfo && state.publicInfo.demo);
  var selected = LOGIN_PORTAL || "ADMIN";
  var demoRows = DEMO_ACCOUNTS_DISPLAY.filter(function(a){return a.portal===selected;}).map(function(a){
    return '<button class="demo-account" data-action="fill-demo" data-username="'+a.u+'"><strong>'+a.u+'</strong><span>'+a.label+'</span></button>';
  }).join("");
  var cards = [
    {id:"ADMIN",title:"Admin Portal",desc:"School leadership and administration",icon:"shield"},
    {id:"STAFF",title:"Staff Portal",desc:"Teachers and authorized staff members",icon:"graduation"},
    {id:"PARENT",title:"Parent Portal",desc:"Parents and guardians",icon:"heart"}
  ].map(function(c){
    return '<button type="button" class="login-portal-card'+(selected===c.id?' selected':'')+'" data-login-portal="'+c.id+'"><span class="login-portal-mark">'+ICONS(c.icon)+'</span><span><strong>'+c.title+'</strong><small>'+c.desc+'</small></span><span class="login-portal-arrow">›</span></button>';
  }).join("");
  return ''+
  '<div class="login-screen"><div class="login-card">'+
    '<div class="login-brand">'+
      (state.school.logo ? '<img src="'+state.school.logo+'" class="login-logo" data-pk="logo" decoding="async" alt="School crest"/>' : '<img src="icons/icon-192.png" class="login-logo" data-pk="logo" decoding="async" alt="School crest or app icon"/>')+
      '<h1>'+escapeHtml(state.school.name)+'</h1><p class="login-school-subtitle">'+escapeHtml(loginSchoolSubtitle())+'</p>'+
    '</div>'+
    '<div class="login-portal-choices">'+cards+'</div>'+
    '<form id="login-form">'+
      '<h3 class="login-form-title">'+(selected==="ADMIN"?"Administrator sign in":"Staff sign in")+'</h3>'+
      '<label class="field-label">Username, phone number or email</label>'+
      '<input type="text" id="login-username" class="field-input" placeholder="Enter username, phone or email" autocomplete="username" autocapitalize="none" required/>'+
      '<label class="field-label">Password</label>'+
      '<div class="password-wrap"><input type="password" id="login-password" class="field-input" placeholder="Enter password" autocomplete="current-password" required/><button type="button" class="password-toggle" id="pw-toggle">Show</button></div>'+
      '<div id="login-error" class="login-error" style="display:none"></div>'+
      '<button type="submit" class="btn btn-primary btn-block" id="login-submit">Sign In</button>'+
      '<button type="button" class="login-forgot-link" id="login-forgot">Forgot password?</button>'+
      (selected==="STAFF" ? '<button type="button" class="login-create-link" id="staff-create">Create a staff account</button>' : '')+
    '</form>'+
    (showDemo ? '<div class="login-demo-note">Demo accounts (password: <code>demo123</code>)</div><div class="demo-accounts">'+demoRows+'</div>' : '')+
    '<button class="btn btn-secondary btn-block install-app-btn" style="display:'+(installPromptAvailable?'':'none')+';margin-top:14px" onclick="triggerInstall()">'+ICONS("plus")+' Install App</button>'+
  '</div><div class="login-footer">'+(state.offlineMode ? 'Offline sign-in screen. Connect to the internet and sign in to unlock school records.' : 'Secure school access — sign in through your assigned portal.')+'</div></div>';
}
function bindLoginEvents(){
  qsa("[data-login-portal]").forEach(function(btn){btn.addEventListener("click",function(){selectLoginPortal(btn.dataset.loginPortal);});});
  var form=el("login-form");
  if(form)form.addEventListener("submit",function(e){
    e.preventDefault();
    var u=el("login-username").value.trim(),p=el("login-password").value,submitBtn=el("login-submit"),err=el("login-error");
    err.style.display="none";submitBtn.disabled=true;submitBtn.textContent="Signing In...";
    tryLogin(u,p,LOGIN_PORTAL).then(function(result){
      if(result.ok){renderApp();return;}
      submitBtn.disabled=false;submitBtn.textContent="Sign In";err.textContent=result.error;err.style.display="block";
    });
  });
  var staffCreate=el("staff-create");
  if(staffCreate)staffCreate.addEventListener("click",function(){
    openModal('<div class="modal-header"><h3>Request a staff account</h3><button class="icon-btn" onclick="closeModal()">×</button></div>'+
      '<div class="modal-body"><p class="muted">Staff registration is reviewed by the school administrator. Approved staff receive a temporary sign-in password.</p>'+
      '<label class="field-label">Full name *</label><input class="field-input" id="sr-name" maxlength="100"/>'+
      '<label class="field-label">Phone number</label><input class="field-input" id="sr-phone" inputmode="tel"/>'+
      '<label class="field-label">Email</label><input class="field-input" id="sr-email" type="email"/>'+
      '<p class="muted" id="sr-msg"></p></div><div class="modal-footer"><button class="btn btn-ghost" onclick="closeModal()">Cancel</button><button class="btn btn-primary" id="sr-submit">Submit request</button></div>');
    el("sr-submit").onclick=function(){var b=this;b.disabled=true;fetch("/.netlify/functions/account-registration",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({accountType:"STAFF",fullName:el("sr-name").value,phone:el("sr-phone").value,email:el("sr-email").value})}).then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(j.error||"Could not submit request.");return j;});}).then(function(j){el("sr-msg").textContent=j.message||"Request submitted.";}).catch(function(e){el("sr-msg").textContent=e.message;}).finally(function(){b.disabled=false;});};
  });
  var forgot=el("login-forgot");
  if(forgot)forgot.addEventListener("click",function(){
    openModal('<div class="modal-header"><h3>Reset your password</h3><button class="icon-btn" onclick="closeModal()">×</button></div>'+
      '<div class="modal-body"><p class="muted">A one-time code will be sent to the phone number or email address on your staff account.</p>'+
      '<label class="field-label">Username, phone or email</label><input class="field-input" id="lr-ident" value="'+escapeHtml((el("login-username")||{}).value||"")+'"/>'+
      '<div class="form-actions"><button class="btn btn-secondary" id="lr-send">Send reset code</button></div>'+
      '<label class="field-label">Six-digit reset code</label><input class="field-input" id="lr-code" inputmode="numeric" maxlength="6"/>'+
      '<label class="field-label">New password</label><input class="field-input" id="lr-password" type="password" autocomplete="new-password"/>'+
      '<p id="lr-message" class="muted"></p></div>'+
      '<div class="modal-footer"><button class="btn btn-ghost" onclick="closeModal()">Cancel</button><button class="btn btn-primary" id="lr-reset">Set new password</button></div>');
    el("lr-send").onclick=function(){var btn=this;btn.disabled=true;fetch("/.netlify/functions/auth-reset",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"request",identifier:el("lr-ident").value})}).then(function(r){return r.json();}).then(function(r){el("lr-message").textContent=r.message||r.error||"If the account exists, instructions will be sent.";}).catch(function(){el("lr-message").textContent="Could not contact the school server.";}).finally(function(){btn.disabled=false;});};
    el("lr-reset").onclick=function(){var btn=this;btn.disabled=true;fetch("/.netlify/functions/auth-reset",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"reset",identifier:el("lr-ident").value,code:el("lr-code").value,newPassword:el("lr-password").value})}).then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(j.error||"Could not reset password.");return j;});}).then(function(){closeModal();toast("Password changed. Sign in with your new password.","success");}).catch(function(e){el("lr-message").textContent=e.message;}).finally(function(){btn.disabled=false;});};
  });
  var toggle=el("pw-toggle");
  if(toggle)toggle.addEventListener("click",function(){var pw=el("login-password"),showing=pw.type==="text";pw.type=showing?"password":"text";this.textContent=showing?"Show":"Hide";});
  qsa(".demo-account").forEach(function(btn){btn.addEventListener("click",function(){el("login-username").value=btn.dataset.username;el("login-password").value="demo123";});});
}
/* ==========================================================================
   07 - DASHBOARDS (role-specific)
   ========================================================================== */

function statCard(label, value, tone){
  return '<div class="stat-card'+(tone?(' tone-'+tone):'')+'"><div class="stat-value">'+value+'</div><div class="stat-label">'+label+'</div></div>';
}

function renderLadybirdWelcome(user){
  user=user||state.currentUser||{};
  var now=new Date(),hour=now.getHours();
  var greeting=hour<12?"Good morning":hour<17?"Good afternoon":"Good evening";
  var name=String(user.name||user.username||"there").trim().split(/\s+/)[0]||"there";
  var username=String(user.username||"").trim();
  var role=ROLE_LABELS[user.role]||String(user.role||"User").replace(/_/g," ");
  var wishes={
    ADMIN:"Wishing you a focused day and successful school operations.",
    SUPER_ADMIN:"Wishing you clarity, progress and excellent results today.",
    TEACHER:"Wishing you a rewarding day of teaching and inspiring learners.",
    ACCOUNTANT:"Wishing you an accurate, productive and successful workday.",
    PROPRIETOR:"Wishing you continued growth and success for your school.",
    PARENT:"Wishing your child a happy and successful learning day."
  };
  var date=now.toLocaleDateString("en-NG",{weekday:"long",day:"numeric",month:"long",year:"numeric"});
  return '<section class="dashboard-welcome card" aria-label="Personal welcome">'+
    '<div class="dashboard-welcome-copy"><span class="dashboard-welcome-eyebrow">'+escapeHtml(greeting)+'</span>'+
    '<h2>Welcome, '+escapeHtml(name)+'!</h2><p>'+escapeHtml(wishes[user.role]||"Wishing you a positive and productive day.")+'</p></div>'+
    '<div class="dashboard-welcome-meta"><span class="dashboard-role-pill">'+escapeHtml(role)+'</span>'+(username?'<span class="dashboard-welcome-username">@'+escapeHtml(username)+'</span>':'')+'<time>'+escapeHtml(date)+'</time></div></section>';
}

function renderDashboard(){
  var user = state.currentUser;
  var dashboard = isWholeSchoolRole(user.role) ? renderAdminDashboard()
    : (user.role === "PROPRIETOR" || user.role === "ACCOUNTANT") ? renderOversightDashboard()
    : renderTeacherDashboard();
  var sessionOptions = state.sessions.map(function(s){
    return '<option value="'+s.id+'"'+(s.id===state.currentSessionId?' selected':'')+'>'+escapeHtml(s.name)+'</option>';
  }).join("");
  var termOptions = state.terms.filter(function(t){return t.sessionId===state.currentSessionId;}).map(function(t){
    return '<option value="'+t.id+'"'+(t.id===state.currentTermId?' selected':'')+'>'+escapeHtml(t.name)+'</option>';
  }).join("");
  return '<section class="dashboard-period-panel" aria-label="Academic period">'+
    '<div class="dashboard-period-heading">Academic Period</div>'+
    '<div class="dashboard-period-controls">'+
      '<label><span>Academic year</span><select class="pill-select" data-action="change-session" aria-label="Academic year">'+sessionOptions+'</select></label>'+
      '<label><span>Term</span><select class="pill-select" data-action="change-term" aria-label="Academic term">'+termOptions+'</select></label>'+
    '</div></section>'+renderLadybirdWelcome(user)+dashboard;
}

/* Proprietor / Accountant landing page (counts only; richer dashboards arrive with the dashboard module). */
function renderOversightDashboard(){
  var user = state.currentUser;
  var activeStudents = state.students.filter(function(s){return s.status==="Active"||s.status==="Repeated";}).length;
  var teachers = state.users.filter(function(u){return u.role==="TEACHER" && u.active;}).length;
  var classes = state.classArms.filter(function(c){return c.active;}).length;
  var cards = (ladybirdDashboardWidgetVisible(user.role,"students") ? statCard("Active students", activeStudents) : "") +
    (user.role==="PROPRIETOR" && ladybirdDashboardWidgetVisible("PROPRIETOR","staff") ? statCard("Teaching staff", teachers) : "") +
    (ladybirdDashboardWidgetVisible(user.role,"classes") ? statCard("Classes", classes) : "");
  return '<div class="stat-grid">'+cards+'</div>';
}

function renderAdminDashboard(){
  var user = state.currentUser;
  var sessionId = state.currentSessionId, termId = state.currentTermId;
  var totalStudents = state.students.filter(function(s){return s.status==="Active"||s.status==="Repeated";}).length;
  var totalTeachers = state.users.filter(function(u){return u.role==="TEACHER" && u.active;}).length;
  var totalClasses = state.classArms.filter(function(c){return c.active;}).length;

  var allKeys = [];
  state.classArms.forEach(function(ca){
    subjectsForClassArm(ca, termId).forEach(function(su){
      allKeys.push([ca.id, su.id, sessionId, termId].join("::"));
    });
  });
  var submitted=0, approved=0, published=0, pending=0;
  allKeys.forEach(function(k){
    var st = state.classSubjectStatus[k] || "PENDING";
    if (st==="PENDING") pending++;
    else if (st==="SUBMITTED") submitted++;
    else if (st==="APPROVED" || st==="ADMIN_REVIEW") approved++;
    else if (st==="PUBLISHED") published++;
  });

  var gradeDist = {};
  state.classArms.forEach(function(ca){
    subjectsForClassArm(ca, termId).forEach(function(su){
      var res = computeSubjectClassResults(ca.id, su.id, sessionId, termId);
      res.rows.forEach(function(r){
        if (r.grade && r.grade!=="-"){ gradeDist[r.grade] = (gradeDist[r.grade]||0)+1; }
      });
    });
  });
  var gradeMax = Math.max.apply(null, Object.values(gradeDist).concat([1]));
  var gradeBars = Object.keys(gradeDist).sort().map(function(g){
    var count = gradeDist[g];
    var pct = Math.round((count/gradeMax)*100);
    return '<div class="bar-row" role="listitem"><span class="bar-label" aria-hidden="true">'+escapeHtml(g)+'</span><div class="bar-track" role="progressbar" aria-label="Grade '+escapeHtml(g)+' distribution" aria-valuemin="0" aria-valuemax="'+gradeMax+'" aria-valuenow="'+count+'" aria-valuetext="'+count+' results"><div class="bar-fill" style="width:'+pct+'%"></div></div><span class="bar-value">'+count+'</span></div>';
  }).join("") || '<div class="empty-inline" role="status">No scores entered yet this term.</div>';

  var classArmRows = state.classArms.filter(function(c){return c.active;}).map(function(ca){
    var ov = computeClassOverview(ca.id, sessionId, termId);
    // "Done" = submitted/approved AND every student's scores are actually entered.
    var doneSubjects = ov.subjectStatuses.filter(function(s){
      return s.complete && (s.status==="SUBMITTED" || s.status==="APPROVED" || s.status==="ADMIN_REVIEW" || s.status==="PUBLISHED" || s.status==="LOCKED");
    }).length;
    return '<tr>'+
      '<td>'+escapeHtml(ca.name)+' <span class="muted">('+sectionName(ca.sectionId)+')</span></td>'+
      '<td>'+ov.students.length+'</td>'+
      '<td>'+doneSubjects+' / '+ov.subjectStatuses.length+' subjects</td>'+
      '<td>'+(ov.classAverage!==null ? ov.classAverage+'%' : '<span class="muted">—</span>')+'</td>'+
      '<td><button class="btn btn-sm btn-ghost" data-action="goto" data-view="form-review" data-id="'+ca.id+'" onclick="event.stopPropagation();openClassReview(\''+ca.id+'\')">Review</button></td>'+
    '</tr>';
  }).join("");

  return ''+
  ''+
  (ladybirdDashboardWidgetVisible("ADMIN","summary") ? '<div class="stat-grid">'+
    statCard("Total Students", totalStudents)+
    statCard("Total Teachers", totalTeachers)+
    statCard("Classes", totalClasses)+
    statCard("Pending Subjects", pending, pending>0?"warn":"")+
    statCard("Submitted", submitted, "info")+
    statCard("Approved", approved, "info")+
    statCard("Published", published, "good")+
  '</div>' : '')+
  '<div class="grid-2">'+
    (ladybirdDashboardWidgetVisible("ADMIN","completion") ? '<div class="card">'+
      '<div class="card-header"><h3>Class Result Completion</h3></div>'+
      '<div class="table-wrap"><table class="data-table"><thead><tr><th>Class</th><th>Students</th><th>Subjects Done</th><th>Class Avg</th><th></th></tr></thead><tbody>'+classArmRows+'</tbody></table></div>'+
    '</div>' : '')+
    (ladybirdDashboardWidgetVisible("ADMIN","grades") ? '<div class="card">'+
      '<div class="card-header"><h3>Grade Distribution (this term)</h3></div>'+
      '<div class="bar-chart" role="list" aria-label="Grade distribution for the current term">'+gradeBars+'</div>'+
    '</div>' : '')+
  '</div>';
}

var _staffDashSchedule = null, _staffDashScheduleLoading = false, _staffDashScheduleUserId = null, _staffDashScheduleRequestId = 0;
function ensureStaffDashSchedule(){
  var uid=state.currentUser&&state.currentUser.id;
  if(_staffDashScheduleUserId!==uid){_staffDashScheduleUserId=uid;_staffDashSchedule=null;_staffDashScheduleLoading=false;_staffDashScheduleRequestId++;}
  if(_staffDashSchedule!==null||_staffDashScheduleLoading)return;
  _staffDashScheduleLoading=true;
  var requestId=++_staffDashScheduleRequestId;
  fetch("/.netlify/functions/timetable",{credentials:"same-origin"})
    .then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(j.error||"Could not load today's timetable.");return j;});})
    .then(function(j){if(requestId===_staffDashScheduleRequestId&&state.currentUser&&state.currentUser.id===uid)_staffDashSchedule=j;})
    .catch(function(){if(requestId===_staffDashScheduleRequestId&&state.currentUser&&state.currentUser.id===uid)_staffDashSchedule={version:null,slots:[],loadError:true};})
    .finally(function(){if(requestId===_staffDashScheduleRequestId){_staffDashScheduleLoading=false;if(state&&state.view==="dashboard"&&state.currentUser&&state.currentUser.id===uid)renderApp();}});
}
function renderStaffWorkspace(){
  ensureStaffDashSchedule();
  var user=state.currentUser, day=(new Date().getDay()||7);
  var slots=_staffDashSchedule&&_staffDashSchedule.slots||[];
  var today=slots.filter(function(s){return Number(s.dayOfWeek)===day;}).sort(function(a,b){return a.periodNo-b.periodNo;});
  var rows=today.map(function(s){
    var cl=byId(state.classArms,s.classArmId)||{}, su=byId(state.subjects,s.subjectId)||{};
    return '<tr><td>'+escapeHtml(s.startsAt)+'–'+escapeHtml(s.endsAt)+'</td><td>'+escapeHtml(su.name||"")+'</td><td>'+escapeHtml(cl.name||"")+'</td><td>'+escapeHtml(s.room||"—")+'</td></tr>';
  }).join("");
  var hasForm=myFormClassArmIds(user.id).length>0;
  return '<div class="card"><div class="card-header"><h3>Staff workspace</h3><span class="muted">Your daily teaching hub</span></div>'+
    '<div class="form-actions"><button class="btn btn-secondary btn-sm" data-action="goto" data-view="timetable">My timetable</button>'+
    (hasForm?'<button class="btn btn-secondary btn-sm" data-action="goto" data-view="attendance">Class attendance</button>':'')+
    '<button class="btn btn-secondary btn-sm" data-action="goto" data-view="staff-messages">Staff messages</button>'+
    '<button class="btn btn-secondary btn-sm" data-action="goto" data-view="reports">My reports</button></div>'+
    '<h4>Today&#39;s timetable</h4>'+
    (today.length?'<div class="table-wrap"><table class="data-table"><thead><tr><th>Time</th><th>Subject</th><th>Class</th><th>Room</th></tr></thead><tbody>'+rows+'</tbody></table></div>':
      (_staffDashScheduleLoading?'<div class="lb-skeleton-list" role="status" aria-label="Loading today&#39;s timetable" aria-busy="true"><span class="lb-skeleton lb-skeleton-line"></span><span class="lb-skeleton lb-skeleton-line"></span><span class="lb-skeleton lb-skeleton-line"></span><span class="sr-only">Loading today&#39;s timetable</span></div>':
       (_staffDashSchedule&&_staffDashSchedule.loadError?'<div class="lb-inline-error" role="alert">Unable to load today&#39;s timetable. Check your connection and try again later.</div>':
        '<p class="muted">'+(_staffDashSchedule&&_staffDashSchedule.version?'No periods assigned for today.':'No published timetable yet.')+'</p>')))+
    '</div>';
}

function renderTeacherDashboard(){
  var user = state.currentUser;
  var sessionId = state.currentSessionId, termId = state.currentTermId;
  var formClasses = myFormClassArmIds(user.id).map(function(id){ return byId(state.classArms, id); }).filter(Boolean);
  var subjectAssigns = mySubjectAssignments(user.id).filter(function(a){
    if (a.sessionId!==sessionId || a.termId!==termId) return false;
    var su0 = byId(state.subjects, a.subjectId);
    return !!su0 && !subjectOffForClass(su0, a.classArmId, termId);   // hide subjects a class does not take this term
  });

  var formCards = formClasses.map(function(ca){
    var ov = computeClassOverview(ca.id, sessionId, termId);
    var pendingSubjects = ov.subjectStatuses.filter(function(s){return s.status==="PENDING";}).length;
    return '<div class="card">'+
      '<div class="card-header"><h3>'+escapeHtml(ca.name)+' &middot; My Class</h3>'+
        '<button class="btn btn-sm btn-primary" data-action="goto" data-view="form-review" onclick="setFormReviewClass(\''+ca.id+'\')">Open Review</button></div>'+
      '<div class="stat-grid stat-grid-compact">'+
        statCard("Students", ov.students.length)+
        statCard("Class Average", ov.classAverage!==null?ov.classAverage+"%":"—")+
        statCard("Pending Subjects", pendingSubjects, pendingSubjects>0?"warn":"good")+
      '</div>'+
    '</div>';
  }).join("");

  var subjectRows = subjectAssigns.map(function(a){
    var ca = byId(state.classArms, a.classArmId);
    var su = byId(state.subjects, a.subjectId);
    var students = studentsForSubject(su, a.classArmId, termId);   // e.g. only the CRK students for a CRK teacher
    var entered = students.filter(function(stu){
      var rec = getScoreRecord(stu.id, a.subjectId, a.classArmId, sessionId, termId);
      return rec && Object.keys(rec.components).length>0;
    }).length;
    var key = [a.classArmId, a.subjectId, sessionId, termId].join("::");
    var status = state.classSubjectStatus[key] || "PENDING";
    return '<tr>'+
      '<td>'+escapeHtml(su.name)+'</td><td>'+escapeHtml(ca.name)+'</td>'+
      '<td>'+entered+' / '+students.length+'</td>'+
      '<td><span class="status-badge status-'+status.toLowerCase()+'">'+statusLabel(status)+'</span></td>'+
      '<td><button class="btn btn-sm btn-primary" onclick="openScoreEntry(\''+a.subjectId+'\',\''+a.classArmId+'\')">Enter Scores</button></td>'+
    '</tr>';
  }).join("");

  return ''+
  ''+
  (ladybirdDashboardWidgetVisible("TEACHER","workspace")?renderStaffWorkspace():"")+
  (ladybirdDashboardWidgetVisible("TEACHER","classes") ? formCards : '')+
  (ladybirdDashboardWidgetVisible("TEACHER","workload")?'<div class="card">'+
    '<div class="card-header"><h3>My Teaching Workload</h3></div>'+
    (subjectRows ? '<div class="table-wrap"><table class="data-table"><thead><tr><th>Subject</th><th>Class</th><th>Entered</th><th>Status</th><th></th></tr></thead><tbody>'+subjectRows+'</tbody></table></div>'
      : '<div class="empty-state"><h3>No subject assignments yet</h3><p>Ask your Admin to assign you to a subject and class for this session/term.</p></div>')+
  '</div>':"");
}

function statusLabel(s){
  var map = { PENDING:"Pending", UNASSIGNED:"Unassigned", DRAFT:"Draft", SUBMITTED:"Submitted", RETURNED:"Returned", FORM_APPROVED:"Form Approved",
              ADMIN_REVIEW:"Admin Review", APPROVED:"Approved", PUBLISHED:"Published", LOCKED:"Locked" };
  return map[s] || s;
}

function openScoreEntry(subjectId, classArmId){
  goto("score-entry", { subjectId: subjectId, classArmId: classArmId });
}
function openClassReview(classArmId){
  goto("form-review", { classArmId: classArmId });
}
function setFormReviewClass(classArmId){
  goto("form-review", { classArmId: classArmId });
}
/* ==========================================================================
   08 - STUDENTS: list, add/edit, bulk import, photo, movement, profile page
   ========================================================================== */

var REQUIRED_CORE_FIELDS = ["name","gender","dob","guardianPhone","address"];
var FIELD_LABELS = { name:"Full name", gender:"Gender", dob:"Date of birth", guardianPhone:"Parent/Guardian phone", address:"Address", photo:"Photo" };

/* Which classes show up in the Students list / Report Cards list for this
   person. Deliberately Form-Teacher-only (not subject-taught classes) - see
   canAccessClassArm's note for why. */
function accessibleClassArmIds(user){
  if (isWholeSchoolRole(user.role)) return state.classArms.map(function(c){return c.id;});
  return myFormClassArmIds(user.id);
}

function sortStudentsMaleFemaleAlphabetically(students){
  return (students||[]).slice().sort(function(a,b){
    function rank(g){
      var v = String(g||"").trim().toLowerCase();
      if (v==="male" || v==="m") return 0;
      if (v==="female" || v==="f") return 1;
      return 2;
    }
    var diff = rank(a.gender)-rank(b.gender);
    return diff || String(a.name||"").localeCompare(String(b.name||""), undefined, {sensitivity:"base"});
  });
}

function studentMissingFields(stu){
  var missing = [];
  REQUIRED_CORE_FIELDS.forEach(function(f){
    if (!stu[f] || String(stu[f]).trim()==="") missing.push(FIELD_LABELS[f]);
  });
  state.customFieldDefs.filter(function(cf){
    return cf.active && cf.required && (!cf.sectionIds || !cf.sectionIds.length || cf.sectionIds.indexOf(stu.sectionId)>-1);
  }).forEach(function(cf){
    if (!stu.customFields[cf.id] || String(stu.customFields[cf.id]).trim()==="") missing.push(cf.name);
  });
  return missing;
}

/* Keep a durable, readable record whenever a student enters a new session or
   changes class. Legacy history rows remain intact and are normalized only
   when displayed. A class change is deliberately not labelled a promotion:
   the school must decide whether it was promotion, transfer or repetition. */
function appendStudentEnrollmentEvent(stu, enrollment, options){
  options = options || {};
  var history = Array.isArray(stu.enrollmentHistory) ? stu.enrollmentHistory.slice() : [];
  var sessionId = enrollment.sessionId || state.currentSessionId || "";
  var previous = history.length ? history[history.length-1] : null;
  var moved = !!(previous && previous.classArmId!==enrollment.classArmId);
  var sameSessionEntry = history.some(function(item){
    return item && item.sessionId===sessionId && item.classArmId===enrollment.classArmId;
  });
  if (moved || !sameSessionEntry){
    var actor = state.currentUser || {};
    history.push({
      sessionId:sessionId,
      classArmId:enrollment.classArmId,
      sectionId:enrollment.sectionId,
      departmentId:enrollment.departmentId || null,
      transitionType:options.transitionType || (moved ? "CLASS_CHANGE" : (history.length ? "SESSION_ENROLLMENT" : "ADMISSION")),
      fromClassArmId:moved ? previous.classArmId : null,
      toClassArmId:enrollment.classArmId,
      at:Number(options.at || Date.now()),
      by:actor.id || null,
      byName:actor.name || actor.username || "",
      reason:String(options.reason || (moved ? "Class changed" : (history.length ? "New academic session" : "Initial admission")))
    });
  }
  stu.enrollmentHistory = history.slice(-100);
  return stu.enrollmentHistory;
}

function renderStudentsView(){
  var user = state.currentUser;
  var allowedIds = accessibleClassArmIds(user);
  var vp = state.viewParams || {};
  var filterSection = vp.filterSection || "";
  var filterClass = vp.filterClass || "";
  var filterStatus = vp.filterStatus || "";
  var filterReli = vp.filterReli || "";
  var search = vp.search || "";

  var arms = state.classArms.filter(function(c){ return c.active && allowedIds.indexOf(c.id)>-1; });
  var armsFiltered = arms.filter(function(c){ return !filterSection || c.sectionId===filterSection; });

  var students = state.students.filter(function(s){ return allowedIds.indexOf(s.classArmId)>-1; });
  if (filterSection) students = students.filter(function(s){return s.sectionId===filterSection;});
  if (filterClass) students = students.filter(function(s){return s.classArmId===filterClass;});
  if (filterStatus) students = students.filter(function(s){return s.status===filterStatus;});
  if (filterReli === "CRK") students = students.filter(function(s){return s.religiousTrack==="CRK";});
  if (filterReli === "ISLAMIC") students = students.filter(function(s){return s.religiousTrack!=="CRK";});
  if (search) {
    var q = search.toLowerCase();
    students = students.filter(function(s){ return s.name.toLowerCase().indexOf(q)>-1 || s.admissionNo.toLowerCase().indexOf(q)>-1; });
  }
  students = sortStudentsMaleFemaleAlphabetically(students);

  var sectionOptions = '<option value="">All Sections</option>' + state.sections.map(function(s){
    return '<option value="'+s.id+'"'+(filterSection===s.id?' selected':'')+'>'+escapeHtml(s.name)+'</option>';
  }).join("");
  var classOptions = '<option value="">All Classes</option>' + armsFiltered.map(function(c){
    return '<option value="'+c.id+'"'+(filterClass===c.id?' selected':'')+'>'+escapeHtml(c.name)+'</option>';
  }).join("");
  var statusOptions = ["Active","Inactive","Graduated","Transferred","Repeated"].map(function(s){
    return '<option value="'+s+'"'+(filterStatus===s?' selected':'')+'>'+s+'</option>';
  }).join("");

  var canAddAny = arms.some(function(c){ return isFormTeacherOf(user, c.id) || isWholeSchoolRole(user.role); });

  var rows = students.map(function(stu){
    var missing = studentMissingFields(stu);
    var ca = byId(state.classArms, stu.classArmId);
    var canEdit = isFormTeacherOf(user, stu.classArmId);
    var photoHtml = stu.photo ? '<img src="'+stu.photo+'" class="avatar-photo" data-pk="student_'+stu.id+'" decoding="async"/>' : '<div class="avatar-photo avatar-fallback" data-pk="student_'+stu.id+'">'+escapeHtml(stu.name[0])+'</div>';
    return '<tr>'+
      '<td>'+photoHtml+'</td>'+
      '<td><strong>'+escapeHtml(stu.name)+'</strong>'+(stu.religiousTrack==="CRK"?' <span class="chip">CRK</span>':'')+'<div class="muted small">'+escapeHtml(stu.admissionNo)+'</div></td>'+
      '<td>'+escapeHtml(stu.gender||"—")+'</td>'+
      '<td>'+escapeHtml(ca?ca.name:"—")+(stu.departmentId?'<div class="muted small">'+escapeHtml(departmentName(stu.departmentId))+'</div>':'')+'</td>'+
      '<td><span class="status-badge status-'+stu.status.toLowerCase()+'">'+stu.status+'</span></td>'+
      '<td>'+(missing.length===0 ? '<span class="chip chip-good">Complete</span>' : '<span class="chip chip-warn">'+missing.length+' field'+(missing.length>1?'s':'')+' missing</span>')+'</td>'+
      '<td class="actions-cell">'+
        '<button class="btn btn-sm btn-ghost" onclick="viewStudentProfile(\''+stu.id+'\')">View</button>'+
        (canGenerateParentRegistrationForm(user, stu.classArmId) ? '<button class="btn btn-sm btn-secondary" onclick="generateParentRegistrationForm(\''+stu.id+'\')">Parent Form</button>' : '')+
        (canEdit ? '<button class="btn btn-sm btn-ghost" onclick="openStudentForm(\''+stu.id+'\')">Edit</button>' : '')+
        (canEdit ? '<button class="btn btn-sm btn-ghost" style="color:#8E2A3B" onclick="deleteStudent(\''+stu.id+'\')">Delete</button>' : '')+
      '</td>'+
    '</tr>';
  }).join("");

  return ''+
  '<div class="page-header page-header-row">'+
    '<div><h2>Students</h2><p>'+students.length+' student'+(students.length===1?'':'s')+' visible to you</p></div>'+
    (canAddAny ? '<div class="page-header-actions">'+
      '<button class="btn btn-secondary" onclick="openBulkImport()">Import / Bulk Add</button>'+
      '<button class="btn btn-primary" onclick="openStudentForm(null)">'+ICONS("plus")+' Add Student</button>'+
    '</div>' : '')+
  '</div>'+
  '<div class="filter-bar">'+
    '<select onchange="updateStudentFilter(\'filterSection\', this.value)">'+sectionOptions+'</select>'+
    '<select onchange="updateStudentFilter(\'filterClass\', this.value)">'+classOptions+'</select>'+
    '<select onchange="updateStudentFilter(\'filterStatus\', this.value)">'+'<option value="">All Statuses</option>'+statusOptions+'</select>'+
    '<select onchange="updateStudentFilter(\'filterReli\', this.value)"><option value="">All Religion Groups</option><option value="CRK"'+(filterReli==="CRK"?' selected':'')+'>CRK students only</option><option value="ISLAMIC"'+(filterReli==="ISLAMIC"?' selected':'')+'>Islamic Studies students only</option></select>'+
    '<input type="search" placeholder="Search name or admission no." value="'+escapeHtml(search)+'" oninput="updateStudentFilter(\'search\', this.value)"/>'+
  '</div>'+
  '<div class="card">'+
    (students.length ? '<div class="table-wrap"><table class="data-table"><thead><tr><th>Photo</th><th>Name</th><th>Gender</th><th>Class</th><th>Status</th><th>Profile</th><th></th></tr></thead><tbody>'+rows+'</tbody></table></div>'
     : '<div class="empty-state"><h3>No students found</h3><p>Try adjusting your filters, or add a new student.</p></div>')+
  '</div>';
}

function updateStudentFilter(key, value){
  state.viewParams = state.viewParams || {};
  state.viewParams[key] = value;
  renderApp();
}

function viewStudentProfile(id){ goto("student-profile", { studentId: id }); }

function deleteStudent(studentId){
  var user = state.currentUser;
  var stu = byId(state.students, studentId);
  if (!stu) return;
  assertPermission(isFormTeacherOf(user, stu.classArmId), "You can only delete students in your assigned class.");
  if (!window.confirm("Permanently delete "+stu.name+"? This removes their profile and all recorded scores/comments. This cannot be undone.")) return;
  if (!window.confirm("Are you absolutely sure? Historical results for this student will be lost.")) return;

  state.students = state.students.filter(function(s){ return s.id !== studentId; });
  state.scores = state.scores.filter(function(s){ return s.studentId !== studentId; });
  Object.keys(state.studentComments).forEach(function(k){ if (k.indexOf(studentId+"::")===0) delete state.studentComments[k]; });
  Object.keys(state.domainScores).forEach(function(k){ if (k.indexOf(studentId+"::")===0) delete state.domainScores[k]; });
  Object.keys(state.attendance).forEach(function(k){ if (k.indexOf(studentId+"::")===0) delete state.attendance[k]; });

  addAudit(state, "Student deleted", stu.name);
  toast("Student deleted.");
  if (state.view==="student-profile") goto("students");
  else { scheduleSave(); renderApp(); }
}

/* ---------- Add / Edit student modal ---------- */
function openStudentForm(studentId){
  var user = state.currentUser;
  var stu = studentId ? byId(state.students, studentId) : null;
  if (stu){ assertPermission(isFormTeacherOf(user, stu.classArmId), "You can only edit students in your assigned class."); }

  var allowedIds = accessibleClassArmIds(user);
  var myArms = state.classArms.filter(function(c){ return c.active && (isWholeSchoolRole(user.role) || myFormClassArmIds(user.id).indexOf(c.id)>-1); });
  var classArmId = stu ? stu.classArmId : (myArms[0] ? myArms[0].id : "");
  var section = byId(state.classArms, classArmId) ? byId(state.classArms, classArmId).sectionId : "";

  var classOptions = myArms.map(function(c){
    return '<option value="'+c.id+'" data-section="'+c.sectionId+'"'+(c.id===classArmId?' selected':'')+'>'+escapeHtml(c.name)+' ('+sectionName(c.sectionId)+')</option>';
  }).join("");

  var deptOptions = renderDeptOptionsFor(section, stu ? stu.departmentId : null);

  var html = ''+
  '<div class="modal-header"><h3>'+(stu?"Edit Student":"Add Student")+'</h3><button class="icon-btn" onclick="closeModal()">'+ICONS("x")+'</button></div>'+
  '<div class="modal-body">'+
    '<div class="photo-uploader">'+
      '<div class="photo-preview" id="photo-preview">'+(stu&&stu.photo?'<img src="'+stu.photo+'"/>':'<span>'+ICONS("camera")+'</span>')+'</div>'+
      '<input type="file" accept="image/*" id="photo-input" style="display:none" onchange="handlePhotoSelect(event)"/>'+
      '<div class="photo-actions">'+
        '<button type="button" class="btn btn-sm btn-secondary" onclick="document.getElementById(\'photo-input\').click()">Upload Photo</button>'+
        (stu&&stu.photo?'<button type="button" class="btn btn-sm btn-ghost" onclick="clearPhotoPreview()">Remove</button>':'')+
      '</div>'+
    '</div>'+
    '<div class="form-grid">'+
      '<div><label class="field-label">Full Name *</label><input class="field-input" id="f-name" value="'+escapeHtml(stu?stu.name:'')+'"/></div>'+
      '<div><label class="field-label">Admission No.</label><input class="field-input" id="f-adm" value="'+escapeHtml(stu?stu.admissionNo:'')+'"'+(stu?'':' placeholder="Assigning…"')+'/></div>'+
      '<div><label class="field-label">Gender *</label><select class="field-input" id="f-gender">'+
        '<option value="">Select</option><option value="Male"'+(stu&&stu.gender==="Male"?' selected':'')+'>Male</option><option value="Female"'+(stu&&stu.gender==="Female"?' selected':'')+'>Female</option></select></div>'+
      '<div><label class="field-label">Date of Birth *</label><input type="date" class="field-input" id="f-dob" value="'+(stu?stu.dob:'')+'"/></div>'+
      '<div><label class="field-label">Class / Arm *</label><select class="field-input" id="f-classarm" onchange="onFormClassChange(this.value)">'+classOptions+'</select></div>'+
      '<div id="f-dept-wrap">'+deptOptions+'</div>'+
      '<div><label class="field-label">Religious Studies</label><select class="field-input" id="f-reli">'+
        '<option value=""'+((!stu||stu.religiousTrack!=="CRK")?' selected':'')+'>Islamic Studies (default)</option>'+
        '<option value="CRK"'+((stu&&stu.religiousTrack==="CRK")?' selected':'')+'>CRK (Christian Religious Knowledge)</option>'+
      '</select></div>'+
      '<div><label class="field-label">Parent/Guardian Phone *</label><input class="field-input" id="f-phone" value="'+escapeHtml(stu?stu.guardianPhone:'')+'"/></div>'+
      '<div><label class="field-label">Status</label><select class="field-input" id="f-status">'+
        ["Active","Inactive","Graduated","Transferred","Repeated"].map(function(s){return '<option value="'+s+'"'+(stu&&stu.status===s?' selected':(!stu&&s==="Active"?' selected':''))+'>'+s+'</option>';}).join("")+
      '</select></div>'+
      (stu ? '<div><label class="field-label">Class change type</label><select class="field-input" id="f-transition-type"><option value="CLASS_CHANGE">General class change</option><option value="PROMOTION">Promotion</option><option value="TRANSFER">Transfer</option><option value="REPETITION">Repetition</option><option value="CORRECTION">Record correction</option></select></div>' : '')+
      '<div class="span-2"><label class="field-label">Address *</label><input class="field-input" id="f-address" value="'+escapeHtml(stu?stu.address:'')+'"/></div>'+
    '</div>'+
    '<div id="f-subjects-wrap">'+renderSubjectChecklistFor(section, stu?stu.departmentId:null, stu?stu.subjectIds:undefined)+'</div>'+
  '</div>'+
  '<div class="modal-footer">'+
    '<button class="btn btn-ghost" onclick="closeModal()">Cancel</button>'+
    '<button class="btn btn-primary" onclick="saveStudentForm('+(stu?"'"+stu.id+"'":"null")+')">Save</button>'+
  '</div>';
  openModal(html, {wide:true});
  if (!stu) prefillAdmissionNo();
}

function renderDeptOptionsFor(sectionId, selectedDeptId){
  var depts = state.departments.filter(function(d){ return d.active && d.sectionId===sectionId; });
  if (!depts.length) return "";
  return '<div><label class="field-label">Department / Category</label><select class="field-input" id="f-dept" onchange="onFormDeptChange(this.value)">'+
    '<option value="">None</option>'+
    depts.map(function(d){ return '<option value="'+d.id+'"'+(d.id===selectedDeptId?' selected':'')+'>'+escapeHtml(d.name)+'</option>'; }).join("")+
    '</select></div>';
}

/* Checklist of department-restricted subjects a student can individually
   take/not-take - lets a Form Teacher fine-tune beyond just "Department"
   (e.g. a Science student who also takes Government, or skips Chemistry).
   Compulsory/general subjects (no department restriction) aren't shown here
   since they always apply to everyone automatically. */
function renderSubjectChecklistFor(sectionId, deptId, explicitSubjectIds){
  var deptSubjects = state.subjects.filter(function(su){
    return su.active && su.sectionIds.indexOf(sectionId)>-1 && su.departmentIds && su.departmentIds.length;
  });
  if (!deptSubjects.length) return "";
  var byDept = {};
  deptSubjects.forEach(function(su){
    su.departmentIds.forEach(function(dId){
      if (!byDept[dId]) byDept[dId] = [];
      byDept[dId].push(su);
    });
  });
  var groupsHtml = Object.keys(byDept).map(function(dId){
    var dept = byId(state.departments, dId);
    var checks = byDept[dId].map(function(su){
      var checked = explicitSubjectIds !== undefined && explicitSubjectIds !== null
        ? explicitSubjectIds.indexOf(su.id) > -1
        : (deptId === dId);
      return '<label class="check-chip"><input type="checkbox" class="stu-subject-check" value="'+su.id+'" '+(checked?'checked':'')+'/> '+escapeHtml(su.name)+'</label>';
    }).join("");
    return '<div><span class="muted small">'+escapeHtml(dept?dept.name:"")+'</span><div class="check-chip-group">'+checks+'</div></div>';
  }).join("");
  return '<label class="field-label" style="margin-top:14px">Individual Subjects (fine-tune beyond Department - useful for mixed classes)</label>'+groupsHtml;
}

/* ---------- admission numbers (UPGRADE D7) ---------- */
function admissionNoTaken(no, exceptId){
  var n = String(no||"").trim().toUpperCase();
  if (!n) return false;
  return state.students.some(function(s){ return s.id!==exceptId && String(s.admissionNo||"").trim().toUpperCase()===n; });
}
/* The old random format - used ONLY when the server cannot issue a number (offline, or numbering not set up yet). */
function legacyAdmissionNo(){
  for (var i=0;i<60;i++){ var c = "LB/"+Math.floor(1000+Math.random()*9000); if (!admissionNoTaken(c)) return c; }
  return "LB/"+Date.now().toString().slice(-7);
}
function prefillAdmissionNo(){
  apiNextAdmissionNos(1).then(function(res){
    var f = el("f-adm");
    if (!f || f.value) return;                       // form was closed, or the person already typed a number
    f.value = (res.ok && res.numbers && res.numbers[0]) ? res.numbers[0] : legacyAdmissionNo();
  });
}

function onFormClassChange(classArmId){
  var ca = byId(state.classArms, classArmId);
  el("f-dept-wrap").innerHTML = renderDeptOptionsFor(ca.sectionId, null);
  el("f-subjects-wrap").innerHTML = renderSubjectChecklistFor(ca.sectionId, null, undefined);
}
function onFormDeptChange(deptId){
  var classArmId = el("f-classarm").value;
  var ca = byId(state.classArms, classArmId);
  el("f-subjects-wrap").innerHTML = renderSubjectChecklistFor(ca.sectionId, deptId, undefined);
}

var _pendingPhotoDataUrl = null;
function handlePhotoSelect(e){
  var file = e.target.files[0];
  if (!file) return;
  if (!file.type.match(/^image\//)){ toast("Please select an image file.", "error"); return; }
  if (file.size > 3*1024*1024){ toast("Image is too large (max 3MB).", "error"); return; }
  var reader = new FileReader();
  reader.onload = function(){
    compressImage(reader.result, 300, function(compressed){
      _pendingPhotoDataUrl = compressed;
      el("photo-preview").innerHTML = '<img src="'+compressed+'"/>';
    });
  };
  reader.readAsDataURL(file);
}
function clearPhotoPreview(){
  _pendingPhotoDataUrl = "REMOVE";
  el("photo-preview").innerHTML = '<span>'+ICONS("camera")+'</span>';
}
function compressImage(dataUrl, maxDim, cb){
  var img = new Image();
  img.onload = function(){
    var scale = Math.min(1, maxDim / Math.max(img.width, img.height));
    var canvas = document.createElement("canvas");
    canvas.width = Math.round(img.width*scale); canvas.height = Math.round(img.height*scale);
    var ctx = canvas.getContext("2d");
    // Fill white first: JPEG has no transparency, so any transparent pixels
    // (common in signature/logo scans) would otherwise flatten to BLACK.
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    cb(canvas.toDataURL("image/jpeg", 0.82));
  };
  img.src = dataUrl;
}

function saveStudentForm(studentId){
  var user = state.currentUser;
  var name = el("f-name").value.trim();
  if (!name){ toast("Full name is required.", "error"); return; }
  var classArmId = el("f-classarm").value;
  if (!classArmId){ toast("Please select a class.", "error"); return; }
  assertPermission(isFormTeacherOf(user, classArmId), "You can only add/edit students in your assigned class.");
  var ca = byId(state.classArms, classArmId);
  var deptEl = el("f-dept");

  var data = {
    name: name,
    admissionNo: el("f-adm").value.trim(),
    gender: el("f-gender").value,
    dob: el("f-dob").value,
    classArmId: classArmId,
    sectionId: ca.sectionId,
    departmentId: deptEl ? (deptEl.value||null) : null,
    religiousTrack: el("f-reli") ? el("f-reli").value : "",
    guardianPhone: el("f-phone").value.trim(),
    address: el("f-address").value.trim(),
    status: el("f-status").value
  };
  if (!studentId && !data.admissionNo) data.admissionNo = legacyAdmissionNo();   // never create a student without a number
  if (admissionNoTaken(data.admissionNo, studentId)){ toast("That admission number is already used by another student.", "error"); return; }
  var subjectChecks = qsa(".stu-subject-check");
  if (subjectChecks.length){
    data.subjectIds = subjectChecks.filter(function(c){return c.checked;}).map(function(c){return c.value;});
  }

  if (studentId){
    var stu = byId(state.students, studentId);
    var previousClassArmId = stu.classArmId;
    Object.assign(stu, data);
    var transitionTypeField = el("f-transition-type");
    appendStudentEnrollmentEvent(stu, { sessionId:state.currentSessionId, classArmId:classArmId, sectionId:ca.sectionId, departmentId:data.departmentId }, {
      transitionType:previousClassArmId!==classArmId && transitionTypeField ? transitionTypeField.value : undefined,
      reason:previousClassArmId!==classArmId && transitionTypeField ? transitionTypeField.options[transitionTypeField.selectedIndex].text : undefined
    });
    if (_pendingPhotoDataUrl==="REMOVE"){ stu.photo=""; }
    else if (_pendingPhotoDataUrl){ stu.photo = _pendingPhotoDataUrl; }
    if (previousClassArmId !== classArmId){
      addAudit(state, "Student moved", stu.name+" -> "+ca.name);
    }
    addAudit(state, "Student edited", stu.name);
    toast("Student updated.");
  } else {
    var newStu = Object.assign({
      id: uid("stu"), customFields:{}, createdAt: Date.now(),
      enrollmentHistory: []
    }, data);
    appendStudentEnrollmentEvent(newStu, { sessionId:state.currentSessionId, classArmId:classArmId, sectionId:ca.sectionId, departmentId:data.departmentId });
    if (_pendingPhotoDataUrl && _pendingPhotoDataUrl!=="REMOVE") newStu.photo = _pendingPhotoDataUrl; else newStu.photo="";
    state.students.push(newStu);
    addAudit(state, "Student created", newStu.name);
    toast("Student added.");
  }
  _pendingPhotoDataUrl = null;
  closeModal();
  scheduleSave();
  renderApp();
}

/* ---------- Bulk import ---------- */
function openBulkImport(){
  var user = state.currentUser;
  var myArms = state.classArms.filter(function(c){ return c.active && (isWholeSchoolRole(user.role) || myFormClassArmIds(user.id).indexOf(c.id)>-1); });
  var classOptions = myArms.map(function(c){ return '<option value="'+c.id+'">'+escapeHtml(c.name)+'</option>'; }).join("");
  var html = ''+
  '<div class="modal-header"><h3>Bulk Add Students</h3><button class="icon-btn" onclick="closeModal()">'+ICONS("x")+'</button></div>'+
  '<div class="modal-body">'+
    '<label class="field-label">Target Class</label>'+
    '<select class="field-input" id="bulk-classarm">'+classOptions+'</select>'+
    '<label class="field-label" style="margin-top:12px">Paste rows (one student per line)</label>'+
    '<p class="muted small">Format: Full Name | Gender | Date of Birth (YYYY-MM-DD) | Parent Phone | Address</p>'+
    '<textarea class="field-input" id="bulk-text" rows="8" placeholder="Ahmad Musa | Male | 2013-04-12 | 0803 000 1111 | 12 Palm Street'+"\n"+'Aisha Ali | Female | 2013-05-01 | 0803 111 2222 | 4 Zoo Road"></textarea>'+
    '<div id="bulk-preview"></div>'+
  '</div>'+
  '<div class="modal-footer">'+
    '<button class="btn btn-ghost" onclick="closeModal()">Cancel</button>'+
    '<button class="btn btn-secondary" onclick="previewBulkImport()">Preview</button>'+
    '<button class="btn btn-primary" id="bulk-confirm" style="display:none" onclick="confirmBulkImport()">Import Valid Rows</button>'+
  '</div>';
  openModal(html);
}

var _bulkParsedRows = [];
function previewBulkImport(){
  var text = el("bulk-text").value.trim();
  var lines = text.split("\n").map(function(l){return l.trim();}).filter(Boolean);
  _bulkParsedRows = lines.map(function(line){
    var parts = line.split("|").map(function(p){return p.trim();});
    var row = { name:parts[0]||"", gender:parts[1]||"", dob:parts[2]||"", guardianPhone:parts[3]||"", address:parts[4]||"" };
    var errors = [];
    if (!row.name) errors.push("Missing name");
    if (row.gender && ["Male","Female"].indexOf(row.gender)===-1) errors.push("Gender must be Male or Female");
    row.errors = errors;
    return row;
  });
  var rowsHtml = _bulkParsedRows.map(function(r,i){
    var ok = r.errors.length===0;
    return '<tr class="'+(ok?'':'row-error')+'"><td>'+(i+1)+'</td><td>'+escapeHtml(r.name)+'</td><td>'+escapeHtml(r.gender)+'</td><td>'+escapeHtml(r.dob)+'</td><td>'+escapeHtml(r.guardianPhone)+'</td>'+
      '<td>'+(ok?'<span class="chip chip-good">Valid</span>':'<span class="chip chip-error">'+escapeHtml(r.errors.join(", "))+'</span>')+'</td></tr>';
  }).join("");
  var validCount = _bulkParsedRows.filter(function(r){return r.errors.length===0;}).length;
  el("bulk-preview").innerHTML = '<div class="table-wrap" style="margin-top:12px"><table class="data-table"><thead><tr><th>#</th><th>Name</th><th>Gender</th><th>DOB</th><th>Phone</th><th>Status</th></tr></thead><tbody>'+rowsHtml+'</tbody></table></div>'+
    '<p class="muted small">'+validCount+' of '+_bulkParsedRows.length+' rows are valid and will be imported.</p>';
  if (validCount>0) el("bulk-confirm").style.display = "inline-flex";
}

function confirmBulkImport(){
  var classArmId = el("bulk-classarm").value;
  assertPermission(isFormTeacherOf(state.currentUser, classArmId), "You can only add students to your assigned class.");
  var ca = byId(state.classArms, classArmId);
  var validRows = _bulkParsedRows.filter(function(r){return r.errors.length===0;});
  if (!validRows.length) return;
  var btn = el("bulk-confirm"); if (btn) btn.disabled = true;   // no double-clicks while numbers are being reserved
  // Reserve one block of sequential numbers for the whole import (falls back to the old style if the server can't).
  apiNextAdmissionNos(validRows.length).then(function(res){
    var nums = (res.ok && res.numbers && res.numbers.length===validRows.length) ? res.numbers : null;
    finishBulkImport(validRows, nums, classArmId, ca);
  });
}
function finishBulkImport(validRows, nums, classArmId, ca){
  var count = 0;
  validRows.forEach(function(r, i){
    var importedStudent = {
      id: uid("stu"), admissionNo: nums ? nums[i] : legacyAdmissionNo(),
      name:r.name, gender:r.gender, dob:r.dob, photo:"",
      sectionId: ca.sectionId, classArmId: classArmId, departmentId:null,
      status:"Active", guardianPhone:r.guardianPhone, address:r.address, customFields:{},
      enrollmentHistory:[], createdAt: Date.now()
    };
    appendStudentEnrollmentEvent(importedStudent, { sessionId:state.currentSessionId, classArmId:classArmId, sectionId:ca.sectionId, departmentId:null });
    state.students.push(importedStudent);
    count++;
  });
  addAudit(state, "Bulk student import", count+" students into "+ca.name);
  toast(count+" students imported.");
  closeModal(); scheduleSave(); renderApp();
}

/* ---------- Student profile / academic history page ---------- */
function canGenerateParentRegistrationForm(user, classArmId){
  return ["ADMIN","SUPER_ADMIN"].indexOf(user.role)>-1 || isFormTeacherOf(user, classArmId);
}
function generateParentRegistrationForm(studentId){
  var user = state.currentUser;
  var stu = byId(state.students, studentId);
  if (!stu) { toast("Student record not found.", "error"); return; }
  assertPermission(canAccessClassArm(user, stu.classArmId), "You cannot access this student's records.");
  if (!canGenerateParentRegistrationForm(user, stu.classArmId)) {
    toast("Only Admin and the assigned Form Teacher can generate this form.", "error"); return;
  }
  var school = state.school || {};
  var ca = byId(state.classArms, stu.classArmId);
  var logo = school.logo ? '<img src="'+school.logo+'" style="width:76px;height:76px;object-fit:contain"/>' : '';
  var photo = stu.photo ? '<img src="'+stu.photo+'" style="width:112px;height:132px;object-fit:cover;border:1px solid #cbd5e1;border-radius:8px"/>' : '<div style="width:112px;height:132px;border:1px dashed #94a3b8;border-radius:8px;display:grid;place-items:center;color:#64748b">Student Photo</div>';
  var fields = [
    ["Student Full Name",stu.name],["Admission Number",stu.admissionNo],["Class / Arm",ca?ca.name:"—"],
    ["Section",sectionName(stu.sectionId)],["Department",stu.departmentId?departmentName(stu.departmentId):"—"],
    ["Gender",stu.gender],["Date of Birth",stu.dob],["Religious Studies",stu.religiousTrack||"—"],
    ["Parent / Guardian Phone",stu.guardianPhone],["Home Address",stu.address]
  ];
  var rows = fields.map(function(x){return '<tr><th>'+escapeHtml(x[0])+'</th><td>'+escapeHtml(x[1]||"—")+'</td></tr>';}).join("");
  var custom = Object.keys(stu.customFields||{}).map(function(id){
    var def=byId(state.customFieldDefs,id); return def?'<tr><th>'+escapeHtml(def.name)+'</th><td>'+escapeHtml(stu.customFields[id]||"—")+'</td></tr>':"";
  }).join("");
  var doc = '<!doctype html><html><head><meta charset="utf-8"><title>Parent Registration Form - '+escapeHtml(stu.name)+'</title><style>'+
    '@page{size:A4;margin:14mm}*{box-sizing:border-box}body{font-family:Arial,sans-serif;color:#17243b;margin:0;font-size:12px}.head{display:flex;align-items:center;gap:16px;border-bottom:3px solid #c39a45;padding-bottom:12px}.head h1{margin:0;color:#142b4a;font-size:21px}.muted{color:#64748b;margin:5px 0}.title{text-align:center;margin:18px 0 12px;color:#142b4a;font-size:17px;text-transform:uppercase;letter-spacing:.7px}.student{display:flex;justify-content:space-between;gap:18px;margin:12px 0}table{width:100%;border-collapse:collapse}th,td{border:1px solid #cbd5e1;padding:8px;text-align:left}th{width:34%;background:#f1f5f9;color:#243b5a}.section{font-weight:bold;color:#142b4a;margin:16px 0 7px;border-bottom:1px solid #c39a45;padding-bottom:5px}.declaration{line-height:1.65;margin-top:14px}.signatures{display:grid;grid-template-columns:1fr 1fr;gap:35px;margin-top:42px}.signatures div{border-top:1px solid #334155;padding-top:7px;text-align:center}.foot{margin-top:20px;border-top:1px solid #cbd5e1;padding-top:7px;color:#64748b;font-size:10px}@media print{button{display:none}}</style></head><body>'+
    '<div class="head">'+logo+'<div><h1>'+escapeHtml(school.name||"School Name")+'</h1><p class="muted">'+escapeHtml(school.motto||"")+'</p><p class="muted">'+escapeHtml(school.address||"")+'</p><p class="muted">'+escapeHtml(school.phone||"")+(school.email?" · "+escapeHtml(school.email):"")+'</p></div></div>'+
    '<h2 class="title">Student Registration & Parent Information Form</h2><div class="student"><div style="flex:1"><div class="section">Student Details</div><table>'+rows+custom+'</table></div>'+photo+'</div>'+
    '<div class="section">Parent / Guardian Confirmation</div><p class="declaration">I confirm that the information supplied above is correct and complete. I agree to provide the school with updated contact details and to support the student in complying with the school rules, attendance requirements and academic expectations.</p>'+
    '<table><tr><th>Parent / Guardian Full Name</th><td style="height:34px"></td></tr><tr><th>Relationship to Student</th><td></td></tr><tr><th>Alternative Phone Number</th><td></td></tr><tr><th>Parent Email (optional)</th><td></td></tr></table>'+
    '<div class="signatures"><div>Parent / Guardian Signature & Date</div><div>School Official / Form Teacher & Date</div></div>'+
    '<div class="foot">'+escapeHtml(school.website||"")+' · Generated from the school student management system.</div>'+
    '<script>window.addEventListener("load",function(){setTimeout(function(){window.focus();window.print();},400)});</script></body></html>';
  var win = window.open("", "_blank");
  if (!win) { toast("Allow pop-ups to generate the printable form.", "error"); return; }
  win.document.open(); win.document.write(doc); win.document.close();
}

function renderStudentProfile(){
  var user = state.currentUser;
  var stu = byId(state.students, (state.viewParams||{}).studentId);
  if (!stu) return '<div class="empty-state"><h3>Student not found</h3></div>';
  assertPermission(canAccessClassArm(user, stu.classArmId), "You cannot view students outside your assigned classes.");

  var missing = studentMissingFields(stu);
  var ca = byId(state.classArms, stu.classArmId);
  var enrollmentHistory = Array.isArray(stu.enrollmentHistory) ? stu.enrollmentHistory : [];
  var historyRows = enrollmentHistory.slice().reverse().map(function(h){
    var hca = byId(state.classArms, h.classArmId);
    var from = h.fromClassArmId ? (byId(state.classArms,h.fromClassArmId)||{}).name : "";
    var transition = h.transitionType || (h.fromClassArmId ? "CLASS_CHANGE" : "ENROLLMENT");
    var actor = h.byName || (h.by && (byId(state.users,h.by)||{}).name) || "—";
    var date = h.at ? new Date(h.at).toLocaleDateString() : "—";
    return '<tr><td>'+escapeHtml(sessionName(h.sessionId))+'</td><td>'+escapeHtml(transition.replace(/_/g," "))+'</td><td>'+escapeHtml(from||"—")+' → '+escapeHtml(hca?hca.name:"—")+'</td><td>'+escapeHtml(sectionName(h.sectionId))+'</td><td>'+escapeHtml(departmentName(h.departmentId))+'</td><td>'+escapeHtml(date)+'</td><td>'+escapeHtml(actor)+'</td><td>'+escapeHtml(h.reason||"—")+'</td></tr>';
  }).join("");

  var termResultsHtml = state.terms.slice().sort(function(a,b){
    var ai=(state.sessions||[]).findIndex(function(x){return x.id===a.sessionId;});
    var bi=(state.sessions||[]).findIndex(function(x){return x.id===b.sessionId;});
    return ai===bi ? a.order-b.order : ai-bi;
  }).map(function(t){
    var historicalScore = (state.scores||[]).find(function(x){return x.studentId===stu.id && x.termId===t.id && (!x.sessionId || x.sessionId===t.sessionId);});
    var history = (stu.enrollmentHistory||[]).filter(function(x){return x.sessionId===t.sessionId;})[0];
    var resultClassArmId = historicalScore && historicalScore.classArmId || (history && history.classArmId) || stu.classArmId;
    var overall = computeStudentOverall(stu.id, resultClassArmId, t.sessionId, t.id);
    var rows = overall.subjectRows.map(function(r){
      var display = r.calc.hasAbsent ? "ABSENT" : r.calc.hasExcused ? "EXCUSED" : (r.calc.isComplete ? r.calc.total : "—");
      return '<tr><td>'+escapeHtml(r.subject.name)+'</td><td>'+display+'</td><td>'+r.grade+'</td></tr>';
    }).join("");
    return '<div class="card">'+
      '<div class="card-header"><h3>'+escapeHtml(sessionName(t.sessionId))+' · '+escapeHtml(t.name)+'</h3>'+(overall.average!==null?'<span class="chip chip-good">Average: '+overall.average+'%</span>':'<span class="chip">Incomplete</span>')+'</div>'+
      (rows ? '<div class="table-wrap"><table class="data-table"><thead><tr><th>Subject</th><th>Score</th><th>Grade</th></tr></thead><tbody>'+rows+'</tbody></table></div>' : '<div class="empty-inline">No scores recorded.</div>')+
    '</div>';
  }).join("");

  var canEdit = isFormTeacherOf(user, stu.classArmId);
  var photoHtml = stu.photo ? '<img src="'+stu.photo+'" class="profile-photo" data-pk="student_'+stu.id+'" decoding="async"/>' : '<div class="profile-photo avatar-fallback" data-pk="student_'+stu.id+'">'+escapeHtml(stu.name[0])+'</div>';

  return ''+
  '<button class="btn btn-ghost btn-sm" onclick="goto(\'students\')">&larr; Back to Students</button>'+
  '<div class="page-header page-header-row">'+
    '<div class="profile-header">'+photoHtml+
      '<div><h2>'+escapeHtml(stu.name)+'</h2><p>'+escapeHtml(stu.admissionNo)+' &middot; '+escapeHtml(ca?ca.name:"")+(stu.departmentId?' · '+escapeHtml(departmentName(stu.departmentId)):'')+'</p>'+
      '<span class="status-badge status-'+stu.status.toLowerCase()+'">'+stu.status+'</span></div>'+
    '</div>'+
    (canEdit ? '<button class="btn btn-primary" onclick="openStudentForm(\''+stu.id+'\')">Edit Profile</button>' : '')+
    (canEdit ? '<button class="btn btn-ghost" style="color:#8E2A3B" onclick="deleteStudent(\''+stu.id+'\')">Delete Student</button>' : '')+
    (canGenerateParentRegistrationForm(user, stu.classArmId) ? '<button class="btn btn-secondary" onclick="generateParentRegistrationForm(\''+stu.id+'\')">Parent Registration Form · PDF</button>' : '')+
  '</div>'+
  (missing.length ? '<div class="banner banner-warn">Profile incomplete — missing: '+missing.join(", ")+'</div>' : '')+
  '<div class="grid-2">'+
    '<div class="card">'+
      '<div class="card-header"><h3>Basic Information</h3></div>'+
      '<div class="detail-list">'+
        '<div><span>Gender</span><strong>'+escapeHtml(stu.gender||"—")+'</strong></div>'+
        '<div><span>Date of Birth</span><strong>'+escapeHtml(stu.dob||"—")+'</strong></div>'+
        '<div><span>Parent/Guardian Phone</span><strong>'+escapeHtml(stu.guardianPhone||"—")+'</strong></div>'+
        '<div><span>Address</span><strong>'+escapeHtml(stu.address||"—")+'</strong></div>'+
      '</div>'+
    '</div>'+
    '<div class="card">'+
      '<div class="card-header"><h3>Academic History</h3></div>'+
      (historyRows ? '<div class="table-wrap"><table class="data-table"><thead><tr><th>Session</th><th>Transition</th><th>From → To</th><th>Section</th><th>Department</th><th>Date</th><th>Recorded by</th><th>Reason</th></tr></thead><tbody>'+historyRows+'</tbody></table></div>' : '<div class="empty-inline">No history yet.</div>')+
    '</div>'+
  '</div>'+
  '<h3 class="section-title">Results — '+escapeHtml(sessionName(state.currentSessionId))+'</h3>'+
  termResultsHtml;
}
/* ==========================================================================
   09 - TEACHERS + ASSIGNMENTS
   ========================================================================== */

function renderTeachersView(){
  var user = state.currentUser;
  assertPermission(isWholeSchoolRole(user.role), "Only Admin/Principal can manage teachers.");
  var tab = (state.viewParams||{}).tab || "list";

  var tabs = [["list","Teachers"],["subject-assign","Subject Assignments"],["form-assign","Form Teacher Assignments"]];
  var tabHtml = tabs.map(function(t){
    return '<button class="tab-btn'+(tab===t[0]?' active':'')+'" onclick="switchTeacherTab(\''+t[0]+'\')">'+t[1]+'</button>';
  }).join("");

  var body = tab==="list" ? renderTeacherList() : tab==="subject-assign" ? renderSubjectAssignments() : renderFormAssignments();

  return '<div class="page-header"><h2>Teachers &amp; Assignments</h2><p>Manage teacher accounts and their class/subject assignments.</p></div>'+
    '<div class="tab-bar">'+tabHtml+'</div>'+ body;
}
function switchTeacherTab(t){ goto("teachers",{ tab: t }); }
function filterTeacherStatus(value){ state.viewParams = Object.assign({},state.viewParams||{},{teacherStatusFilter:value}); renderApp(); }
function filterAssignmentSession(value){
  var terms=state.terms.filter(function(t){return value==="all" || t.sessionId===value;});
  state.viewParams=Object.assign({},state.viewParams||{},{assignmentSessionId:value,assignmentTermId:value==="all"?"all":(terms.length?terms[0].id:"all")});
  renderApp();
}
function filterAssignmentTerm(value){ state.viewParams=Object.assign({},state.viewParams||{},{assignmentTermId:value}); renderApp(); }
function previousAssignmentTerm(sessionId,termId){
  var terms=state.terms.filter(function(t){return t.sessionId===sessionId;});
  var index=terms.findIndex(function(t){return t.id===termId;});
  return index>0?terms[index-1]:null;
}
function openTeacherProfile(teacherId){
  var t=byId(state.users,teacherId); if(!t) return;
  var subjects=state.teacherAssignments.filter(function(a){return a.teacherId===teacherId;});
  var forms=state.formTeacherAssignments.filter(function(a){return a.teacherId===teacherId;});
  var activeSubjects=subjects.filter(function(a){return a.active && a.sessionId===state.currentSessionId && a.termId===state.currentTermId;});
  var activeClasses=new Set(activeSubjects.map(function(a){return a.classArmId;})).size;
  var activeForms=forms.filter(function(a){return a.active && a.sessionId===state.currentSessionId;}).length;
  var rows=subjects.map(function(a){return '<tr><td>'+escapeHtml(subjectName(a.subjectId))+'</td><td>'+escapeHtml(classArmName(a.classArmId))+'</td><td>'+escapeHtml(sessionName(a.sessionId)||"Legacy")+'</td><td>'+escapeHtml(termName(a.termId)||"—")+'</td><td>'+(a.active?'Active':'Historical')+'</td></tr>';}).join("");
  var formRows=forms.map(function(a){return '<tr><td>'+escapeHtml(classArmName(a.classArmId))+'</td><td>'+escapeHtml(sessionName(a.sessionId)||"Legacy")+'</td><td>'+(a.active?'Active':'Historical')+'</td></tr>';}).join("");
  var html='<div class="modal-header"><h3>'+escapeHtml(t.name)+' — Teacher Profile</h3><button class="icon-btn" onclick="closeModal()">'+ICONS("x")+'</button></div>'+
    '<div class="modal-body"><p><strong>Username:</strong> '+escapeHtml(t.username)+' · <strong>Status:</strong> '+(t.active!==false?'Active':'Inactive')+'</p><div class="stats-grid"><div><strong>'+activeSubjects.length+'</strong><span>Active subject assignments</span></div><div><strong>'+activeClasses+'</strong><span>Classes taught</span></div><div><strong>'+activeForms+'</strong><span>Form classes</span></div></div>'+
    '<h4>Subject assignment history ('+subjects.length+')</h4><div class="table-wrap"><table class="data-table"><thead><tr><th>Subject</th><th>Class</th><th>Session</th><th>Term</th><th>Status</th></tr></thead><tbody>'+(rows||'<tr><td colspan="5">No subject assignments.</td></tr>')+'</tbody></table></div>'+
    '<h4>Form-class history ('+forms.length+')</h4><div class="table-wrap"><table class="data-table"><thead><tr><th>Class</th><th>Session</th><th>Status</th></tr></thead><tbody>'+(formRows||'<tr><td colspan="3">No form assignments.</td></tr>')+'</tbody></table></div></div>';
  openModal(html,{wide:true});
}
function renderTeacherList(){
  var filter = (state.viewParams||{}).teacherStatusFilter || "all";
  var teachers = state.users.filter(function(u){ return u.role==="TEACHER" && (filter==="all" || (filter==="active" ? u.active!==false : u.active===false)); });
  var activeTeacherCount=(state.users||[]).filter(function(u){return u.role==="TEACHER" && u.active!==false;}).length;
  var activeSubjectAssignments=(state.teacherAssignments||[]).filter(function(a){return a.active && a.sessionId===state.currentSessionId && a.termId===state.currentTermId;}).length;
  var activeFormAssignments=(state.formTeacherAssignments||[]).filter(function(a){return a.active && a.sessionId===state.currentSessionId;}).length;
  var workloadHtml='<div class="card"><div class="stats-grid"><div><strong>'+activeTeacherCount+'</strong><span>Active teachers</span></div><div><strong>'+activeSubjectAssignments+'</strong><span>Subject assignments</span></div><div><strong>'+activeFormAssignments+'</strong><span>Form-class assignments</span></div></div></div>';
  var rows = teachers.map(function(t){
    var subjCount = state.teacherAssignments.filter(function(a){return a.teacherId===t.id && a.active && a.sessionId===state.currentSessionId && a.termId===state.currentTermId;}).length;
    var formCount = state.formTeacherAssignments.filter(function(a){return a.teacherId===t.id && a.active && a.sessionId===state.currentSessionId;}).length;
    return '<tr><td><span class="avatar-sm">'+escapeHtml(t.name.split(" ").map(function(w){return w[0];}).slice(0,2).join(""))+'</span> '+escapeHtml(t.name)+'</td>'+
      '<td>'+escapeHtml(t.username)+'</td><td>'+subjCount+' subject assignment(s)</td><td>'+formCount+' form class(es)</td>'+
      '<td><span class="status-badge status-'+(t.active!==false?'active':'inactive')+'">'+(t.active!==false?'Active':'Inactive')+'</span></td>'+
      '<td class="actions-cell"><button class="btn btn-sm btn-ghost" onclick="openTeacherProfile(\''+t.id+'\')">Profile</button><button class="btn btn-sm btn-ghost" onclick="openTeacherForm(\''+t.id+'\')">Edit</button><button class="btn btn-sm btn-ghost" onclick="openStaffContactForm(\''+t.id+'\')">Contact</button>'+
        '<button class="btn btn-sm btn-ghost" onclick="toggleTeacherActive(\''+t.id+'\')">'+(t.active?'Deactivate':'Activate')+'</button>'+
        '<span class="muted small">History retained</span></td></tr>';
  }).join("");
  return workloadHtml+'<div class="card">'+
    '<div class="card-header"><h3>Teachers</h3><div class="header-actions"><select class="field-input field-input-sm" onchange="filterTeacherStatus(this.value)"><option value="all"'+(filter==="all"?" selected":"")+'>All teachers</option><option value="active"'+(filter==="active"?" selected":"")+'>Active</option><option value="inactive"'+(filter==="inactive"?" selected":"")+'>Inactive</option></select><button class="btn btn-primary btn-sm" onclick="openTeacherForm(null)">'+ICONS("plus")+' Add Teacher</button></div></div>'+
    (rows ? '<div class="table-wrap"><table class="data-table"><thead><tr><th>Name</th><th>Username</th><th>Subjects</th><th>Form Class</th><th>Status</th><th></th></tr></thead><tbody>'+rows+'</tbody></table></div>' : '<div class="empty-state"><h3>No teachers yet</h3></div>')+
    '</div>';
}

function openTeacherForm(teacherId){
  var t = teacherId ? byId(state.users, teacherId) : null;
  var html = ''+
  '<div class="modal-header"><h3>'+(t?"Edit Teacher":"Add Teacher")+'</h3><button class="icon-btn" onclick="closeModal()">'+ICONS("x")+'</button></div>'+
  '<div class="modal-body">'+
    '<div class="form-grid">'+
      '<div><label class="field-label">Full Name *</label><input class="field-input" id="t-name" value="'+escapeHtml(t?t.name:'')+'"/></div>'+
      '<div><label class="field-label">Username *</label><input class="field-input" id="t-username" value="'+escapeHtml(t?t.username:'')+'" '+(t?'disabled':'')+'/></div>'+
      '<div><label class="field-label">Password '+(t?'(leave blank to keep unchanged)':'*')+'</label><input class="field-input" type="password" autocomplete="new-password" id="t-password" placeholder="'+(t?'unchanged':'e.g. demo123')+'"/></div>'+
    '</div>'+
  '</div>'+
  '<div class="modal-footer"><button class="btn btn-ghost" onclick="closeModal()">Cancel</button>'+
  '<button class="btn btn-primary" onclick="saveTeacherForm('+(t?"'"+t.id+"'":"null")+')">Save</button></div>';
  openModal(html);
}
function saveTeacherForm(teacherId){
  var name = el("t-name").value.trim();
  var username = el("t-username").value.trim().toLowerCase();
  var password = el("t-password").value;
  if (!name || !username){ toast("Name and username are required.", "error"); return; }
  if (!teacherId){
    if (state.users.some(function(u){return u.username.toLowerCase()===username;})){ toast("That username is already taken.", "error"); return; }
    if (!password){ toast("Please set a password for the new teacher.", "error"); return; }
    state.users.push({ id: uid("user"), username:username, password:password, name:name, role:"TEACHER", photo:"", signature:"", active:true });
    addAudit(state, "Teacher created", name);
    toast("Teacher added.");
  } else {
    var t = byId(state.users, teacherId);
    t.name = name; if (password) t.password = password;
    addAudit(state, "Teacher edited", name);
    toast("Teacher updated.");
  }
  closeModal(); scheduleSave(); renderApp();
}
function toggleTeacherActive(teacherId){
  var t = byId(state.users, teacherId);
  t.active = !t.active;
  addAudit(state, t.active?"Teacher activated":"Teacher deactivated", t.name);
  scheduleSave(); renderApp();
}
function deleteTeacher(teacherId){
  var t=byId(state.users,teacherId); if(!t) return;
  if(!window.confirm("Deactivate "+t.name+"'s account? Historical scores and assignments will be retained.")) return;
  if(t.active!==false) toggleTeacherActive(teacherId);
}

function openSubjectTeacherAssignments(teacherId,sessionId,termId){
  var teacher=byId(state.users,teacherId); if(!teacher) return;
  var assignments=state.teacherAssignments.filter(function(a){
    return a.teacherId===teacherId && (sessionId==="all" || a.sessionId===sessionId) && (termId==="all" || a.termId===termId);
  }).sort(function(a,b){
    return String(subjectName(a.subjectId)).localeCompare(String(subjectName(b.subjectId))) || String(classArmName(a.classArmId)).localeCompare(String(classArmName(b.classArmId)));
  });
  var rows=assignments.map(function(a){
    var su=byId(state.subjects,a.subjectId), ca=byId(state.classArms,a.classArmId), term=byId(state.terms,a.termId);
    return '<tr><td>'+escapeHtml(su?su.name:"—")+'</td><td>'+escapeHtml(ca?ca.name:"—")+'</td><td>'+escapeHtml(term?term.name:"—")+'</td><td>'+escapeHtml(sessionName(a.sessionId)||"Legacy")+'</td><td><span class="status-badge status-'+(a.active?'active':'inactive')+'">'+(a.active?'Active':'Paused / unassigned')+'</span></td><td class="actions-cell">'+
      '<button class="btn btn-sm btn-ghost" onclick="toggleAssignment(\''+a.id+'\',\'subject\');openSubjectTeacherAssignments(\''+teacherId+'\',\''+sessionId+'\',\''+termId+'\')">'+(a.active?'Pause':'Reactivate')+'</button>'+
      '<button class="btn btn-sm btn-ghost" onclick="removeAssignment(\''+a.id+'\',\'subject\');openSubjectTeacherAssignments(\''+teacherId+'\',\''+sessionId+'\',\''+termId+'\')">Unassign</button></td></tr>';
  }).join("");
  openModal('<div class="modal-header"><div><h3>'+escapeHtml(teacher.name)+' — Subject Assignments</h3><p class="muted small">'+assignments.length+' assignment record(s); historical records are retained.</p></div><button class="icon-btn" onclick="closeModal()">'+ICONS("x")+'</button></div><div class="modal-body"><div class="table-wrap"><table class="data-table"><thead><tr><th>Subject</th><th>Class / Arm</th><th>Term</th><th>Session</th><th>Status</th><th>Actions</th></tr></thead><tbody>'+(rows||'<tr><td colspan="6">No assignments for this period.</td></tr>')+'</tbody></table></div></div>',{wide:true});
}
function copyPreviousTermAssignments(){
  assertPermission(isWholeSchoolRole(state.currentUser.role),"Only school administrators can copy subject assignments.");
  var targetSession=state.currentSessionId, targetTerm=state.currentTermId;
  var previous=previousAssignmentTerm(targetSession,targetTerm);
  if(!previous){toast("There is no earlier term in this session to copy.","error");return;}
  var source=state.teacherAssignments.filter(function(a){return a.sessionId===targetSession && a.termId===previous.id && a.active!==false;});
  if(!source.length){toast("The previous term has no active subject assignments to copy.","warn");return;}
  if(!window.confirm("Copy the previous term's active subject assignments into "+termName(targetTerm)+"? Existing assignments will be kept and duplicates skipped.")) return;
  var created=0,skipped=0,conflicts=0,invalid=0;
  var invalidReasons={teacher:0,subject:0,classArm:0,section:0};
  source.forEach(function(a){
    var teacher=byId(state.users,a.teacherId),su=byId(state.subjects,a.subjectId),ca=byId(state.classArms,a.classArmId);
    if(!teacher || teacher.role!=="TEACHER" || teacher.active===false){invalid++;invalidReasons.teacher++;return;}
    if(!su || su.active===false){invalid++;invalidReasons.subject++;return;}
    if(!ca || ca.active===false){invalid++;invalidReasons.classArm++;return;}
    if((su.sectionIds||[]).indexOf(ca.sectionId)<0){invalid++;invalidReasons.section++;return;}
    var existing=state.teacherAssignments.filter(function(x){return x.sessionId===targetSession && x.termId===targetTerm && x.subjectId===a.subjectId && x.classArmId===a.classArmId;});
    if(existing.some(function(x){return x.teacherId===a.teacherId;})){skipped++;return;}
    var activeExisting=existing.filter(function(x){return x.active!==false;});
    if(activeExisting.length && !a.coTeaching){conflicts++;return;}
    if(activeExisting.length) activeExisting.forEach(function(x){x.coTeaching=true;});
    state.teacherAssignments.push({id:uid("ta"),teacherId:a.teacherId,subjectId:a.subjectId,classArmId:a.classArmId,sessionId:targetSession,termId:targetTerm,active:true,coTeaching:!!a.coTeaching || !!activeExisting.length});
    created++;
  });
  addAudit(state,"Previous term assignments copied",termName(previous.id)+" → "+termName(targetTerm)+": "+created+" created, "+skipped+" skipped, "+conflicts+" conflict(s), "+invalid+" invalid");
  var invalidDetail=invalid?" Invalid: "+invalidReasons.teacher+" teacher, "+invalidReasons.subject+" subject, "+invalidReasons.classArm+" class, "+invalidReasons.section+" section mismatch.":"";
  toast(created+" assignment(s) copied"+(skipped?", "+skipped+" already existed":"")+(conflicts?", "+conflicts+" conflict(s) blocked":"")+(invalid?", "+invalid+" invalid assignment(s) skipped.":"")+(invalidDetail?invalidDetail:""));
  scheduleSave(); renderApp();
}
function renderSubjectAssignments(){
  var selectedSession=(state.viewParams||{}).assignmentSessionId || state.currentSessionId;
  var selectedTerm=(state.viewParams||{}).assignmentTermId || (selectedSession===state.currentSessionId?state.currentTermId:"all");
  var visibleAssignments=state.teacherAssignments.filter(function(a){
    return (selectedSession==="all" || a.sessionId===selectedSession) && (selectedTerm==="all" || a.termId===selectedTerm);
  });
  var teacherIds=Array.from(new Set(visibleAssignments.map(function(a){return a.teacherId;})));
  var rows=teacherIds.map(function(teacherId){
    var teacher=byId(state.users,teacherId);
    var records=visibleAssignments.filter(function(a){return a.teacherId===teacherId;});
    var activeCount=records.filter(function(a){return a.active!==false;}).length;
    return '<div class="card sa-teacher-assignment-card"><div class="card-header"><div><strong>'+escapeHtml(teacher?teacher.name:"Unknown teacher")+'</strong><p class="muted small">'+records.length+' assignment(s) · '+activeCount+' active</p></div><button class="btn btn-sm btn-secondary" onclick="openSubjectTeacherAssignments(\''+teacherId+'\',\''+selectedSession+'\',\''+selectedTerm+'\')">View assignments</button></div></div>';
  }).join("");
  var teachers=state.users.filter(function(u){return u.role==="TEACHER" && u.active!==false;});
  var teacherOptions=teachers.map(function(t){return '<option value="'+t.id+'">'+escapeHtml(t.name)+'</option>';}).join("");
  var subjectChecks=state.sections.map(function(section){
    var subjects=state.subjects.filter(function(s){return s.active!==false && (s.sectionIds||[]).indexOf(section.id)>-1;});
    var checks=subjects.map(function(s){return '<label class="check-chip"><input type="checkbox" class="sa-subject-check" value="'+s.id+'"/> '+escapeHtml(s.name)+'</label>';}).join("");
    return '<div class="sa-section-subject-group"><h4>'+escapeHtml(section.name)+'</h4><div class="check-chip-group">'+(checks||'<span class="muted small">No subjects for this section.</span>')+'</div></div>';
  }).join("");
  var classChecks=state.classArms.filter(function(c){return c.active!==false;}).map(function(c){return '<label class="check-chip"><input type="checkbox" class="sa-class-check" value="'+c.id+'"/> '+escapeHtml(c.name)+'</label>';}).join("");
  var sessionTerms=state.terms.filter(function(t){return selectedSession==="all" || t.sessionId===selectedSession;});
  var termOptions=sessionTerms.map(function(t){return '<option value="'+t.id+'"'+(selectedTerm===t.id?' selected':'')+'>'+escapeHtml(termName(t.id)||t.name)+' · '+escapeHtml(sessionName(t.sessionId)||"")+'</option>';}).join("");
  var previous=selectedSession===state.currentSessionId && selectedTerm===state.currentTermId?previousAssignmentTerm(state.currentSessionId,state.currentTermId):null;
  var copyButton=previous?'<button class="btn btn-secondary btn-sm" onclick="copyPreviousTermAssignments()">Copy previous term assignments</button>':'';
  return '<div class="card">'+
    '<div class="card-header"><h3>Assign Teacher → Subject(s) → Class(es) → Term(s)</h3><div class="header-actions"><select class="field-input field-input-sm" aria-label="Assignment session" onchange="filterAssignmentSession(this.value)">'+state.sessions.map(function(x){return '<option value="'+x.id+'"'+(selectedSession===x.id?" selected":"")+'>'+escapeHtml(x.name)+'</option>';}).join("")+'<option value="all"'+(selectedSession==="all"?" selected":"")+' >All sessions</option></select>'+
    '<select class="field-input field-input-sm" aria-label="Assignment term" onchange="filterAssignmentTerm(this.value)"><option value="all"'+(selectedTerm==="all"?" selected":"")+'>All terms</option>'+termOptions+'</select>'+copyButton+'</div></div>'+
    '<p class="muted small">Choose a session and term to review assignments for that period. Copying brings active assignments from the immediately previous term into the current term; existing records are not overwritten.</p>'+
    '<label class="field-label">Teacher</label><select class="field-input" id="sa-teacher">'+teacherOptions+'</select>'+
    '<label class="field-label" style="margin-top:12px">Subject(s), grouped by section</label><div class="sa-section-subject-list">'+subjectChecks+'</div>'+
    '<label class="field-label" style="margin-top:12px">Class(es)/Arm(s)</label><div class="check-chip-group">'+classChecks+'</div>'+
    '<label class="field-label" style="margin-top:12px">Term(s) to assign in the current session</label><div class="check-chip-group">'+state.terms.filter(function(t){return t.sessionId===state.currentSessionId;}).map(function(t){return '<label class="check-chip"><input type="checkbox" class="sa-term-check" value="'+t.id+'" '+(t.id===state.currentTermId?'checked':'')+'/> '+escapeHtml(t.name)+'</label>';}).join("")+'</div><label class="checkbox-row"><input type="checkbox" id="sa-coteach"/> Allow co-teaching where this subject/class already has an assigned teacher</label>'+
    '<button class="btn btn-primary" style="margin-top:14px" onclick="addSubjectAssignment()">Assign</button>'+
    (rows?'<div style="margin-top:20px"><h3>Teacher assignment list</h3>'+rows+'</div>':'<div class="empty-state"><h3>No assignments for this session and term</h3></div>')+
  '</div>';
}
function addSubjectAssignment(){
  var teacherId = el("sa-teacher").value;
  var teacher = byId(state.users, teacherId);
  var subjectIds = Array.from(new Set(qsa(".sa-subject-check:checked").map(function(c){return c.value;})));
  var classArmIds = qsa(".sa-class-check:checked").map(function(c){return c.value;});
  var termIds = qsa(".sa-term-check:checked").map(function(c){return c.value;});
  var allowCoTeaching = !!(el("sa-coteach") && el("sa-coteach").checked);
  if (!teacher || teacher.role!=="TEACHER" || teacher.active===false){ toast("Choose an active teacher.","error"); return; }
  if (!subjectIds.length || !classArmIds.length || !termIds.length){ toast("Select at least one subject, one class, and one term.","error"); return; }
  var invalid = [];
  subjectIds.forEach(function(subjectId){
    var su=byId(state.subjects,subjectId);
    if(!su || su.active===false) invalid.push("Inactive or missing subject");
    classArmIds.forEach(function(classArmId){
      var ca=byId(state.classArms,classArmId);
      if(!ca || !ca.active){ invalid.push("Inactive or missing class"); return; }
      if(ca.departmentId){var dept=byId(state.departments,ca.departmentId);if(!dept || dept.sectionId!==ca.sectionId) invalid.push(ca.name+" has a department outside its section");}
      if(su && (su.sectionIds||[]).indexOf(ca.sectionId)<0) invalid.push((su.name||"Subject")+" does not apply to "+ca.name);
      // Department-specific subjects are assigned to the class as a whole; student department membership filters visibility within mixed classes.
    });
  });
  termIds.forEach(function(termId){
    var term=byId(state.terms,termId);
    if(!term || term.sessionId!==state.currentSessionId) invalid.push("Selected term does not belong to the current session");
  });
  if(invalid.length){ toast(Array.from(new Set(invalid)).slice(0,2).join("; "),"error"); return; }
  var created=0, skipped=0, conflicts=0;
  subjectIds.forEach(function(subjectId){
    classArmIds.forEach(function(classArmId){
      termIds.forEach(function(termId){
        var existing=state.teacherAssignments.filter(function(a){return a.active && a.subjectId===subjectId && a.classArmId===classArmId && a.sessionId===state.currentSessionId && a.termId===termId;});
        if(existing.some(function(a){return a.teacherId===teacherId;})){skipped++;return;}
        if(existing.length && !allowCoTeaching){conflicts++;return;}
        if(existing.length) existing.forEach(function(a){a.coTeaching=true;});
        state.teacherAssignments.push({id:uid("ta"),teacherId:teacherId,subjectId:subjectId,classArmId:classArmId,sessionId:state.currentSessionId,termId:termId,active:true,coTeaching:!!existing.length || allowCoTeaching});
        created++;
      });
    });
  });
  addAudit(state,"Bulk teacher assignment",userName(teacherId)+" -> "+created+" assignment(s) created"+(conflicts?", "+conflicts+" conflict(s) blocked":""));
  toast(created+" assignment(s) created"+(skipped?", "+skipped+" duplicate(s) skipped":"")+(conflicts?", "+conflicts+" conflict(s) blocked":"")+".");
  scheduleSave(); renderApp();
}
function toggleAssignment(id, kind){
  var arr = kind==="subject" ? state.teacherAssignments : state.formTeacherAssignments;
  var a = byId(arr, id); if(!a) return;
  if(!a.active){
    var teacher=byId(state.users,a.teacherId), cls=byId(state.classArms,a.classArmId);
    if(!teacher || teacher.active===false || !cls || cls.active===false){toast("Cannot reactivate: the teacher or class is inactive or missing.","error");return;}
    if(kind==="subject"){
      var su=byId(state.subjects,a.subjectId), term=byId(state.terms,a.termId);
      if(!su || !su.active || !term || term.sessionId!==a.sessionId || (su.sectionIds||[]).indexOf(cls.sectionId)<0){toast("Cannot reactivate: the subject, class section or academic period is no longer valid.","error");return;}
      var conflict=state.teacherAssignments.some(function(x){return x.id!==a.id && x.active && x.subjectId===a.subjectId && x.classArmId===a.classArmId && x.sessionId===a.sessionId && x.termId===a.termId && x.teacherId!==a.teacherId;});
      if(conflict && !a.coTeaching){toast("Another teacher already owns this subject/class/term. Enable co-teaching or resolve the conflict first.","error");return;}
    }
  }
  a.active = !a.active;
  addAudit(state, "Assignment "+(a.active?"activated":"deactivated"), id);
  scheduleSave(); renderApp();
}
function removeAssignment(id, kind){
  var arr = kind==="subject" ? state.teacherAssignments : state.formTeacherAssignments;
  var a = byId(arr,id); if(!a) return;
  if(!window.confirm("Deactivate this assignment? Its historical record will be retained.")) return;
  a.active=false;
  addAudit(state,"Assignment unassigned",id);
  scheduleSave(); renderApp();
}

function renderFormAssignments(){
  var teachers = state.users.filter(function(u){return u.role==="TEACHER" && u.active!==false;});
  var selectedSession = (state.viewParams||{}).formAssignmentSessionId || state.currentSessionId;
  var rows = state.formTeacherAssignments.filter(function(a){return selectedSession==="all" || a.sessionId===selectedSession;}).map(function(a){
    var t = byId(state.users, a.teacherId), ca = byId(state.classArms, a.classArmId);
    return '<tr><td>'+escapeHtml(t?t.name:"—")+'</td><td>'+escapeHtml(ca?ca.name:"—")+'</td>'+
      '<td>'+escapeHtml(sessionName(a.sessionId)||"Legacy")+'</td><td><span class="status-badge status-'+(a.active?'active':'inactive')+'">'+(a.active?'Active':'Inactive')+'</span></td>'+
      '<td class="actions-cell"><button class="btn btn-sm btn-ghost" onclick="toggleAssignment(\''+a.id+'\',\'form\')">'+(a.active?'Deactivate':'Activate')+'</button>'+
      '<span class="muted small">History retained</span></td></tr>';
  }).join("");
  var teacherOptions = teachers.map(function(t){return '<option value="'+t.id+'">'+escapeHtml(t.name)+'</option>';}).join("");
  var classOptions = state.classArms.filter(function(c){return c.active;}).map(function(c){return '<option value="'+c.id+'">'+escapeHtml(c.name)+'</option>';}).join("");
  return '<div class="card">'+
    '<div class="card-header"><h3>Assign Form Teacher &rarr; Class</h3><select class="field-input field-input-sm" onchange="state.viewParams=Object.assign({},state.viewParams||{},{formAssignmentSessionId:this.value});renderApp()">'+state.sessions.map(function(x){return '<option value="'+x.id+'"'+(selectedSession===x.id?" selected":"")+'>'+escapeHtml(x.name)+'</option>';}).join("")+'<option value="all"'+(selectedSession==="all"?" selected":"")+'>All sessions</option></select></div>'+
    '<div class="form-grid form-grid-3">'+
      '<div><label class="field-label">Teacher</label><select class="field-input" id="fa-teacher">'+teacherOptions+'</select></div>'+
      '<div><label class="field-label">Class/Arm</label><select class="field-input" id="fa-class">'+classOptions+'</select></div>'+
      '<div style="display:flex;align-items:flex-end"><button class="btn btn-primary btn-block" onclick="addFormAssignment()">Assign</button></div>'+
    '</div>'+
    (rows ? '<div class="table-wrap" style="margin-top:16px"><table class="data-table"><thead><tr><th>Teacher</th><th>Class</th><th>Session</th><th>Status</th><th></th></tr></thead><tbody>'+rows+'</tbody></table></div>' : '<div class="empty-state"><h3>No form teacher assignments yet</h3></div>')+
  '</div>';
}
function addFormAssignment(){
  var teacherId = el("fa-teacher").value, classArmId = el("fa-class").value;
  var teacher=byId(state.users,teacherId), cls=byId(state.classArms,classArmId);
  if(!teacher || teacher.role!=="TEACHER" || teacher.active===false || !cls || cls.active===false){toast("Choose an active teacher and active class.","error");return;}
  var dup = state.formTeacherAssignments.some(function(a){ return a.active && a.classArmId===classArmId && a.sessionId===state.currentSessionId; });
  if (dup && !window.confirm("This class already has an active Form Teacher. Assign an additional one?")) return;
  state.formTeacherAssignments.push({ id: uid("fta"), teacherId:teacherId, classArmId:classArmId, sessionId: state.currentSessionId, active:true });
  addAudit(state, "Form Teacher assigned", userName(teacherId)+" -> "+classArmName(classArmId));
  toast("Form Teacher assigned."); scheduleSave(); renderApp();
}
/* ==========================================================================
   10 - SCORE ENTRY (Subject Teacher)
   Score inputs update only their own row's total/grade cells directly in the
   DOM (no full re-render) so fast keyboard/tab entry never loses focus.
   ========================================================================== */

/* Immediate, user/school-scoped browser draft for score edits. This closes
   the short gap before the debounced IndexedDB/server save is queued. The
   server remains authoritative: only a draft newer than its score record is
   restored, and stale/equal drafts are discarded. */
function scoreDraftStorageKey(){
  var user = state && state.currentUser, school = state && state.school || {};
  if (!user || !user.id || typeof localStorage === "undefined") return null;
  return "ladybird:score-drafts:" + encodeURIComponent(String(school.id || school.schoolId || school.slug || "default")) +
    ":" + encodeURIComponent(String(user.id));
}

function persistScoreDraft(rec){
  var storageKey = scoreDraftStorageKey();
  if (!storageKey || !rec) return false;
  var key = [rec.sessionId,rec.termId,rec.classArmId,rec.subjectId,rec.studentId].join("::");
  try {
    var drafts = JSON.parse(localStorage.getItem(storageKey) || "{}");
    drafts[key] = {
      sessionId:rec.sessionId,termId:rec.termId,classArmId:rec.classArmId,
      subjectId:rec.subjectId,studentId:rec.studentId,
      components:Object.assign({},rec.components || {}),
      attendanceState:rec.attendanceState || null,
      updatedAt:Number(rec.updatedAt) || Date.now()
    };
    localStorage.setItem(storageKey,JSON.stringify(drafts));
    return true;
  } catch (e) {
    console.warn("Could not persist the immediate score draft on this device.",e);
    return false;
  }
}

function restoreScoreDrafts(subjectId,classArmId,sessionId,termId,eligibleStudents){
  var storageKey = scoreDraftStorageKey();
  if (!storageKey) return 0;
  var restored = 0, changed = false, drafts;
  try { drafts = JSON.parse(localStorage.getItem(storageKey) || "{}"); }
  catch (e) { return 0; }
  Object.keys(drafts || {}).forEach(function(key){
    var draft = drafts[key];
    if (!draft || !draft.studentId) { delete drafts[key]; changed=true; return; }
    if (draft.sessionId!==sessionId || draft.termId!==termId || draft.classArmId!==classArmId || draft.subjectId!==subjectId) return;
    var student = byId(state.students,draft.studentId);
    var eligible = student && student.classArmId===classArmId && (!eligibleStudents || eligibleStudents.some(function(item){return item.id===draft.studentId;}));
    if (!eligible){ delete drafts[key]; changed=true; return; }
    var rec = getScoreRecord(draft.studentId,subjectId,classArmId,sessionId,termId);
    if (!rec) rec = ensureScoreRecord(draft.studentId,subjectId,classArmId,sessionId,termId);
    if (Number(draft.updatedAt)>Number(rec.updatedAt||0)){
      rec.components = Object.assign({},draft.components||{});
      rec.attendanceState = draft.attendanceState || null;
      rec.updatedAt = Number(draft.updatedAt);
      restored++;
    } else {
      delete drafts[key];
      changed=true;
    }
  });
  if (changed) {
    try { localStorage.setItem(storageKey,JSON.stringify(drafts)); } catch (e) {}
  }
  return restored;
}

function renderScoreEntryView(){
  var user = state.currentUser;
  var sessionId = state.currentSessionId, termId = state.currentTermId;
  var vp = state.viewParams || {};
  var myAssigns = isWholeSchoolRole(user.role)
    ? state.teacherAssignments.filter(function(a){return a.active && a.sessionId===sessionId && a.termId===termId;})
    : state.teacherAssignments.filter(function(a){return a.active && a.teacherId===user.id && a.sessionId===sessionId && a.termId===termId;});
  // A subject the admin has switched off for a class this term is not offered.
  myAssigns = myAssigns.filter(function(a){
    var su0 = byId(state.subjects, a.subjectId);
    return !!su0 && su0.active!==false && !subjectOffForClass(su0, a.classArmId, termId);
  });

  if (!myAssigns.length){
    return '<div class="page-header"><h2>Score Entry</h2></div><div class="empty-state"><h3>No subject assignments for this term</h3><p>Ask your Admin to assign you to a subject and class first.</p></div>';
  }

  var subjectId = vp.subjectId || myAssigns[0].subjectId;
  var classArmId = vp.classArmId || myAssigns[0].classArmId;
  var validPair = myAssigns.some(function(a){return a.subjectId===subjectId && a.classArmId===classArmId;});
  if (!validPair){ subjectId = myAssigns[0].subjectId; classArmId = myAssigns[0].classArmId; }
  assertPermission(canEnterScores(user, subjectId, classArmId, state.currentSessionId, state.currentTermId), "You are not assigned to this subject/class.");

  var pairOptions = myAssigns.map(function(a){
    var label = subjectName(a.subjectId)+" — "+classArmName(a.classArmId);
    var val = a.subjectId+"::"+a.classArmId;
    var selected = (a.subjectId===subjectId && a.classArmId===classArmId) ? ' selected' : '';
    return '<option value="'+val+'"'+selected+'>'+escapeHtml(label)+'</option>';
  }).join("");

  var classArm = byId(state.classArms, classArmId);
  var subject = byId(state.subjects, subjectId);
  var scheme = getAssessmentScheme(subject, classArm);
  var grading = getGradingScheme(subject, classArm);
  var students = studentsForSubject(subject, classArmId, termId).sort(function(a,b){return a.name.localeCompare(b.name);});
  var recoveredDrafts = restoreScoreDrafts(subjectId,classArmId,sessionId,termId,students);
  if (recoveredDrafts){
    setSaveIndicator("Recovered "+recoveredDrafts+" unsaved score draft(s) — saving…");
    scheduleSave();
  }
  var statusKey = [classArmId, subjectId, sessionId, termId].join("::");
  var currentStatus = state.classSubjectStatus[statusKey] || "PENDING";
  var locked = ["PUBLISHED","LOCKED"].indexOf(currentStatus) > -1;

  var activeComponents = scheme.components.filter(function(c){return c.active;}).sort(function(a,b){return a.order-b.order;});
  var headerCols = activeComponents.map(function(c){ return '<th>'+escapeHtml(c.name)+'<div class="muted small">/'+c.maxScore+'</div></th>'; }).join("");

  var rows = students.map(function(stu){
    var rec = ensureScoreRecord(stu.id, subjectId, classArmId, sessionId, termId);
    var calc = computeSubjectTotal(rec, scheme);
    var band = calc.isComplete && !calc.hasAbsent && !calc.hasExcused ? gradeFor(calc.total, grading) : {grade:"-"};
    var attendanceState = rec.attendanceState || "";
    var disabled = locked ? "disabled" : "";
    var cellDisabled = (locked || attendanceState) ? "disabled" : "";

    var compCells = activeComponents.map(function(c){
      var v = rec.components[c.id];
      var displayVal = (v===undefined||v===null) ? "" : v;
      return '<td><input type="number" inputmode="decimal" min="0" max="'+c.maxScore+'" class="score-input" '+cellDisabled+
        ' value="'+escapeHtml(displayVal)+'" data-student="'+stu.id+'" data-component="'+c.id+'" onchange="handleScoreInput(this,\''+subjectId+'\',\''+classArmId+'\')"/></td>';
    }).join("");

    var totalDisplay = attendanceState ? '<span class="chip chip-warn">'+attendanceState+'</span>' : (calc.isComplete ? calc.total : '<span class="muted">incomplete</span>');
    var photoHtml = stu.photo ? '<img src="'+stu.photo+'" class="avatar-photo avatar-xs" data-pk="student_'+stu.id+'" decoding="async"/>' : '<div class="avatar-photo avatar-xs avatar-fallback" data-pk="student_'+stu.id+'">'+escapeHtml(stu.name[0])+'</div>';

    return '<tr id="row-'+stu.id+'">'+
      '<td class="sticky-col">'+photoHtml+' <span>'+escapeHtml(stu.name)+'</span></td>'+
      compCells+
      '<td id="total-'+stu.id+'"><strong>'+totalDisplay+'</strong></td>'+
      '<td id="grade-'+stu.id+'">'+band.grade+'</td>'+
      '<td><select class="field-input field-input-sm" '+disabled+' data-student="'+stu.id+'" onchange="handleAttendanceState(this,\''+subjectId+'\',\''+classArmId+'\')">'+
        '<option value="">Present</option>'+
        '<option value="ABSENT"'+(attendanceState==="ABSENT"?' selected':'')+'>Absent</option>'+
        '<option value="EXCUSED"'+(attendanceState==="EXCUSED"?' selected':'')+'>Excused</option>'+
      '</select></td>'+
    '</tr>';
  }).join("");

  var incompleteCount = students.filter(function(stu){
    var rec = getScoreRecord(stu.id, subjectId, classArmId, sessionId, termId);
    var calc = computeSubjectTotal(rec, scheme);
    return !calc.isComplete;
  }).length;
  var prog = computeSubjectProgress(classArmId, subjectId, sessionId, termId);
  var sentSnap = (state.subjectProgress || {})[statusKey];

  return ''+
  '<div class="page-header page-header-row">'+
    '<div><h2>Score Entry</h2><p>'+escapeHtml(sessionName(sessionId))+' &middot; '+escapeHtml(termName(termId))+'</p></div>'+
    '<span class="status-badge status-'+currentStatus.toLowerCase()+'" style="align-self:flex-start">'+statusLabel(currentStatus)+'</span>'+
  '</div>'+
  '<div class="filter-bar">'+
    '<select onchange="switchScorePair(this.value)">'+pairOptions+'</select>'+
    '<span class="chip'+(incompleteCount>0?' chip-warn':' chip-good')+'" id="incomplete-chip">'+(incompleteCount>0 ? incompleteCount+' student(s) incomplete' : 'All scores complete')+'</span>'+
    '<span class="chip" id="progress-chip">'+progressChipText(prog)+'</span>'+
  '</div>'+
  (sentSnap && currentStatus==="PENDING" ? '<div class="banner banner-info">Last progress sent to your Form Teacher: <strong>'+sentSnap.percent+'%</strong> ('+escapeHtml((sentSnap.names||[]).join(", ")||"—")+'), '+(100-sentSnap.percent)+'% remaining.</div>' : '')+
  '<div class="card">'+
    '<div class="table-wrap score-table-wrap"><table class="data-table score-table"><thead><tr><th class="sticky-col">Student</th>'+headerCols+'<th>Total</th><th>Grade</th><th>Attendance</th></tr></thead><tbody>'+rows+'</tbody></table></div>'+
    '<div class="card-footer">'+
      '<span class="muted small" id="save-indicator">All changes saved</span>'+
      (locked ? '<span class="chip">Locked for editing — status: '+statusLabel(currentStatus)+'</span>' :
        '<button class="btn btn-secondary" id="progress-btn" style="'+(prog.percentRecorded>0&&prog.percentRecorded<100&&currentStatus==="PENDING"?'':'display:none')+'" onclick="submitSubjectProgress(\''+subjectId+'\',\''+classArmId+'\')">Submit progress ('+prog.percentRecorded+'%)</button> '+
        '<button class="btn btn-primary" onclick="submitSubjectResults(\''+subjectId+'\',\''+classArmId+'\')">Submit to Form Teacher</button>')+
    '</div>'+
  '</div>';
}

function switchScorePair(value){
  var parts = value.split("::");
  goto("score-entry", { subjectId: parts[0], classArmId: parts[1] });
}

/* Recomputes and patches just one student's total/grade cells + the
   incomplete-count chip, so entering scores never re-renders the whole
   table (keeps focus, keeps scroll position, works well for fast entry). */
function refreshScoreRow(studentId, subjectId, classArmId){
  var classArm = byId(state.classArms, classArmId);
  var subject = byId(state.subjects, subjectId);
  var scheme = getAssessmentScheme(subject, classArm);
  var grading = getGradingScheme(subject, classArm);
  var rec = getScoreRecord(studentId, subjectId, classArmId, state.currentSessionId, state.currentTermId);
  var calc = computeSubjectTotal(rec, scheme);
  var band = calc.isComplete && !calc.hasAbsent && !calc.hasExcused ? gradeFor(calc.total, grading) : {grade:"-"};
  var attendanceState = rec.attendanceState || "";
  var totalDisplay = attendanceState ? '<span class="chip chip-warn">'+attendanceState+'</span>' : (calc.isComplete ? calc.total : '<span class="muted">incomplete</span>');
  var totalCell = el("total-"+studentId), gradeCell = el("grade-"+studentId);
  if (totalCell) totalCell.innerHTML = "<strong>"+totalDisplay+"</strong>";
  if (gradeCell) gradeCell.textContent = band.grade;

  refreshProgressUi(subjectId, classArmId);
  var students = studentsForSubject(subject, classArmId, state.currentTermId);
  var incompleteCount = students.filter(function(stu){
    var r = getScoreRecord(stu.id, subjectId, classArmId, state.currentSessionId, state.currentTermId);
    return !computeSubjectTotal(r, scheme).isComplete;
  }).length;
  var chip = el("incomplete-chip");
  if (chip){
    chip.textContent = incompleteCount>0 ? incompleteCount+" student(s) incomplete" : "All scores complete";
    chip.className = "chip" + (incompleteCount>0 ? " chip-warn" : " chip-good");
  }
}

function handleScoreInput(input, subjectId, classArmId){
  var studentId = input.dataset.student, componentId = input.dataset.component;
  var rec = ensureScoreRecord(studentId, subjectId, classArmId, state.currentSessionId, state.currentTermId);
  var raw = input.value;
  var max = Number(input.max);
  if (raw === ""){ delete rec.components[componentId]; }
  else {
    var num = Number(raw);
    if (isNaN(num) || num < 0 || num > max){ toast("Score must be between 0 and "+max+".", "error"); input.value = rec.components[componentId] !== undefined ? rec.components[componentId] : ""; return; }
    rec.components[componentId] = num;
  }
  rec.updatedAt = Date.now();
  persistScoreDraft(rec);
  var indicator = el("save-indicator");
  if (indicator) indicator.textContent = "Saving…";
  refreshScoreRow(studentId, subjectId, classArmId);
  scheduleSave();
  // The indicator now stays on "Saving…" until the server confirms the save
  // (see setSaveIndicator() in 02-state.js). It used to claim "All changes
  // saved" 0.3 seconds after typing, whatever actually happened.
}

function handleAttendanceState(select, subjectId, classArmId){
  var studentId = select.dataset.student;
  var rec = ensureScoreRecord(studentId, subjectId, classArmId, state.currentSessionId, state.currentTermId);
  rec.attendanceState = select.value || null;
  rec.updatedAt = Date.now();
  persistScoreDraft(rec);
  scheduleSave(); renderApp();
}

/* Text for the "recorded so far" chip, e.g. "Recorded: 20% (CA1) · Remaining: 80%" */
function progressChipText(p){
  var done = p.components.filter(function(c){return c.complete;}).map(function(c){return c.name;});
  return 'Recorded: <strong>'+p.percentRecorded+'%</strong>'+(done.length?' ('+escapeHtml(done.join(", "))+')':'')+' &middot; Remaining: <strong>'+p.percentRemaining+'%</strong>';
}

function refreshProgressUi(subjectId, classArmId){
  var p = computeSubjectProgress(classArmId, subjectId, state.currentSessionId, state.currentTermId);
  var chip = el("progress-chip"); if (chip) chip.innerHTML = progressChipText(p);
  var btn = el("progress-btn");
  if (btn){
    btn.textContent = "Submit progress ("+p.percentRecorded+"%)";
    btn.style.display = (p.percentRecorded>0 && p.percentRecorded<100) ? "" : "none";
  }
}

/* Lets a subject teacher tell the Form Teacher how far they have got (for
   example "CA1 done = 20%") before every score column is finished. The
   subject only becomes "Submitted" (and approvable) when everything is
   complete - this just records the progress so the Form Teacher can see it. */
function submitSubjectProgress(subjectId, classArmId){
  var user = state.currentUser;
  assertPermission(canEnterScores(user, subjectId, classArmId, state.currentSessionId, state.currentTermId), "You are not assigned to this subject/class.");
  var subject = byId(state.subjects, subjectId), classArm = byId(state.classArms, classArmId);
  var p = computeSubjectProgress(classArmId, subjectId, state.currentSessionId, state.currentTermId);
  if (p.percentRecorded <= 0){
    alert("Nothing to submit yet.\n\nFinish at least one score column (for example CA1) for EVERY student, or mark them Absent/Excused, then submit your progress.");
    return;
  }
  if (p.percentRecorded >= 100){
    alert("All score columns are complete. Use \"Submit to Form Teacher\" to submit the finished subject.");
    return;
  }
  var names = p.components.filter(function(c){return c.complete;}).map(function(c){return c.name;});
  if (!window.confirm("Send this progress to your Form Teacher?\n\nRecorded: "+p.percentRecorded+"% ("+names.join(", ")+")\nRemaining: "+p.percentRemaining+"%\n\nYou can keep entering scores and send updated progress later.")) return;
  var key = [classArmId, subjectId, state.currentSessionId, state.currentTermId].join("::");
  state.subjectProgress = state.subjectProgress || {};
  state.subjectProgress[key] = { percent: p.percentRecorded, names: names, at: Date.now(), by: user.id };
  addAudit(state, "Progress submitted", subject.name+" / "+classArm.name+" — "+p.percentRecorded+"% ("+names.join(", ")+")");
  toast("Progress sent: "+p.percentRecorded+"% recorded, "+p.percentRemaining+"% remaining.");
  scheduleSave(); renderApp();
}

function submitSubjectResults(subjectId, classArmId){
  var user = state.currentUser;
  assertPermission(canEnterScores(user, subjectId, classArmId, state.currentSessionId, state.currentTermId), "You are not assigned to this subject/class.");
  var classArm = byId(state.classArms, classArmId);
  var subject = byId(state.subjects, subjectId);
  var scheme = getAssessmentScheme(subject, classArm);
  var students = studentsForSubject(subject, classArmId, state.currentTermId);
  var incomplete = students.filter(function(stu){
    var rec = getScoreRecord(stu.id, subjectId, classArmId, state.currentSessionId, state.currentTermId);
    return !computeSubjectTotal(rec, scheme).isComplete;
  });
  if (incomplete.length){
    // A subject can only be submitted when every student has all score parts
    // entered (or is marked Absent/Excused). Submitting early made the school
    // dashboard show 100% submitted while exam scores were still missing.
    var names = incomplete.slice(0,3).map(function(s){ return s.name; }).join(", ");
    alert(incomplete.length+" student(s) still have missing scores (for example: "+names+(incomplete.length>3?", ...":"")+").\n\nEnter every score part, or mark the student Absent/Excused, then submit again.");
    return;
  }
  var key = [classArmId, subjectId, state.currentSessionId, state.currentTermId].join("::");
  state.classSubjectStatus[key] = "SUBMITTED";
  addAudit(state, "Result submitted", subject.name+" / "+classArm.name);
  toast("Submitted to Form Teacher for review.");
  scheduleSave(); renderApp();
}
/* ==========================================================================
   11 - FORM TEACHER CLASS REVIEW
   ========================================================================== */

/* Per-subject "marks submitted" display: a bar plus "Submitted 20% · Remaining 80%".
   Before the subject is fully submitted it shows what the subject teacher last
   SUBMITTED; once submitted/approved/published it shows the live figure, so the
   remaining percentage stays visible before AND after approval. */
function progressCellHtml(s){
  if (s.status === "UNASSIGNED") return '<span class="muted">—</span>';
  var p = s.submitted;
  var pct = Math.max(0, Math.min(100, p.percent));
  var names = (p.names && p.names.length) ? ' <span class="muted small">('+escapeHtml(p.names.join(", "))+')</span>' : '';
  var label = p.submitted ? ('Submitted <strong>'+pct+'%</strong>'+names+' &middot; Remaining <strong>'+(100-pct)+'%</strong>') : '<span class="muted">Nothing submitted yet &middot; Remaining <strong>100%</strong></span>';
  return '<div class="progress-bar" title="'+pct+'% submitted"><span style="width:'+pct+'%"></span></div><div class="small">'+label+'</div>';
}

/* Whole-class figure: the average of every subject's submitted percentage. */
function classMarksSubmittedText(ov){
  var rows = ov.subjectStatuses.filter(function(s){return s.status !== "UNASSIGNED";});
  if (!rows.length) return "—";
  var sum = rows.reduce(function(a,s){return a + Math.max(0, Math.min(100, s.submitted.percent));}, 0);
  var pct = Math.round(sum / rows.length);
  return pct+"% submitted · "+(100-pct)+"% remaining";
}

function renderFormReviewView(){
  var user = state.currentUser;
  var vp = state.viewParams || {};
  var myClasses = isWholeSchoolRole(user.role) ? state.classArms.filter(function(c){return c.active;}) :
    myFormClassArmIds(user.id).map(function(id){return byId(state.classArms,id);}).filter(Boolean);

  if (!myClasses.length){
    return '<div class="page-header"><h2>Class Review</h2></div><div class="empty-state"><h3>No class assigned</h3><p>You are not currently assigned as a Form Teacher for any class.</p></div>';
  }
  var classArmId = vp.classArmId && myClasses.some(function(c){return c.id===vp.classArmId;}) ? vp.classArmId : myClasses[0].id;
  assertPermission(isFormTeacherOf(user, classArmId) || isWholeSchoolRole(user.role), "You can only review your assigned class.");

  var sessionId = state.currentSessionId, termId = state.currentTermId;
  var classOptions = myClasses.map(function(c){return '<option value="'+c.id+'"'+(c.id===classArmId?' selected':'')+'>'+escapeHtml(c.name)+'</option>';}).join("");
  var ov = computeClassOverview(classArmId, sessionId, termId);

  var approvalKey = [classArmId, sessionId, termId].join("::");
  var approval = state.classApproval[approvalKey] || { status: "IN_PROGRESS" };

  var subjectRows = ov.subjectStatuses.map(function(s){
    var canAct = (s.status==="SUBMITTED") && (isFormTeacherOf(user, classArmId) || isWholeSchoolRole(user.role));
    return '<tr><td>'+escapeHtml(s.subject.name)+'</td><td>'+escapeHtml(s.teacherId?userName(s.teacherId):"Unassigned")+'</td>'+
      '<td>'+s.entered+' / '+s.totalStudents+'</td>'+
      '<td>'+progressCellHtml(s)+'</td>'+
      '<td><span class="status-badge status-'+s.status.toLowerCase()+'">'+statusLabel(s.status)+'</span></td>'+
      '<td class="actions-cell">'+(canAct ? '<button class="btn btn-sm btn-secondary" onclick="returnSubjectForCorrection(\''+classArmId+'\',\''+s.subject.id+'\')">Return</button>'+
        '<button class="btn btn-sm btn-primary" onclick="approveSubjectResult(\''+classArmId+'\',\''+s.subject.id+'\')">Approve</button>' : '')+'</td></tr>';
  }).join("");

  var unassignedSubjects = ov.subjectStatuses.filter(function(s){return s.status==="UNASSIGNED";});
  var actionable = ov.subjectStatuses.filter(function(s){return s.status!=="UNASSIGNED";});
  var allSubjectsApproved = actionable.length>0 && actionable.every(function(s){return s.status==="APPROVED" || s.status==="ADMIN_REVIEW" || s.status==="PUBLISHED" || s.status==="LOCKED";});
  var canApproveClass = allSubjectsApproved && approval.status!=="FORM_APPROVED" && approval.status!=="PUBLISHED" && approval.status!=="LOCKED" && (isFormTeacherOf(user, classArmId) || isWholeSchoolRole(user.role));

  var studentRows = ov.students.map(function(row){
    var stu = row.student;
    var commentKey = [stu.id, sessionId, termId].join("::");
    var c = state.studentComments[commentKey] || {};
    var photoHtml = stu.photo ? '<img src="'+stu.photo+'" class="avatar-photo avatar-xs" data-pk="student_'+stu.id+'" decoding="async"/>' : '<div class="avatar-photo avatar-xs avatar-fallback" data-pk="student_'+stu.id+'">'+escapeHtml(stu.name[0])+'</div>';
    return '<tr>'+
      '<td class="sticky-col">'+photoHtml+' '+escapeHtml(stu.name)+'</td>'+
      '<td>'+(row.overall.average!==null?row.overall.average:'<span class="muted">—</span>')+'</td>'+
      '<td>'+(row.position||'—')+'</td>'+
      '<td><button class="btn btn-sm btn-ghost" onclick="openCommentEditor(\''+stu.id+'\')">'+(c.formTeacherComment?'Edit Comment':'Add Comment')+'</button> '+aiStatusChip(c)+'</td>'+
      '<td><button class="btn btn-sm btn-ghost" onclick="openFeesEditor(\''+stu.id+'\')">'+(c.nextFees||c.examFee?'Edit Fees':'Set Fees')+'</button></td>'+
      '<td><button class="btn btn-sm btn-ghost" onclick="openDomainEditor(\''+stu.id+'\')">Skills/Behaviour</button></td>'+
      '<td><button class="btn btn-sm btn-ghost" onclick="viewStudentProfile(\''+stu.id+'\')">View</button></td>'+
    '</tr>';
  }).join("");

  return ''+
  '<div class="page-header page-header-row"><div><h2>Class Review</h2><p>'+escapeHtml(sessionName(sessionId))+' &middot; '+escapeHtml(termName(termId))+'</p></div>'+
    '<select onchange="goto(\'form-review\',{classArmId:this.value})">'+classOptions+'</select></div>'+
  '<div class="stat-grid stat-grid-compact">'+
    statCard("Students", ov.students.length)+
    statCard("Class Average", ov.classAverage!==null?ov.classAverage+"%":"—")+
    statCard("Class Status", statusLabel(approval.status), approval.status==="FORM_APPROVED"?"good":"warn")+
    statCard("Marks submitted", classMarksSubmittedText(ov), "")+
  '</div>'+
  '<div class="card">'+
    '<div class="card-header"><h3>Subject Submission Status</h3></div>'+
    (unassignedSubjects.length ? '<div class="banner banner-warn">'+unassignedSubjects.length+' subject(s) have no teacher assigned yet: '+unassignedSubjects.map(function(s){return escapeHtml(s.subject.name);}).join(", ")+'. Ask Admin to assign a teacher.</div>' : '')+
    '<div class="table-wrap"><table class="data-table"><thead><tr><th>Subject</th><th>Teacher</th><th>Entered</th><th>Marks submitted</th><th>Status</th><th></th></tr></thead><tbody>'+subjectRows+'</tbody></table></div>'+
  '</div>'+
  '<div class="card">'+
    '<div class="card-header"><h3>Students — Comments, Fees &amp; Ratings</h3>'+
      (ov.students.length && aiCanFormComment(classArmId) ? '<button class="btn btn-sm btn-primary" onclick="openAiCommentsDialog(\''+classArmId+'\')">Generate AI Comments for Entire Class</button>' : '')+'</div>'+
    '<div class="table-wrap"><table class="data-table"><thead><tr><th class="sticky-col">Student</th><th>Average</th><th>Position</th><th>Comment</th><th>Fees</th><th>Skills/Behaviour</th><th></th></tr></thead><tbody>'+studentRows+'</tbody></table></div>'+
    '<div class="card-footer">'+
      (canApproveClass ? '<button class="btn btn-primary" onclick="approveClass(\''+classArmId+'\')">Approve Class &amp; Send to Admin/Principal</button>' :
        '<span class="muted small">'+(approval.status==="FORM_APPROVED"||approval.status==="PUBLISHED"||approval.status==="LOCKED" ? "Class already approved." : "Approve every subject above before approving the class.")+'</span>')+
    '</div>'+
  '</div>';
}

function returnSubjectForCorrection(classArmId, subjectId){
  var reason = window.prompt("Reason for returning this subject for correction (optional):", "");
  var key = [classArmId, subjectId, state.currentSessionId, state.currentTermId].join("::");
  state.classSubjectStatus[key] = "RETURNED";
  addAudit(state, "Result returned for correction", subjectName(subjectId)+" / "+classArmName(classArmId)+(reason?(" — "+reason):""));
  toast("Returned to subject teacher for correction.");
  scheduleSave(); renderApp();
}
function approveSubjectResult(classArmId, subjectId){
  var key = [classArmId, subjectId, state.currentSessionId, state.currentTermId].join("::");
  state.classSubjectStatus[key] = "APPROVED";
  addAudit(state, "Subject result approved", subjectName(subjectId)+" / "+classArmName(classArmId));
  toast("Subject approved.");
  scheduleSave(); renderApp();
}
function approveClass(classArmId){
  var key = [classArmId, state.currentSessionId, state.currentTermId].join("::");
  var now = Date.now();
  var current = Object.assign({}, state.classApproval[key] || {}, { status:"FORM_APPROVED", reviewedBy:state.currentUser.id, reviewedAt:now });
  state.classApproval[key] = appendClassApprovalEvent(current, { action:"Form Teacher approval", status:"FORM_APPROVED", by:state.currentUser.id, at:now });
  // move all approved subjects into ADMIN_REVIEW so principal/admin queue picks them up
  subjectsForClassArm(byId(state.classArms, classArmId), state.currentTermId).forEach(function(su){
    var k = [classArmId, su.id, state.currentSessionId, state.currentTermId].join("::");
    if (state.classSubjectStatus[k]==="APPROVED") state.classSubjectStatus[k] = "ADMIN_REVIEW";
  });
  addAudit(state, "Class approved by Form Teacher", classArmName(classArmId));
  toast("Class sent to Admin/Principal for final approval.");
  scheduleSave(); renderApp();
}

/* ---------- comment editor ---------- */
function openCommentEditor(studentId){
  var key = [studentId, state.currentSessionId, state.currentTermId].join("::");
  var existing = state.studentComments[key] || {};
  var stu = byId(state.students, studentId);
  var libraryOptions = '<option value="">— Choose predefined comment —</option>' + state.commentTemplates.filter(function(c){return c.active;}).map(function(c){
    return '<option value="'+c.id+'">'+escapeHtml(c.text)+'</option>';
  }).join("");
  var isPrincipal = state.currentUser.role==="PRINCIPAL" || state.currentUser.role==="ADMIN" || state.currentUser.role==="SUPER_ADMIN";

  var html = ''+
  '<div class="modal-header"><h3>Comment — '+escapeHtml(stu.name)+'</h3><button class="icon-btn" onclick="closeModal()">'+ICONS("x")+'</button></div>'+
  '<div class="modal-body">'+
    '<label class="field-label">Form Teacher Comment</label>'+
    '<select class="field-input" id="ft-comment-select" onchange="el(\'ft-comment-text\').value=this.options[this.selectedIndex].text==this.options[0].text?el(\'ft-comment-text\').value:this.options[this.selectedIndex].dataset.text||this.value">'+libraryOptions+'</select>'+
    '<textarea class="field-input" id="ft-comment-text" rows="3" style="margin-top:8px" placeholder="Write or edit the comment...">'+escapeHtml(existing.formTeacherComment||"")+'</textarea>'+
    (isPrincipal ? '<label class="field-label" style="margin-top:14px">Principal\'s Comment</label>'+
      '<textarea class="field-input" id="principal-comment-text" rows="3" placeholder="Principal\'s remark...">'+escapeHtml(existing.principalComment||"")+'</textarea>' : '')+
  '</div>'+
  '<div class="modal-footer"><button class="btn btn-ghost" onclick="closeModal()">Cancel</button>'+
    '<button class="btn btn-primary" onclick="saveComment(\''+studentId+'\')">Save</button></div>';
  openModal(html);
  // populate select->text properly (simpler binding after render)
  el("ft-comment-select").onchange = function(){
    var opt = this.options[this.selectedIndex];
    if (opt.value) el("ft-comment-text").value = opt.textContent;
  };
}
function saveComment(studentId){
  var key = [studentId, state.currentSessionId, state.currentTermId].join("::");
  var existing = state.studentComments[key] || {};
  var newFt = el("ft-comment-text").value.trim();
  if (newFt !== (existing.formTeacherComment||"")){ existing.ftSource = newFt ? "manual" : ""; existing.ftApproved = false; }
  existing.formTeacherComment = newFt;
  var pc = el("principal-comment-text");
  if (pc){
    var newPr = pc.value.trim();
    if (newPr !== (existing.principalComment||"")){ existing.prSource = newPr ? "manual" : ""; existing.prApproved = false; }
    existing.principalComment = newPr;
  }
  state.studentComments[key] = existing;
  addAudit(state, "Comment updated", byId(state.students,studentId).name);
  toast("Comment saved.");
  closeModal(); scheduleSave(); renderApp();
}

/* ---------- fees editor ---------- */
function openFeesEditor(studentId){
  var key = [studentId, state.currentSessionId, state.currentTermId].join("::");
  var existing = state.studentComments[key] || {};
  var stu = byId(state.students, studentId);
  var html = ''+
  '<div class="modal-header"><h3>Next Term Fees — '+escapeHtml(stu.name)+'</h3><button class="icon-btn" onclick="closeModal()">'+ICONS("x")+'</button></div>'+
  '<div class="modal-body">'+
    '<label class="field-label">Next Term School Fees (₦)</label><input class="field-input" type="number" min="0" id="fee-school" value="'+(existing.nextFees||"")+'"/>'+
    '<label class="field-label" style="margin-top:12px">Next Examination Fee (₦)</label><input class="field-input" type="number" min="0" id="fee-exam" value="'+(existing.examFee||"")+'"/>'+
  '</div>'+
  '<div class="modal-footer"><button class="btn btn-ghost" onclick="closeModal()">Cancel</button>'+
    '<button class="btn btn-primary" onclick="saveFees(\''+studentId+'\')">Save</button></div>';
  openModal(html);
}
function saveFees(studentId){
  var key = [studentId, state.currentSessionId, state.currentTermId].join("::");
  var existing = state.studentComments[key] || {};
  existing.nextFees = Number(el("fee-school").value)||0;
  existing.examFee = Number(el("fee-exam").value)||0;
  state.studentComments[key] = existing;
  addAudit(state, "Fees updated", byId(state.students,studentId).name);
  toast("Fees saved.");
  closeModal(); scheduleSave(); renderApp();
}

/* ---------- skills / behaviour (affective + psychomotor) rating editor ---------- */
function ratingSelectHtml(inputId, currentLabel){
  var options = '<option value="">Not rated</option>' + state.ratingLevels.map(function(lvl){
    return '<option value="'+escapeHtml(lvl)+'"'+(currentLabel===lvl?' selected':'')+'>'+escapeHtml(lvl)+'</option>';
  }).join("");
  return '<select class="field-input field-input-sm" id="'+inputId+'">'+options+'</select>';
}
function openDomainEditor(studentId){
  var stu = byId(state.students, studentId);
  var key = [studentId, state.currentSessionId, state.currentTermId].join("::");
  var existing = state.domainScores[key] || { affective:{}, psychomotor:{} };

  var affectiveRows = state.affectiveDomains.filter(function(d){return d.active;}).map(function(d){
    return '<div class="form-grid" style="grid-template-columns:1fr 1fr;align-items:center;margin-bottom:6px">'+
      '<label class="field-label" style="margin:0">'+escapeHtml(d.name)+'</label>'+
      ratingSelectHtml("aff-"+d.id, existing.affective[d.id])+
    '</div>';
  }).join("");
  var psychoRows = state.psychomotorDomains.filter(function(d){return d.active;}).map(function(d){
    return '<div class="form-grid" style="grid-template-columns:1fr 1fr;align-items:center;margin-bottom:6px">'+
      '<label class="field-label" style="margin:0">'+escapeHtml(d.name)+'</label>'+
      ratingSelectHtml("psy-"+d.id, existing.psychomotor[d.id])+
    '</div>';
  }).join("");

  if (!affectiveRows && !psychoRows){
    openModal('<div class="modal-header"><h3>Skills/Behaviour</h3><button class="icon-btn" onclick="closeModal()">'+ICONS("x")+'</button></div>'+
      '<div class="modal-body"><div class="empty-state"><h3>No domains configured</h3><p>Ask Admin to add Affective/Psychomotor domains in Settings first.</p></div></div>'+
      '<div class="modal-footer"><button class="btn btn-ghost" onclick="closeModal()">Close</button></div>');
    return;
  }

  var html = ''+
  '<div class="modal-header"><h3>Skills/Behaviour — '+escapeHtml(stu.name)+'</h3><button class="icon-btn" onclick="closeModal()">'+ICONS("x")+'</button></div>'+
  '<div class="modal-body">'+
    (psychoRows ? '<h4 class="section-title" style="margin-top:0">Skills (Psychomotor)</h4>'+psychoRows : '')+
    (affectiveRows ? '<h4 class="section-title">Behaviours (Affective)</h4>'+affectiveRows : '')+
  '</div>'+
  '<div class="modal-footer"><button class="btn btn-ghost" onclick="closeModal()">Cancel</button>'+
    '<button class="btn btn-primary" onclick="saveDomainScores(\''+studentId+'\')">Save</button></div>';
  openModal(html, {wide:true});
}
function saveDomainScores(studentId){
  var key = [studentId, state.currentSessionId, state.currentTermId].join("::");
  var existing = state.domainScores[key] || { affective:{}, psychomotor:{} };
  state.affectiveDomains.filter(function(d){return d.active;}).forEach(function(d){
    var v = el("aff-"+d.id).value;
    if (v) existing.affective[d.id] = v; else delete existing.affective[d.id];
  });
  state.psychomotorDomains.filter(function(d){return d.active;}).forEach(function(d){
    var v = el("psy-"+d.id).value;
    if (v) existing.psychomotor[d.id] = v; else delete existing.psychomotor[d.id];
  });
  state.domainScores[key] = existing;
  addAudit(state, "Skills/behaviour ratings updated", byId(state.students,studentId).name);
  toast("Ratings saved.");
  closeModal(); scheduleSave(); renderApp();
}
/* ==========================================================================
   11b - AI BULK COMMENTS (Class Review)
   "Generate AI Comments for Entire Class": writes a Form Teacher's comment and
   (for the Principal/Admin) a Principal's comment for every student from their
   REAL recorded results, lets the user preview / edit / regenerate / approve,
   and only then saves them into the existing studentComments records - the
   same place the report cards already read from. No database change: a few
   optional fields (ftSource, ftApproved, prSource, prApproved ...) ride along
   in the same JSON record.

   Privacy: nothing identifying is ever sent to an AI - no name, admission
   number or photo. Only anonymous marks/ratings go out; the AI writes the
   token {{NAME}} and the first name is put back here in the browser.

   If AI is not set up or is unavailable, a built-in template writer produces
   comments from the same records (never inventing attendance, behaviour or
   achievements), so the feature always works.

   Rules honoured everywhere below:
     * an APPROVED comment is never overwritten (not by bulk, not by regenerate
       unless the user explicitly un-approves it first);
     * a hand-written comment is protected unless the user ticks the box;
     * nothing is saved to the school record until "Save comments".
   ========================================================================== */

var AI_BATCH = 5;                 // students per request (Netlify stops functions at 10 s)
var AI_LIMITS = { form: 300, principal: 220 };
var _ai = null;                   // the open dialog's working state
var _aiBusyClass = {};            // classArmId -> true while a run is in progress (no duplicate runs)

/* ---------- tiny helpers ---------- */
function aiHash(s){ var h = 5381; s = String(s); for (var i=0;i<s.length;i++){ h = ((h<<5)+h+s.charCodeAt(i)) | 0; } return Math.abs(h); }
function aiPick(arr, seed){ return arr[aiHash(seed) % arr.length]; }
function aiJoin(list){
  list = list.filter(Boolean);
  if (list.length <= 1) return list[0] || "";
  return list.slice(0,-1).join(", ") + " and " + list[list.length-1];
}
function aiFirstName(full){
  var t = String(full||"").trim().split(/\s+/)[0] || "";
  t = t.replace(/[^A-Za-z\u00C0-\u024F'\u2019-]/g, "");
  if (!t) return "This student";
  if (t === t.toUpperCase() || t === t.toLowerCase()) t = t.charAt(0).toUpperCase() + t.slice(1).toLowerCase();
  return t;
}
function aiGenderKey(g){ g = String(g||"").toLowerCase(); return g==="male" ? "male" : g==="female" ? "female" : "unknown"; }
function aiBandFor(avg){ return avg>=75 ? "excellent" : avg>=60 ? "good" : avg>=50 ? "average" : avg>=40 ? "below average" : "weak"; }
/* small status chip for the Class Review table (only for comments this feature touched) */
function aiStatusChip(c){
  c = c || {};
  var ai = c.ftSource === "ai" || c.ftSource === "template";
  if (c.formTeacherComment && c.ftApproved) return '<span class="chip chip-good">Approved</span>';
  if (c.formTeacherComment && ai) return '<span class="chip chip-warn">Draft</span>';
  return "";
}
function aiBandLabel(b){ return b==="excellent"?"Excellent":b==="good"?"Good":b==="average"?"Average":b==="below average"?"Below average":"Needs support"; }

/* ---------- facts: everything comes from the engine's own results ---------- */
function aiTraitBlock(domains, scores){
  var levels = state.ratingLevels && state.ratingLevels.length ? state.ratingLevels : [];
  var n = levels.length;
  if (!n || !scores) return null;
  var strong = [], weak = [], rated = 0;
  domains.filter(function(d){return d.active;}).forEach(function(d){
    var label = scores[d.id]; if (!label) return;
    var idx = levels.indexOf(label); if (idx < 0) return;
    rated++;
    var val = n - idx;
    if (val >= n - 1) strong.push(d.name);
    else if (n >= 4 && val <= n - 3) weak.push(d.name);
  });
  return rated ? { strong: strong.slice(0,3), weak: weak.slice(0,3) } : null;
}

function aiBuildFacts(stu, classArmId, sessionId, termId, ov){
  var row = ov.students.filter(function(r){return r.student.id===stu.id;})[0];
  var overall = row ? row.overall : computeStudentOverall(stu.id, classArmId, sessionId, termId);
  if (!overall || overall.average === null || overall.average === undefined) return null;
  var done = overall.subjectRows.filter(function(r){
    return r.calc && r.calc.isComplete && !r.calc.hasAbsent && !r.calc.hasExcused && typeof r.calc.total === "number";
  });
  if (!done.length) return null;
  var avg = overall.average;
  var desc = done.slice().sort(function(a,b){return b.calc.total - a.calc.total;});
  var strongRows = desc.filter(function(r){return r.calc.total >= avg + 5 && r.calc.total >= 55;}).slice(0,3);
  var weakRows = desc.slice().reverse().filter(function(r){
    var pm = Number(r.subject.passMark) || 0;
    return (r.calc.total <= avg - 5 && r.calc.total < 60) || (pm > 0 && r.calc.total < pm);
  }).filter(function(r){ return strongRows.indexOf(r) < 0; }).slice(0,3);
  var failing = done.filter(function(r){ var pm = Number(r.subject.passMark)||0; return pm>0 && r.calc.total < pm; }).length;

  var key = [stu.id, sessionId, termId].join("::");
  var att = state.attendance[key] || {};
  var attendance = (typeof att.totalDays === "number" && att.totalDays > 0 && typeof att.present === "number")
    ? { percent: Math.max(0, Math.min(100, Math.round(att.present / att.totalDays * 100))) } : null;
  var dom = state.domainScores[key] || {};
  var withResults = ov.students.filter(function(r){return r.overall && r.overall.average !== null && r.overall.average !== undefined;}).length;

  return {
    gender: aiGenderKey(stu.gender),
    band: aiBandFor(avg),
    average: avg,
    classAverage: ov.classAverage,
    position: row && row.position ? row.position : null,
    classSize: withResults,
    strongest: strongRows.map(function(r){return r.subject.name;}),
    weakest: weakRows.map(function(r){return r.subject.name;}),
    failing: failing,
    subjectsCount: done.length,
    attendance: attendance,
    behaviour: aiTraitBlock(state.affectiveDomains, dom.affective),
    skills: aiTraitBlock(state.psychomotorDomains, dom.psychomotor)
  };
}

/* ---------- built-in template writer (free, offline, never invents) ---------- */
var AI_T = {
  open: {
    "excellent": [
      "{n} has achieved an outstanding result this term and deserves sincere congratulations.",
      "This has been an excellent term for {n}, with results of a consistently high standard.",
      "{n} has produced a truly impressive set of results this term.",
      "An exceptional performance this term from {n}, which reflects real ability.",
      "{n} has performed brilliantly this term and is warmly commended."],
    "good": [
      "{n} has performed well this term and has shown clear potential for even greater success.",
      "A good set of results from {n} this term, built on a sound understanding of the work.",
      "{n} has done well this term and is moving in the right direction.",
      "{n} has recorded a commendable result this term."],
    "average": [
      "{n} has recorded a fair and steady result this term, with clear room for improvement.",
      "{n} has made satisfactory progress this term, although the results show that {s} can achieve more.",
      "This term's result for {n} is average, and there is real scope to do better.",
      "{n} has performed at a satisfactory level this term and has the ability to improve."],
    "below average": [
      "{n} has made some progress this term, but the results show that more effort is needed.",
      "The result for {n} this term is below the level expected, though improvement is certainly possible.",
      "{n} has found parts of this term's work difficult and needs more support to improve.",
      "{n}'s result this term shows that {s} {is} still developing and needs to practise more."],
    "weak": [
      "{n} has found this term challenging, but with the right support {s} can improve.",
      "This has been a difficult term academically for {n}, and extra help will make a real difference.",
      "{n} needs additional support to build confidence and understanding in {p} studies.",
      "{n} has not yet reached the expected level, but steady practice and guidance can change this."]
  },
  both: [
    "{S} did especially well in {A}, but must give more attention to {B}.",
    "{P} strongest results were in {A}, while more practice is needed in {B}.",
    "{S} showed real strength in {A}; more time should now be given to {B}.",
    "Good work was seen in {A}, and {s} should now put extra effort into {B}."],
  strong: [
    "{S} did particularly well in {A}.",
    "{P} best results were in {A}, which {s} should be proud of.",
    "{S} showed real strength in {A}.",
    "Good results were recorded in {A}."],
  weak: [
    "{S} should give extra attention to {B}.",
    "More practice and regular revision are needed in {B}.",
    "{S} is encouraged to spend more time on {B}.",
    "Extra support in {B} will help {o} to improve."],
  noneHigh: [
    "{P} results are consistent across the subjects taken.",
    "{S} has maintained a steady standard across the subjects taken."],
  noneLow: [
    "{S} will benefit from regular revision and from asking for help in every subject.",
    "Regular revision and extra practice across all subjects will help {o} to improve."],
  attHigh: ["{P} attendance has been excellent.", "Excellent attendance is also commended."],
  attOk: ["{P} attendance has been good.", "{S} has attended school well."],
  attFair: ["{P} attendance can still be improved.", "{S} is encouraged to attend school more regularly."],
  attLow: ["{P} attendance must improve, as regular attendance is essential for progress.", "Regular attendance will help {o} to make better progress."],
  behStrong: ["{P} ratings in {T} are especially pleasing.", "{S} earned especially pleasing ratings in {T}."],
  behWeak: ["{S} should work on {T}.", "More attention to {T} is encouraged."],
  sklStrong: ["{S} also did well in {T}.", "{P} skills in {T} are also pleasing."],
  sklWeak: ["More practice is needed in {T}.", "{S} should practise {T} more."],
  close: {
    "excellent": ["Keep up this excellent standard.", "{S} is encouraged to keep aiming higher.", "Well done, and keep it up."],
    "good": ["With continued focus, {s} can reach the top of the class.", "Keep working hard and aim even higher next term.", "{S} is encouraged to keep improving."],
    "average": ["With more consistent study, {s} can achieve much more next term.", "Regular revision will bring better results.", "{S} is encouraged to aim higher next term."],
    "below average": ["With regular revision and support from home and school, better results are within reach.", "Steady effort next term will bring improvement."],
    "weak": ["With encouragement, extra practice and support from home, {s} will make steady progress.", "We believe in {p} ability to improve and will support {o} along the way."]
  },
  prOpen: {
    "excellent": ["An excellent result from {n}. Keep up this high standard.", "{n} has done very well and is warmly congratulated.", "Outstanding performance by {n}; this is a result to be proud of."],
    "good": ["A good result from {n}. Aim even higher next term.", "{n} has performed well and is encouraged to keep improving.", "Commendable work by {n}; continue to build on this."],
    "average": ["A fair result from {n}. More consistent effort will bring better results.", "{n} has the ability to do better and is encouraged to aim higher next term."],
    "below average": ["{n} is urged to put in more effort and to revise regularly so that next term's result will be better.", "More effort and regular revision are needed from {n} to improve on this result."],
    "weak": ["{n} needs to work much harder and to seek help in the weaker subjects. Parents are encouraged to work closely with the school.", "This result must improve. The school will support {n}, and parents are encouraged to assist at home."]
  },
  prClose: {
    "excellent": ["Well done."], "good": ["Keep it up."],
    "average": ["I believe {s} can do better."], "below average": ["Improvement is expected next term."], "weak": ["I am confident {s} can improve with support."]
  }
};

function aiFill(tpl, name, g, extra){
  var u = (g === "unknown");
  var sub = g==="male" ? "he" : g==="female" ? "she" : name;
  var pos = g==="male" ? "his" : g==="female" ? "her" : name + "'s";
  var obj = g==="male" ? "him" : g==="female" ? "her" : name;
  var cap = function(x){ return x.charAt(0).toUpperCase() + x.slice(1); };
  var out = String(tpl)
    .replace(/\{n\}/g, name).replace(/\{S\}/g, cap(sub)).replace(/\{s\}/g, sub)
    .replace(/\{P\}/g, cap(pos)).replace(/\{p\}/g, pos).replace(/\{o\}/g, obj)
    .replace(/\{is\}/g, "is").replace(/\{has\}/g, "has");
  if (extra) Object.keys(extra).forEach(function(k){ out = out.split("{"+k+"}").join(extra[k]); });
  return out;
}

function aiLocalComment(kind, f, name, variant, seed){
  var g = f.gender, b = f.band, v = variant || 0, sd = seed + "|" + kind + "|" + v;
  var P = function(arr, tag){ return aiPick(arr, sd + "|" + tag); };
  var F = function(tpl, extra){ return aiFill(tpl, name, g, extra); };
  var max = AI_LIMITS[kind === "principal" ? "principal" : "form"];
  var res;

  if (kind === "principal"){
    var s1 = F(P(AI_T.prOpen[b], "po"));
    var top = f.position && f.classSize >= 6 && f.position <= Math.ceil(f.classSize / 3) && (b === "excellent" || b === "good");
    var s2 = top ? "Position " + ordinal(f.position) + " in a class of " + f.classSize + " is commendable." : F(P(AI_T.prClose[b], "pc"));
    res = s1 + " " + s2;
    if (res.length > max) res = s1;
    return res;
  }

  var S = f.strongest.slice(0, 3), W = f.weakest.slice(0, 3);
  var open = F(P(AI_T.open[b], "o"));
  var mid;
  if (S.length && W.length) mid = F(P(AI_T.both, "m"), { A: aiJoin(S.slice(0,2)), B: aiJoin(W.slice(0,2)) });
  else if (S.length) mid = F(P(AI_T.strong, "m"), { A: aiJoin(S) });
  else if (W.length) mid = F(P(AI_T.weak, "m"), { B: aiJoin(W) });
  else mid = F(P((b === "excellent" || b === "good") ? AI_T.noneHigh : AI_T.noneLow, "m"));

  var extras = [];
  if (f.attendance){
    var pc = f.attendance.percent;
    extras.push(F(P(pc >= 95 ? AI_T.attHigh : pc >= 85 ? AI_T.attOk : pc >= 75 ? AI_T.attFair : AI_T.attLow, "a")));
  }
  var low = function(a){ return a.map(function(x){ return String(x).toLowerCase(); }); };
  if (f.behaviour && f.behaviour.strong.length) extras.push(F(P(AI_T.behStrong, "b"), { T: aiJoin(low(f.behaviour.strong.slice(0,2))) }));
  else if (f.behaviour && f.behaviour.weak.length) extras.push(F(P(AI_T.behWeak, "b"), { T: aiJoin(low(f.behaviour.weak.slice(0,2))) }));
  if (f.skills && f.skills.strong.length) extras.push(F(P(AI_T.sklStrong, "k"), { T: aiJoin(low(f.skills.strong.slice(0,2))) }));
  else if (f.skills && f.skills.weak.length) extras.push(F(P(AI_T.sklWeak, "k"), { T: aiJoin(low(f.skills.weak.slice(0,2))) }));
  var close = F(P(AI_T.close[b], "c"));

  // always: opening + middle. Then add what fits, extras before the closing line.
  res = open + " " + mid;
  var order = extras.slice(0, 1).concat([close]);
  if (extras.length > 1) order.splice(1, 0, extras[1]);
  order.forEach(function(s){ if ((res + " " + s).length <= max) res += " " + s; });
  if (res.length > max) res = open + " " + mid;
  if (res.length > max) res = open;
  return res;
}

/* ---------- who may do what (same rules the app already uses) ---------- */
function aiCanFormComment(classArmId){
  var u = state.currentUser;
  return !!u && (isWholeSchoolRole(u.role) || isFormTeacherOf(u, classArmId));
}
function aiCanPrincipalComment(){
  var r = state.currentUser && state.currentUser.role;
  return r === "PRINCIPAL" || r === "ADMIN" || r === "SUPER_ADMIN";
}

/* ---------- the dialog's working state ---------- */
function aiNewRow(stu, ctx){
  var key = [stu.id, ctx.sessionId, ctx.termId].join("::");
  var c = state.studentComments[key] || {};
  var facts = aiBuildFacts(stu, ctx.classArmId, ctx.sessionId, ctx.termId, ctx.ov);
  var mk = function(text, source, approved){
    text = text || "";
    return { text: text, source: text ? (source || "manual") : "", approved: !!(text && approved) };
  };
  return {
    id: stu.id, name: stu.name, first: aiFirstName(stu.name), facts: facts, key: key,
    average: facts ? facts.average : null, position: facts ? facts.position : null,
    ft: mk(c.formTeacherComment, c.ftSource, c.ftApproved),
    pr: mk(c.principalComment, c.prSource, c.prApproved),
    variant: 0, busy: false, changed: { ft:false, pr:false }
  };
}

function aiNeeds(row, part){
  if (!row.facts) return false;
  if (part === "pr" && !(_ai.canPr && _ai.opts.includePr)) return false;
  var cur = row[part];
  if (cur.approved) return false;                       // approved comments are never overwritten
  if (!cur.text) return true;
  if (_ai.opts.mode !== "unapproved") return false;     // default: only fill the empty ones
  if (cur.source === "manual" && !_ai.opts.replaceManual) return false;
  return true;
}
function aiPlan(){
  var plan = { rows: [], protectedCount: 0, noResults: 0 };
  _ai.rows.forEach(function(r){
    if (!r.facts){ plan.noResults++; return; }
    if (aiNeeds(r, "ft") || aiNeeds(r, "pr")) plan.rows.push(r); else plan.protectedCount++;
  });
  return plan;
}

/* ---------- talking to the server (never to an AI directly) ---------- */
function aiFactsPayload(row, ref){
  var f = row.facts;
  return { ref: ref, gender: f.gender, band: f.band, average: f.average, classAverage: f.classAverage, position: f.position, classSize: f.classSize,
    strongest: f.strongest, weakest: f.weakest, failing: f.failing, subjectsCount: f.subjectsCount, attendance: f.attendance, behaviour: f.behaviour, skills: f.skills };
}
function aiRequestBatch(rows, parts){
  var items = rows.map(function(r, i){ return aiFactsPayload(r, "s" + i); });
  var arm = byId(state.classArms, _ai.classArmId);
  var names = state.subjects.map(function(s){return s.name;});
  var timeout = new Promise(function(resolve){ setTimeout(function(){ resolve({ ok:false, code:"AI_TIMEOUT" }); }, 25000); });
  var call = apiCall("/ai-comments", { method:"POST", headers:{"Content-Type":"application/json"},
    body: JSON.stringify({ classArmId: _ai.classArmId, level: sectionName(arm.sectionId), term: termName(_ai.termId), parts: parts, items: items, subjectNames: names, variant: _ai.runId + ":" + rows.map(function(r){return r.variant;}).join("") }) })
    .then(function(j){
      if (j && j._networkError) return { ok:false, code:"AI_UNAVAILABLE" };
      if (j && j._httpStatus === 401) return { ok:false, code:"SESSION" };
      if (j && j._httpStatus === 403) return { ok:false, code:"FORBIDDEN", error:j.error };
      return j || { ok:false, code:"AI_UNAVAILABLE" };
    });
  return Promise.race([call, timeout]);
}
function aiWait(ms){ return new Promise(function(r){ setTimeout(r, ms); }); }

var AI_REASON = {
  AI_NOT_CONFIGURED: "AI is not set up yet",
  AI_AUTH: "the AI key was rejected - ask the administrator to check it",
  AI_MODEL: "the AI model name is no longer available - ask the administrator to update it",
  AI_RATE_LIMIT: "the free AI limit was reached",
  AI_TIMEOUT: "the AI service was too slow",
  AI_UNAVAILABLE: "the AI service could not be reached"
};

/* writes a comment into a row part */
function aiSetPart(row, part, text, source){
  row[part] = { text: text, source: source, approved: false };
  row.changed[part] = true;
}
function aiUseTemplate(row, part){
  var kind = part === "pr" ? "principal" : "form";
  var text = aiLocalComment(kind, row.facts, row.first, row.variant, row.id + "|" + _ai.runId);
  // keep the class's comments different from one another
  var tries = 0;
  while (tries < 6 && aiDuplicateOf(row, part, text)){ row.variant++; text = aiLocalComment(kind, row.facts, row.first, row.variant, row.id + "|" + _ai.runId); tries++; }
  aiSetPart(row, part, text, "template");
}
function aiDuplicateOf(row, part, text){
  var low = text.toLowerCase();
  return _ai.rows.some(function(o){ return o !== row && o[part].text && o[part].text.toLowerCase() === low; });
}
function aiApplyAi(row, part, text){
  text = String(text).replace(/\{\{NAME\}\}/g, row.first).trim();
  var max = AI_LIMITS[part === "pr" ? "principal" : "form"];
  if (!text || text.length > max || aiDuplicateOf(row, part, text)) return false;
  aiSetPart(row, part, text, "ai");
  return true;
}

/* One batch: ask the AI, fall back to templates for anything it could not do. */
function aiProcessBatch(rows, tries){
  tries = tries || 0;
  var needFt = rows.some(function(r){return aiNeeds(r,"ft");}), needPr = rows.some(function(r){return aiNeeds(r,"pr");});
  var parts = []; if (needFt) parts.push("form"); if (needPr) parts.push("principal");
  var useTemplates = function(reasonCode){
    rows.forEach(function(r){
      ["ft","pr"].forEach(function(p){ if (aiNeeds(r,p)){ aiUseTemplate(r,p); _ai.usedLocal++; } });
    });
    if (reasonCode) _ai.notes[reasonCode] = (_ai.notes[reasonCode] || 0) + rows.length;
  };
  if (!parts.length || _ai.aiOff) { useTemplates(_ai.aiOff ? _ai.aiOffCode : null); return Promise.resolve(); }

  return aiRequestBatch(rows, parts).then(function(res){
    if (res && res.ok){
      _ai.provider = res.provider || _ai.provider; _ai.failStreak = 0;
      var by = {}; (res.results || []).forEach(function(x){ by[x.ref] = x; });
      rows.forEach(function(r, i){
        var got = by["s" + i] || {};
        [["ft","form"],["pr","principal"]].forEach(function(pp){
          var part = pp[0], key = pp[1];
          if (!aiNeeds(r, part)) return;
          if (got[key] && aiApplyAi(r, part, got[key])) _ai.usedAi++;
          else { aiUseTemplate(r, part); _ai.usedLocal++; _ai.notes.AI_CHECK = (_ai.notes.AI_CHECK || 0) + 1; }
        });
      });
      return;
    }
    var code = (res && res.code) || "AI_UNAVAILABLE";
    if (code === "SESSION"){ _ai.cancel = true; _ai.sessionLost = true; return; }
    if (code === "FORBIDDEN"){ _ai.cancel = true; _ai.forbidden = (res && res.error) || "You do not have permission for this."; return; }
    if (code === "AI_NOT_CONFIGURED" || code === "AI_AUTH" || code === "AI_MODEL"){ _ai.aiOff = true; _ai.aiOffCode = code; useTemplates(code); return; }
    if (code === "AI_RATE_LIMIT" && tries < 2){
      var secs = Math.min(20, Math.max(4, Number(res.retryAfter) || 10));
      _ai.waitNote = "AI limit reached - waiting " + secs + "s before continuing...";
      aiUpdateProgress();
      return aiWait(secs * 1000).then(function(){ _ai.waitNote = ""; return aiProcessBatch(rows, tries + 1); });
    }
    if (tries < 1 && (code === "AI_TIMEOUT" || code === "AI_UNAVAILABLE")) return aiWait(1200).then(function(){ return aiProcessBatch(rows, tries + 1); });
    _ai.failStreak++;
    if (_ai.failStreak >= 3){ _ai.aiOff = true; _ai.aiOffCode = code; }
    useTemplates(code);
  });
}

/* ---------- the run ---------- */
function aiStartRun(){
  if (!_ai || _ai.phase === "running") return;                 // no duplicate generation
  if (_aiBusyClass[_ai.classArmId]){ toast("A generation is already running for this class.", "warn"); return; }
  var plan = aiPlan();
  if (!plan.rows.length){ toast("Nothing to generate - every student already has an approved or protected comment.", "warn"); return; }
  _aiBusyClass[_ai.classArmId] = true;
  _ai.phase = "running"; _ai.cancel = false; _ai.done = 0; _ai.total = plan.rows.length;
  _ai.usedAi = 0; _ai.usedLocal = 0; _ai.notes = {}; _ai.failStreak = 0; _ai.aiOff = !_ai.status.configured; _ai.aiOffCode = "AI_NOT_CONFIGURED";
  _ai.runId = Date.now().toString(36);
  aiRender();
  var queue = plan.rows.slice(), batches = [];
  while (queue.length) batches.push(queue.splice(0, AI_BATCH));
  var i = 0;
  var next = function(){
    if (!_ai || _ai.cancel || i >= batches.length) return Promise.resolve();
    var b = batches[i++];
    return aiProcessBatch(b).then(function(){
      if (_ai && !_ai.sessionLost && !_ai.forbidden){ _ai.done += b.length; aiUpdateProgress(); }
      return aiWait(_ai && !_ai.aiOff ? 700 : 0).then(next);
    });
  };
  return next().then(aiFinishRun, function(err){ console.error(err); aiFinishRun(); });
}
function aiFinishRun(){
  _aiBusyClass[_ai ? _ai.classArmId : ""] = false;
  if (!_ai) return;
  _ai.phase = "review";
  if (_ai.sessionLost) toast("Your session has expired - sign in again. Nothing was lost on this screen.", "error");
  else if (_ai.forbidden) toast(_ai.forbidden, "error");
  aiRender();
}
function aiCancelRun(){ if (_ai) { _ai.cancel = true; _ai.waitNote = "Stopping after this batch..."; aiUpdateProgress(); } }

/* ---------- dialog ---------- */
function openAiCommentsDialog(classArmId){
  if (!aiCanFormComment(classArmId)){ toast("You can only generate comments for your own class.", "error"); return; }
  var sessionId = state.currentSessionId, termId = state.currentTermId;
  var ov = computeClassOverview(classArmId, sessionId, termId);
  var ctx = { classArmId: classArmId, sessionId: sessionId, termId: termId, ov: ov };
  _ai = {
    classArmId: classArmId, sessionId: sessionId, termId: termId, ov: ov, canPr: aiCanPrincipalComment(),
    rows: ov.students.map(function(r){ return aiNewRow(r.student, ctx); }).sort(function(a,b){ return a.name.localeCompare(b.name); }),
    opts: { mode: "empty", includePr: aiCanPrincipalComment(), replaceManual: false },
    phase: "setup", done: 0, total: 0, status: { checked:false, configured:false, providers:[] },
    usedAi: 0, usedLocal: 0, notes: {}, runId: "x", dirty: false, provider: ""
  };
  openModal('<div id="ai-shell"></div>', { wide:true });
  var overlay = el("modal-root").querySelector(".modal-overlay");
  if (overlay) overlay.onclick = function(e){ if (e.target === this) aiClose(); };
  aiRender();
  apiCall("/ai-comments", { method:"GET" }).then(function(j){
    if (!_ai) return;
    _ai.status = { checked:true, configured: !!(j && j.ok && j.configured), providers: (j && j.providers) || [] };
    if (_ai.phase === "setup") aiRender();
  });
}
function aiClose(){
  if (_ai && _ai.phase === "running"){ toast("Generation is running - press Stop first.", "warn"); return; }
  if (_ai && _ai.dirty && !window.confirm("You have comments that are not saved yet. Close without saving?")) return;
  _ai = null; closeModal();
}

function aiChip(part, row){
  var c = row[part], out = "";
  if (c.source === "ai") out += '<span class="chip">AI</span> ';
  else if (c.source === "template") out += '<span class="chip">Smart template</span> ';
  else if (c.source === "manual" && c.text) out += '<span class="chip chip-warn">Hand-written</span> ';
  if (c.approved) out += '<span class="chip chip-good">Approved</span>';
  else if (c.text) out += '<span class="chip chip-warn">Not approved</span>';
  return out;
}

function aiRender(){
  var shell = el("ai-shell"); if (!shell || !_ai) return;
  var arm = byId(state.classArms, _ai.classArmId);
  var head = '<div class="modal-header"><h3>AI Comments &mdash; '+escapeHtml(arm ? arm.name : "")+'</h3><button class="icon-btn" onclick="aiClose()">'+ICONS("x")+'</button></div>';
  if (_ai.phase === "setup") shell.innerHTML = head + aiSetupHtml();
  else if (_ai.phase === "running") shell.innerHTML = head + aiRunningHtml();
  else shell.innerHTML = head + aiReviewHtml();
}

function aiSetupHtml(){
  var plan = aiPlan(), st = _ai.status;
  var banner = !st.checked ? '<div class="banner">Checking the AI service...</div>' :
    st.configured ? '<div class="banner banner-info"><strong>AI is ready</strong> ('+escapeHtml(st.providers.join(" + "))+'). Student names, admission numbers and photos are <strong>never</strong> sent &mdash; only anonymous marks and ratings.</div>' :
    '<div class="banner banner-warn"><strong>AI is not connected yet.</strong> The built-in smart writer will be used instead &mdash; it works offline and uses the same records. An administrator can connect a free AI service (see docs/ai-comments.md).</div>';
  var o = _ai.opts;
  var n = plan.rows.length;
  return '<div class="modal-body">'+banner+
    '<div class="stat-grid stat-grid-compact">'+statCard("Students", _ai.rows.length)+statCard("To generate", n, n?"info":"")+statCard("Kept as they are", plan.protectedCount, "")+statCard("No results yet", plan.noResults, plan.noResults?"warn":"")+'</div>'+
    '<h4 class="section-title" style="margin-top:18px">What should be generated?</h4>'+
    '<label class="checkbox-row"><input type="radio" name="ai-mode" '+(o.mode==="empty"?'checked':'')+' onchange="aiSetOpt(\'mode\',\'empty\')"/> Only students who have no comment yet <span class="muted small">(recommended)</span></label>'+
    '<label class="checkbox-row" style="margin-top:8px"><input type="radio" name="ai-mode" '+(o.mode==="unapproved"?'checked':'')+' onchange="aiSetOpt(\'mode\',\'unapproved\')"/> Replace every comment that is not approved</label>'+
    (o.mode==="unapproved" ? '<label class="checkbox-row" style="margin:8px 0 0 26px"><input type="checkbox" '+(o.replaceManual?'checked':'')+' onchange="aiSetOpt(\'replaceManual\',this.checked)"/> Also replace comments that were typed by hand</label>' : '')+
    (_ai.canPr ? '<label class="checkbox-row" style="margin-top:14px"><input type="checkbox" '+(o.includePr?'checked':'')+' onchange="aiSetOpt(\'includePr\',this.checked)"/> Also write the Principal\'s comment</label>' : '<p class="muted small" style="margin-top:14px">Principal\'s comments are written by the Principal or an Admin.</p>')+
    '<p class="muted small" style="margin-top:14px">Approved comments are <strong>never</strong> overwritten. Nothing is saved until you press <em>Save comments</em>, so you can read, edit and approve everything first.</p>'+
  '</div>'+
  '<div class="modal-footer"><button class="btn btn-ghost" onclick="aiClose()">Cancel</button>'+
    '<button class="btn btn-primary" '+((n && st.checked)?'':'disabled')+' onclick="aiStartRun()">Generate for '+n+' student'+(n===1?'':'s')+'</button></div>';
}
function aiSetOpt(k, v){ _ai.opts[k] = v; aiRender(); }

function aiRunningHtml(){
  return '<div class="modal-body"><div class="ai-progress">'+
    '<div class="ai-progress-text" id="ai-progress-text"></div>'+
    '<div class="progress-bar ai-bar"><span id="ai-progress-bar" style="width:0%"></span></div>'+
    '<div class="muted small" id="ai-progress-note"></div></div>'+
    '<p class="muted small">Please keep this window open. Comments are prepared in small groups; you can stop at any time and keep what is done.</p></div>'+
    '<div class="modal-footer"><button class="btn btn-secondary" onclick="aiCancelRun()">Stop</button></div>';
}
function aiUpdateProgress(){
  var t = el("ai-progress-text"); if (!t || !_ai) return;
  t.textContent = _ai.done + "/" + _ai.total + " students completed";
  var b = el("ai-progress-bar"); if (b) b.style.width = (_ai.total ? Math.round(_ai.done / _ai.total * 100) : 0) + "%";
  var n = el("ai-progress-note");
  if (n) n.textContent = _ai.waitNote || (_ai.aiOff ? "Using the built-in smart writer..." : _ai.provider ? "Writing with " + _ai.provider + "..." : "Starting...");
}

function aiRowHtml(i){
  var r = _ai.rows[i];
  var field = function(part, label, max, allowed){
    if (!allowed) return "";
    var c = r[part];
    var over = c.text.length > max;
    return '<div class="ai-field">'+
      '<div class="ai-field-head"><span class="field-label">'+label+'</span><span id="ai-chips-'+part+'-'+i+'">'+aiChip(part, r)+'</span></div>'+
      '<textarea class="field-input" rows="3" id="ai-text-'+part+'-'+i+'" oninput="aiEdit('+i+',\''+part+'\',this)" placeholder="'+(r.facts?'Write a comment, or press Regenerate...':'Write a comment by hand...')+'">'+escapeHtml(c.text)+'</textarea>'+
      '<div class="ai-actions">'+
        '<button class="btn btn-sm btn-ghost" '+((r.facts && !r.busy)?'':'disabled')+' onclick="aiRegen('+i+',\''+part+'\')">'+(c.text?'Regenerate':'Generate')+'</button>'+
        '<button class="btn btn-sm '+(c.approved?'btn-secondary':'btn-primary')+'" '+(c.text?'':'disabled')+' onclick="aiToggleApprove('+i+',\''+part+'\')">'+(c.approved?'Unapprove':'Approve')+'</button>'+
        '<span class="ai-count'+(over?' ai-over':'')+'" id="ai-count-'+part+'-'+i+'">'+c.text.length+'/'+max+'</span></div></div>';
  };
  return '<div class="ai-row" id="ai-row-'+i+'">'+
    '<div class="ai-row-head"><strong>'+escapeHtml(r.name)+'</strong>'+
      (r.facts ? '<span class="muted small">Average '+r.average+'% &middot; '+aiBandLabel(r.facts.band)+(r.position?' &middot; Position '+ordinal(r.position):'')+'</span>' : '<span class="chip chip-warn">No results yet</span>')+'</div>'+
    field("ft", "Form Teacher's Comment", AI_LIMITS.form, true)+
    field("pr", "Principal's Comment", AI_LIMITS.principal, _ai.canPr)+'</div>';
}

function aiCounts(){
  var c = { ai:0, tpl:0, approved:0, total:0, unsaved:0 };
  _ai.rows.forEach(function(r){
    ["ft","pr"].forEach(function(p){
      if (p === "pr" && !_ai.canPr) return;
      var x = r[p]; if (!x.text) return;
      c.total++; if (x.source==="ai") c.ai++; else if (x.source==="template") c.tpl++; if (x.approved) c.approved++;
      if (r.changed[p]) c.unsaved++;
    });
  });
  return c;
}
function aiReviewHtml(){
  var c = aiCounts(), notes = [];
  var N = _ai.notes || {};
  var fallbackN = 0; Object.keys(N).forEach(function(k){ fallbackN += N[k]; });
  if (_ai.usedLocal || fallbackN){
    var why = Object.keys(N).filter(function(k){return AI_REASON[k];}).map(function(k){return AI_REASON[k];});
    notes.push('<div class="banner banner-warn">'+(_ai.usedAi? _ai.usedAi+' comment(s) were written by AI and ':'')+_ai.usedLocal+' by the built-in smart writer'+(why.length?' because '+escapeHtml(why[0]):'')+'. Please read them, and use <em>Regenerate</em> later to try the AI again.</div>');
  }
  if (_ai.cancel && !_ai.sessionLost && !_ai.forbidden) notes.push('<div class="banner">Generation was stopped early. Students not yet done keep their existing comments.</div>');
  var list = _ai.rows.map(function(r, i){ return aiRowHtml(i); }).join("");
  return '<div class="modal-body">'+notes.join("")+
    '<div class="ai-summary" id="ai-summary">'+aiSummaryHtml(c)+'</div>'+
    '<div class="ai-bulk"><button class="btn btn-sm btn-secondary" onclick="aiApproveAll()">Approve all</button>'+
      '<button class="btn btn-sm btn-secondary" onclick="aiRegenAll()">Regenerate all not approved</button>'+
      '<button class="btn btn-sm btn-ghost" onclick="aiBackToSetup()">Options</button></div>'+
    '<div class="ai-list">'+list+'</div></div>'+
    '<div class="modal-footer"><span class="muted small" id="ai-footnote">'+(c.unsaved? c.unsaved+' unsaved change(s)':'All saved')+'</span>'+
      '<button class="btn btn-ghost" onclick="aiClose()">Close</button>'+
      '<button class="btn btn-primary" onclick="aiSave()">Save comments</button></div>';
}
function aiSummaryHtml(c){
  return '<span class="chip">'+c.total+' comments</span> <span class="chip">'+c.ai+' AI</span> <span class="chip">'+c.tpl+' smart template</span> <span class="chip chip-good">'+c.approved+' approved</span>';
}
function aiBackToSetup(){ _ai.phase = "setup"; aiRender(); }

function aiRefreshRow(i){
  var node = el("ai-row-" + i); if (!node) return;
  node.outerHTML = aiRowHtml(i);
  aiRefreshSummary();
}
function aiRefreshSummary(){
  var s = el("ai-summary"), c = aiCounts();
  if (s) s.innerHTML = aiSummaryHtml(c);
  var f = el("ai-footnote"); if (f) f.textContent = c.unsaved ? c.unsaved + " unsaved change(s)" : "All saved";
}

/* ---------- editing, approving, regenerating ---------- */
function aiEdit(i, part, ta){
  var r = _ai.rows[i], c = r[part], v = ta.value;
  if (v === c.text) return;
  r[part] = { text: v.trim() ? v : "", source: v.trim() ? "manual" : "", approved: false };   // an edit always needs re-approval
  r.changed[part] = true; _ai.dirty = true;
  var chips = el("ai-chips-" + part + "-" + i); if (chips) chips.innerHTML = aiChip(part, r);
  var max = AI_LIMITS[part === "pr" ? "principal" : "form"];
  var cnt = el("ai-count-" + part + "-" + i);
  if (cnt){ cnt.textContent = v.length + "/" + max; cnt.className = "ai-count" + (v.length > max ? " ai-over" : ""); }
  aiRefreshSummary();
}
function aiToggleApprove(i, part){
  var r = _ai.rows[i], c = r[part]; if (!c.text) return;
  c.approved = !c.approved; r.changed[part] = true; _ai.dirty = true;
  aiRefreshRow(i);
}
function aiApproveAll(){
  _ai.rows.forEach(function(r){
    ["ft","pr"].forEach(function(p){
      if (p === "pr" && !_ai.canPr) return;
      if (r[p].text && !r[p].approved){ r[p].approved = true; r.changed[p] = true; _ai.dirty = true; }
    });
  });
  aiRender();
  toast("All comments approved - press Save comments to keep them.");
}
function aiRegen(i, part){
  var r = _ai.rows[i], c = r[part];
  if (!r.facts || r.busy) return;
  if (c.approved && !window.confirm("This comment is approved. Un-approve it and write a new one?")) return;
  if (c.text && c.source === "manual" && !window.confirm("Replace the comment you wrote by hand?")) return;
  if (_aiBusyClass[_ai.classArmId]) { toast("Please wait for the current generation to finish.", "warn"); return; }
  r.busy = true; _aiBusyClass[_ai.classArmId] = true;
  r.variant++; c.approved = false; r[part] = { text: c.text, source: c.source, approved: false };
  var savedMode = _ai.opts.mode, savedManual = _ai.opts.replaceManual, savedPr = _ai.opts.includePr;
  _ai.opts.mode = "unapproved"; _ai.opts.replaceManual = true; _ai.opts.includePr = _ai.canPr;
  // generate only the requested part for this one student
  var other = part === "ft" ? "pr" : "ft", keepOther = r[other];
  r[other] = { text: keepOther.text, source: keepOther.source, approved: true };   // approved = untouched by this run
  aiRefreshRow(i);
  aiProcessBatch([r]).then(function(){
    r[other] = keepOther;
    r.busy = false; _aiBusyClass[_ai.classArmId] = false;
    _ai.opts.mode = savedMode; _ai.opts.replaceManual = savedManual; _ai.opts.includePr = savedPr;
    _ai.dirty = true; aiRefreshRow(i);
  });
}
function aiRegenAll(){
  var n = 0;
  _ai.rows.forEach(function(r){ ["ft","pr"].forEach(function(p){ if (r.facts && !(p==="pr" && !_ai.canPr) && !r[p].approved && !(r[p].source==="manual" && r[p].text)) n++; }); });
  if (!n){ toast("Nothing to regenerate - everything is approved or hand-written.", "warn"); return; }
  if (!window.confirm("Write new comments for " + n + " comment(s) that are not approved? Approved and hand-written comments are kept.")) return;
  _ai.opts.mode = "unapproved"; _ai.opts.replaceManual = false;
  _ai.rows.forEach(function(r){ r.variant++; });
  aiStartRun();
}

/* ---------- saving into the school record (the existing studentComments) ---------- */
function aiSave(){
  if (!_ai) return;
  var changedStudents = 0, now = Date.now();
  var tooLong = 0;
  _ai.rows.forEach(function(r){
    var key = r.key, cur = state.studentComments[key] || {}, touched = false;
    if (r.changed.ft){
      cur.formTeacherComment = r.ft.text; cur.ftSource = r.ft.source || ""; cur.ftApproved = !!r.ft.approved; cur.ftAt = now; touched = true;
      if (r.ft.text.length > AI_LIMITS.form) tooLong++;
    }
    if (r.changed.pr && _ai.canPr){
      cur.principalComment = r.pr.text; cur.prSource = r.pr.source || ""; cur.prApproved = !!r.pr.approved; cur.prAt = now; touched = true;
      if (r.pr.text.length > AI_LIMITS.principal) tooLong++;
    }
    if (touched){ state.studentComments[key] = cur; changedStudents++; r.changed = { ft:false, pr:false }; }
  });
  if (!changedStudents){ toast("No changes to save."); return; }
  addAudit(state, "Class comments saved", classArmName(_ai.classArmId) + " - " + changedStudents + " student(s)");
  _ai.dirty = false;
  toast("Comments saved for " + changedStudents + " student(s)." + (tooLong ? " Some are long and may look crowded on the report card." : ""));
  scheduleSave();
  aiRefreshSummary();
  renderApp();
  // renderApp rebuilds the page behind the dialog; keep the dialog open for further edits
}
/* ==========================================================================
   12 - ADMIN / PRINCIPAL APPROVAL QUEUE
   ========================================================================== */

/* Keep a compact, durable lifecycle trail alongside the current approval state.
   Older records without history remain readable through legacyApprovalEvents(). */
function appendClassApprovalEvent(approval, event){
  var next = Object.assign({}, approval || {});
  var history = Array.isArray(next.history) ? next.history.slice() : [];
  history.push({
    action: String(event.action || "Status updated"),
    status: String(event.status || next.status || "IN_PROGRESS"),
    by: event.by || null,
    at: Number(event.at || Date.now()),
    reason: event.reason ? String(event.reason).trim() : ""
  });
  next.history = history.slice(-30);
  return next;
}

function legacyApprovalEvents(approval){
  var a = approval || {}, events = [];
  if (a.reviewedAt) events.push({action:"Form Teacher approval",status:"FORM_APPROVED",by:a.reviewedBy,at:a.reviewedAt});
  if (a.publishedAt) events.push({action:"Results published",status:"PUBLISHED",by:a.publishedBy,at:a.publishedAt});
  if (a.reopenedAt) events.push({action:"Results reopened",status:"FORM_APPROVED",by:a.reopenedBy,at:a.reopenedAt,reason:a.reopenReason||""});
  return (Array.isArray(a.history) ? a.history : []).length ? a.history : events;
}

function showClassApprovalHistory(classArmId){
  var key = [classArmId, state.currentSessionId, state.currentTermId].join("::");
  var approval = (state.classApproval || {})[key] || {};
  var events = legacyApprovalEvents(approval).slice().reverse();
  var rows = events.map(function(item){
    var actor = (state.users || []).find(function(u){return u.id===item.by;});
    var when = item.at ? new Date(item.at).toLocaleString() : "—";
    return '<tr><td>'+escapeHtml(when)+'</td><td>'+escapeHtml(item.action)+'</td><td>'+escapeHtml(statusLabel(item.status))+'</td><td>'+escapeHtml(actor ? actor.name : (item.by || "—"))+'</td><td>'+escapeHtml(item.reason || "—")+'</td></tr>';
  }).join("");
  openModal('<div class="modal-header"><h3>Approval History — '+escapeHtml(classArmName(classArmId))+'</h3><button class="icon-btn" onclick="closeModal()">'+ICONS("x")+'</button></div>'+
    '<div class="modal-body">'+(rows ? '<div class="table-wrap"><table class="data-table"><thead><tr><th>Date</th><th>Action</th><th>Status</th><th>By</th><th>Reason</th></tr></thead><tbody>'+rows+'</tbody></table></div>' : '<div class="empty-state"><h3>No approval activity yet</h3><p>New approval actions will appear here.</p></div>')+'</div>',{wide:true});
}

function renderApprovalsView(){
  var user = state.currentUser;
  assertPermission(isWholeSchoolRole(user.role), "Only Admin/Principal can access approvals.");
  var sessionId = state.currentSessionId, termId = state.currentTermId;

  var rows = state.classArms.filter(function(c){return c.active;}).map(function(ca){
    var key = [ca.id, sessionId, termId].join("::");
    var approval = state.classApproval[key] || { status:"IN_PROGRESS" };
    var ov = computeClassOverview(ca.id, sessionId, termId);
    return { ca:ca, approval:approval, ov:ov, key:key };
  });

  rows.sort(function(a,b){
    var order = { FORM_APPROVED:0, PUBLISHED:1, LOCKED:2, IN_PROGRESS:3 };
    return (order[a.approval.status]||9) - (order[b.approval.status]||9);
  });

  var eligibleCount = rows.filter(function(r){return r.approval.status==="FORM_APPROVED";}).length;

  var tableRows = rows.map(function(r){
    var canPublishRow = r.approval.status==="FORM_APPROVED" && canPublish(user);
    var canReopen = (r.approval.status==="PUBLISHED" || r.approval.status==="LOCKED") && (user.role==="SUPER_ADMIN" || user.role==="ADMIN");
    return '<tr><td>'+(canPublishRow ? '<input type="checkbox" class="approval-check" value="'+r.ca.id+'"/>' : '')+'</td>'+
      '<td>'+escapeHtml(r.ca.name)+' <span class="muted small">('+sectionName(r.ca.sectionId)+')</span></td>'+
      '<td>'+r.ov.students.length+'</td>'+
      '<td>'+(r.ov.classAverage!==null?r.ov.classAverage+"%":"—")+'</td>'+
      '<td><span class="status-badge status-'+r.approval.status.toLowerCase()+'">'+statusLabel(r.approval.status)+'</span></td>'+
      '<td class="actions-cell">'+
        '<button class="btn btn-sm btn-ghost" onclick="showClassApprovalHistory(\''+r.ca.id+'\')">History</button>'+
        '<button class="btn btn-sm btn-ghost" onclick="goto(\'form-review\',{classArmId:\''+r.ca.id+'\'})">View</button>'+
        (canPublishRow ? '<button class="btn btn-sm btn-primary" onclick="publishClass(\''+r.ca.id+'\')">Publish</button>' : '')+
        (canReopen ? '<button class="btn btn-sm btn-secondary" onclick="reopenClass(\''+r.ca.id+'\')">Reopen</button>' : '')+
      '</td></tr>';
  }).join("");

  return ''+
  '<div class="page-header"><h2>Result Approvals</h2><p>'+escapeHtml(sessionName(sessionId))+' &middot; '+escapeHtml(termName(termId))+' &middot; '+eligibleCount+' class(es) awaiting final approval</p></div>'+
  (eligibleCount && canPublish(user) ? '<div class="filter-bar">'+
      '<button class="btn btn-secondary" onclick="publishSelectedClasses()">Publish Selected</button>'+
      '<button class="btn btn-primary" onclick="publishAllEligible()">Publish All Eligible ('+eligibleCount+')</button>'+
    '</div>' : '')+
  '<div class="card">'+
    '<div class="table-wrap"><table class="data-table"><thead><tr><th></th><th>Class</th><th>Students</th><th>Class Avg</th><th>Status</th><th>History / Actions</th></tr></thead><tbody>'+tableRows+'</tbody></table></div>'+
  '</div>';
}

/* Core publish action with no confirm/toast of its own, so bulk actions can
   loop it once and show a single summary instead of one dialog per class. */
function publishClassCore(classArmId){
  var user = state.currentUser;
  var key = [classArmId, state.currentSessionId, state.currentTermId].join("::");
  var now = Date.now();
  var current = Object.assign({}, state.classApproval[key] || {}, { status:"PUBLISHED", publishedBy:user.id, publishedAt:now });
  state.classApproval[key] = appendClassApprovalEvent(current, { action:"Results published", status:"PUBLISHED", by:user.id, at:now });
  subjectsForClassArm(byId(state.classArms, classArmId), state.currentTermId).forEach(function(su){
    var k = [classArmId, su.id, state.currentSessionId, state.currentTermId].join("::");
    if (state.classSubjectStatus[k]==="ADMIN_REVIEW") state.classSubjectStatus[k] = "PUBLISHED";
  });
  addAudit(state, "Results published", classArmName(classArmId));
}

function publishClass(classArmId){
  assertPermission(canPublish(state.currentUser), "Only Admin/Principal/Super Admin can publish results.");
  if (!window.confirm("Publish this class's results? This will lock scores from further teacher edits.")) return;
  publishClassCore(classArmId);
  toast("Results published and locked.");
  scheduleSave(); renderApp();
}

function publishSelectedClasses(){
  assertPermission(canPublish(state.currentUser), "Only Admin/Principal/Super Admin can publish results.");
  var ids = qsa(".approval-check:checked").map(function(cb){return cb.value;});
  if (!ids.length){ toast("Select at least one class first.", "warn"); return; }
  if (!window.confirm("Publish "+ids.length+" selected class(es)? This will lock their scores from further teacher edits.")) return;
  ids.forEach(publishClassCore);
  toast(ids.length+" class(es) published and locked.");
  scheduleSave(); renderApp();
}

function publishAllEligible(){
  assertPermission(canPublish(state.currentUser), "Only Admin/Principal/Super Admin can publish results.");
  var sessionId = state.currentSessionId, termId = state.currentTermId;
  var eligible = state.classArms.filter(function(ca){
    var key = [ca.id, sessionId, termId].join("::");
    var approval = state.classApproval[key] || { status:"IN_PROGRESS" };
    return ca.active && approval.status==="FORM_APPROVED";
  });
  if (!eligible.length){ toast("No classes are currently ready to publish.", "warn"); return; }
  if (!window.confirm("Publish ALL "+eligible.length+" eligible class(es)? This will lock their scores from further teacher edits.")) return;
  eligible.forEach(function(ca){ publishClassCore(ca.id); });
  toast(eligible.length+" class(es) published and locked.");
  scheduleSave(); renderApp();
}

function reopenClass(classArmId){
  var user = state.currentUser;
  assertPermission(user.role==="SUPER_ADMIN" || user.role==="ADMIN", "Only Admin/Super Admin can reopen published results.");
  var reason = window.prompt("Reason for reopening this class's results (required):", "");
  if (!reason){ toast("A reason is required to reopen results.", "error"); return; }
  var key = [classArmId, state.currentSessionId, state.currentTermId].join("::");
  var prev = state.classApproval[key];
  var now = Date.now();
  var reopened = Object.assign({}, prev || {}, { status:"FORM_APPROVED", reopenedBy:user.id, reopenedAt:now, reopenReason:reason,
    previousStatus:prev ? prev.status : null });
  state.classApproval[key] = appendClassApprovalEvent(reopened, { action:"Results reopened", status:"FORM_APPROVED", by:user.id, at:now, reason:reason });
  subjectsForClassArm(byId(state.classArms, classArmId), state.currentTermId).forEach(function(su){
    var k = [classArmId, su.id, state.currentSessionId, state.currentTermId].join("::");
    if (state.classSubjectStatus[k]==="PUBLISHED") state.classSubjectStatus[k] = "ADMIN_REVIEW";
  });
  addAudit(state, "Results reopened", classArmName(classArmId)+" — reason: "+reason);
  toast("Results reopened for correction.");
  scheduleSave(); renderApp();
}
/* ==========================================================================
   13 - REPORT CARDS: generation, preview, print
   Every report card is ONE fixed A4 portrait sheet (210 x 296.6 mm). The HTML
   is the same structure for all ten visual themes (colours, fonts, borders and
   header treatment live in styles.css as .rc-theme-* classes - see Settings ->
   Report Templates). A small "fit engine" (fitReportCards, below) measures the
   real rendered sheet in the user's own browser and picks the largest readable
   type size so that 5, 10, 15 or 25 subjects all fill the page neatly without
   ever spilling onto a second page. Academic calculations are NOT done here:
   everything comes from the engine (computeStudentOverall etc.).
   ========================================================================== */

function renderReportsView(){
  var user = state.currentUser;
  var allowedIds = accessibleClassArmIds(user);
  var vp = state.viewParams || {};
  var arms = state.classArms.filter(function(c){return c.active && allowedIds.indexOf(c.id)>-1;});
  var classArmId = vp.classArmId && allowedIds.indexOf(vp.classArmId)>-1 ? vp.classArmId : (arms[0]?arms[0].id:"");
  if (!classArmId) return '<div class="page-header"><h2>Report Cards</h2></div><div class="empty-state"><h3>No accessible class</h3></div>';

  var classOptions = arms.map(function(c){return '<option value="'+c.id+'"'+(c.id===classArmId?' selected':'')+'>'+escapeHtml(c.name)+'</option>';}).join("");
  var students = sortStudentsMaleFemaleAlphabetically(studentsInClassArm(classArmId));
  var classArm = byId(state.classArms, classArmId);

  var sectionTemplates = state.reportTemplates.filter(function(t){return t.active && t.sectionIds.indexOf(classArm.sectionId)>-1;});
  var templateOptions = sectionTemplates.map(function(t){
    return '<option value="'+t.id+'"'+(t.isDefault?' selected':'')+'>'+escapeHtml(t.name)+'</option>';
  }).join("");

  var rows = students.map(function(stu){
    var overall = computeStudentOverall(stu.id, classArmId, state.currentSessionId, state.currentTermId);
    return '<tr><td><input type="checkbox" class="report-check" value="'+stu.id+'"/></td>'+
      '<td>'+escapeHtml(stu.name)+'</td><td>'+escapeHtml(stu.admissionNo)+'</td>'+
      '<td>'+(overall.average!==null?overall.average+"%":"—")+'</td>'+
      '<td><button class="btn btn-sm btn-primary" onclick="previewReport(\''+stu.id+'\',\''+classArmId+'\')">Preview</button></td></tr>';
  }).join("");

  return ''+
  '<div class="page-header page-header-row"><div><h2>Report Cards</h2><p>'+escapeHtml(sessionName(state.currentSessionId))+' &middot; '+escapeHtml(termName(state.currentTermId))+'</p></div>'+
    '<select onchange="goto(\'reports\',{classArmId:this.value})">'+classOptions+'</select></div>'+
  '<div class="card">'+
    '<div class="card-header"><h3>'+classArmName(classArmId)+' — '+students.length+' student(s)</h3>'+
      '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">'+
      '<label class="muted small">Template:</label><select class="field-input field-input-sm" id="report-template-select">'+templateOptions+'</select>'+
      '<button class="btn btn-sm btn-secondary" onclick="printBulkReports(\''+classArmId+'\')">Print Selected</button>'+
      '<button class="btn btn-sm btn-primary" onclick="printWholeClass(\''+classArmId+'\')">Print Whole Class</button></div>'+
    '</div>'+
    (rows ? '<div class="table-wrap"><table class="data-table"><thead><tr><th></th><th>Name</th><th>Admission No.</th><th>Average</th><th></th></tr></thead><tbody>'+rows+'</tbody></table></div>'
      : '<div class="empty-state"><h3>No students in this class</h3></div>')+
  '</div>';
}

function selectedTemplateId(){
  var sel = el("report-template-select");
  return sel ? sel.value : null;
}

function pickReportTemplate(sectionId, forcedId){
  if (forcedId){
    var forced = byId(state.reportTemplates, forcedId);
    if (forced) return forced;
  }
  var t = state.reportTemplates.filter(function(t){return t.active && t.sectionIds.indexOf(sectionId)>-1 && t.isDefault;})[0];
  return t || state.reportTemplates.filter(function(t){return t.active && t.sectionIds.indexOf(sectionId)>-1;})[0] || state.reportTemplates[0];
}

/* ---------- small display helpers (presentation only) ---------- */

/* Only ever put a real picture in an <img>: "@media" markers (photo exists but
   has not loaded on this device yet) and junk must not draw a broken image. */
function rcImgSrc(v){
  return (typeof v === "string" && /^(data:image\/|https?:|blob:|\/|\.\/)/i.test(v)) ? escapeHtml(v) : "";
}
function rcInitial(s){ s = String(s||"").trim(); return s ? escapeHtml(s.charAt(0).toUpperCase()) : "&bull;"; }
function rcFormatDate(s){
  var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s||""));
  if (!m) return s || "";
  var months = ["January","February","March","April","May","June","July","August","September","October","November","December"];
  var mo = Number(m[2]);
  if (mo < 1 || mo > 12) return s;
  return Number(m[3]) + " " + months[mo-1] + " " + m[1];
}
function rcFormTeacherName(classArmId, sig){
  if (sig && sig.name) return sig.name;
  var a = (state.formTeacherAssignments||[]).filter(function(x){return x.classArmId===classArmId && x.active;})[0];
  return a ? userName(a.teacherId) : "";
}
function rcTier(n){ return n<=7 ? "a" : n<=11 ? "b" : n<=15 ? "c" : n<=20 ? "d" : "e"; }

/* Watermark used when the school has not uploaded a logo: a quiet crest. */
var RC_CREST_SVG = '<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round">'+
  '<path d="M50 5 89 19v29c0 22-16 38-39 47C27 86 11 70 11 48V19z"/>'+
  '<path d="M26 40c8-4 16-4 24 2 8-6 16-6 24-2v27c-8-4-16-4-24 2-8-6-16-6-24-2z"/><path d="M50 42v27"/>'+
  '<path d="M50 20l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z" stroke-width="1.6"/></svg>';

/* Renders the Skills/Behaviours rating grid: one row per domain, a tick under
   whichever column matches the student's rating (rating labels map to columns
   by position in state.ratingLevels: first label = highest number). The number
   of columns follows the school's own rating levels (5 by default). */
function domainGridHtml(title, domains, ratings){
  var levels = state.ratingLevels && state.ratingLevels.length ? state.ratingLevels : ["Excellent","Very Good","Good","Fair","Poor"];
  var cols = []; for (var v = levels.length; v >= 1; v--) cols.push(v);
  var headerCols = cols.map(function(v){ return '<th>'+v+'</th>'; }).join("");
  var rows = domains.filter(function(d){return d.active;}).map(function(d, i){
    var label = ratings ? ratings[d.id] : null;
    var idx = label ? levels.indexOf(label) : -1;
    var ratingValue = idx > -1 ? (levels.length - idx) : null;
    var cells = cols.map(function(v){
      return ratingValue===v ? '<td class="on">&#10003;</td>' : '<td></td>';
    }).join("");
    return '<tr><td>'+(i+1)+'. '+escapeHtml(d.name)+'</td>'+cells+'</tr>';
  }).join("");
  if (!rows) return "";
  return '<div class="rc-domain-block">'+
    '<table class="rc-domain-table"><thead><tr><th class="rc-domain-title">'+escapeHtml(title)+'</th>'+headerCols+'</tr></thead><tbody>'+rows+'</tbody></table></div>';
}

function rcTemplateSectionEnabled(template,key){ return !template || template[key] !== false; }

function generateReportCardHtml(studentId, classArmId, sessionId, termId, forcedTemplateId){
  var stu = byId(state.students, studentId);
  var classArm = byId(state.classArms, classArmId);
  var template = pickReportTemplate(classArm.sectionId, forcedTemplateId);
  var overall = computeStudentOverall(studentId, classArmId, sessionId, termId);
  var classOv = computeClassOverview(classArmId, sessionId, termId);
  var myPosRow = classOv.students.filter(function(r){return r.student.id===studentId;})[0];
  var commentKey = [studentId, sessionId, termId].join("::");
  var comments = state.studentComments[commentKey] || {};
  var domScores = state.domainScores[commentKey] || { affective:{}, psychomotor:{} };
  var attendance = state.attendance[commentKey] || {};
  var principalSig = state.signatures.filter(function(s){return s.role==="PRINCIPAL" && s.active;})[0];
  var formTeacherSig = formTeacherSignatureFor(classArmId);
  var grading = getGradingScheme(null, classArm);
  var term = byId(state.terms, termId);

  /* ---- subject table: which columns to show ---- */
  var classScheme = getAssessmentScheme(null, classArm);
  function activeComps(sch){
    return sch ? sch.components.filter(function(c){return c.active;}).sort(function(a,b){return a.order-b.order;}) : [];
  }
  var perSubject = overall.subjectRows.map(function(r){
    var sch = getAssessmentScheme(r.subject, classArm);
    return { row:r, comps:activeComps(sch) };
  });
  /* Header columns: the class scheme's components, unless some subject uses a
     scheme with MORE components - then the longest one, so no row is ever wider
     than its header. */
  var headerComps = activeComps(classScheme);
  perSubject.forEach(function(p){ if (p.comps.length > headerComps.length) headerComps = p.comps; });
  var hideComps = headerComps.length <= 1; // one column would just repeat the Total
  var compHeaderCols = hideComps ? "" : headerComps.map(function(c, i){
    var sameMax = perSubject.every(function(p){ return !p.comps[i] || p.comps[i].maxScore === c.maxScore; });
    return '<th>'+escapeHtml(c.name)+(sameMax && c.maxScore ? '<small>'+escapeHtml(String(c.maxScore))+'</small>' : '')+'</th>';
  }).join("");
  var showPosition = rcTemplateSectionEnabled(template,"showPosition");
  var showRemark = overall.subjectRows.some(function(r){
    return r.remark && String(r.remark).toLowerCase() !== String(r.grade).toLowerCase();
  });

  var subjectRows = perSubject.map(function(p){
    var r = p.row;
    var display = r.calc.hasAbsent ? "ABS" : r.calc.hasExcused ? "EXC" : (r.calc.isComplete ? r.calc.total : "—");
    var rec = getScoreRecord(studentId, r.subject.id, classArmId, sessionId, termId);
    var compCells = hideComps ? "" : headerComps.map(function(hc, i){
      var c = p.comps[i];
      if (!c) return '<td class="rc-na"></td>';
      var v = rec ? rec.components[c.id] : undefined;
      return '<td>'+((v===undefined||v===null)?"—":escapeHtml(String(v)))+'</td>';
    }).join("");
    var stat = getSubjectStatForStudent(classArmId, r.subject.id, sessionId, termId, studentId);
    var failed = r.calc.isComplete && !r.calc.hasAbsent && !r.calc.hasExcused && typeof r.calc.total === "number" &&
                 Number(r.subject.passMark) > 0 && r.calc.total < Number(r.subject.passMark);
    return '<tr><td class="rc-subject-name">'+escapeHtml(r.subject.name)+'</td>'+compCells+
      '<td class="rc-total'+(failed?' rc-fail':'')+'"><strong>'+display+'</strong></td><td class="rc-grade'+(failed?' rc-fail':'')+'">'+escapeHtml(r.grade)+'</td>'+
      '<td>'+(stat.classAverage!==null?stat.classAverage:"—")+'</td>'+
      (showPosition ? '<td>'+(stat.position?ordinal(stat.position):"—")+'</td>' : '')+
      (showRemark ? '<td class="rc-remark">'+escapeHtml(r.remark||"")+'</td>' : '')+'</tr>';
  }).join("");
  var colCount = 1 + (hideComps?0:headerComps.length) + (showPosition?4:3) + (showRemark?1:0);
  if (!subjectRows) subjectRows = '<tr><td colspan="'+colCount+'" class="rc-empty-row">No subjects recorded for this term.</td></tr>';

  /* ---- grading key ---- */
  var bands = grading ? grading.bands.slice().sort(function(a,b){return b.min-a.min;}) : [];
  var gradingLegend = bands.length ?
    '<table class="rc-key-table"><tbody>'+
      '<tr class="rc-key-grade"><th>Grade</th>'+bands.map(function(b){return '<td>'+escapeHtml(b.grade)+'</td>';}).join("")+'</tr>'+
      '<tr><th>Score</th>'+bands.map(function(b){return '<td>'+b.min+'&ndash;'+b.max+'</td>';}).join("")+'</tr>'+
      '<tr><th>Remark</th>'+bands.map(function(b){return '<td>'+escapeHtml(b.remark||"")+'</td>';}).join("")+'</tr>'+
    '</tbody></table>' : '';

  /* ---- skills / behaviours ---- */
  var skillsHtml = template.showAffective ? domainGridHtml("Skills", state.psychomotorDomains, domScores.psychomotor) : "";
  var behavHtml  = template.showAffective ? domainGridHtml("Behaviours", state.affectiveDomains, domScores.affective) : "";
  var levels = state.ratingLevels && state.ratingLevels.length ? state.ratingLevels : [];
  var ratingKey = levels.length ? '<div class="rc-rating-key"><b>Rating key:</b> '+levels.map(function(l,i){return (levels.length-i)+' = '+escapeHtml(l);}).join(" &nbsp;&bull;&nbsp; ")+'</div>' : '';
  var domainsHtml = (skillsHtml || behavHtml) ?
    '<div class="rc-domains"><div class="rc-two-col'+((skillsHtml && behavHtml)?'':' rc-one-col')+'">'+skillsHtml+behavHtml+'</div>'+ratingKey+'</div>' : '';

  /* ---- images ---- */
  var photoSrc = rcImgSrc(stu.photo), logoSrc = rcImgSrc(state.school.logo), stampSrc = rcImgSrc(state.school.stamp);
  var photoHtml = photoSrc ? '<img src="'+photoSrc+'" class="rc-photo" alt=""/>' : '<div class="rc-photo rc-photo-fallback">'+rcInitial(stu.name)+'</div>';
  var logoHtml = logoSrc ? '<img src="'+logoSrc+'" class="rc-logo" alt=""/>' : '<div class="rc-logo rc-logo-fallback">'+rcInitial(state.school.name||"L")+'</div>';
  var themeClass = "rc-theme-" + (template.style || "classic-navy");

  var totalFees = (Number(comments.nextFees)||0) + (Number(comments.examFee)||0);
  var nStudents = classOv.students.length;
  var posText = myPosRow && myPosRow.position ? ordinal(myPosRow.position) : "—";
  var ftName = rcFormTeacherName(classArmId, formTeacherSig);
  var deptId = stu.departmentId || classArm.departmentId || null;
  var deptName = deptId ? departmentName(deptId) : "";
  var sectionLabel = sectionName(classArm.sectionId) + (deptName ? " — " + deptName : "");
  var contact = [state.school.phone ? 'Tel: '+state.school.phone : '', state.school.email||'', state.school.website||''].filter(Boolean).map(escapeHtml).join(' &nbsp;&bull;&nbsp; ');

  function cell(label, value, span){ return '<div class="rc-c'+(span?' rc-s'+span:'')+'"><span>'+label+'</span><strong>'+value+'</strong></div>'; }
  function tile(label, value, cls){ return '<div class="rc-tile'+(cls?' '+cls:'')+'"><strong>'+value+'</strong><span>'+label+'</span></div>'; }

  var absent = attendance.absent;
  if ((absent===undefined||absent===null||absent==="") && typeof attendance.totalDays==="number" && typeof attendance.present==="number") absent = attendance.totalDays - attendance.present;
  var attVal = function(v){ return (v!==undefined && v!==null && v!=="") ? escapeHtml(String(v)) : "—"; };

  var perfTiles =
    tile("Total Score", (overall.allComplete ? overall.grandTotal : "—")) +
    tile("Average", (overall.average!==null ? overall.average+"%" : "—")) +
    (showPosition ? tile("Position", posText, "rc-tile-hero") : "") +
    tile("In Class", nStudents);
  var attTiles = template.showAttendance ?
    tile("Days Open", attVal(attendance.totalDays), "rc-tile-att") +
    tile("Present", attVal(attendance.present), "rc-tile-att") +
    tile("Absent", attVal(absent), "rc-tile-att") +
    (attendance.late ? tile("Late", attVal(attendance.late), "rc-tile-att") : "") : "";

  function signBlock(img, name, caption, extra){
    if (!rcTemplateSectionEnabled(template,"showSignatures")) return "";   // per-template option: hide the signature blocks
    return '<div class="rc-sign">'+
      '<div class="rc-sign-art">'+(img ? '<img src="'+img+'" class="sig-img" alt=""/>' : '<div class="sig-line"></div>')+(extra||"")+'</div>'+
      '<div class="rc-sign-line"></div>'+
      (name ? '<b class="rc-sign-name">'+escapeHtml(name)+'</b>' : '')+
      '<span class="rc-sign-cap">'+caption+'</span></div>';
  }
  var hdrNote = String(template && template.headerNote || "").trim().slice(0,140), ftrNote = String(template && template.footerNote || "").trim().slice(0,160);   // institutional remarks (plain text, escaped on output)
  var ftImg = formTeacherSig && formTeacherSig.image ? rcImgSrc(formTeacherSig.image) : "";
  var prImg = principalSig && principalSig.image ? rcImgSrc(principalSig.image) : "";

  return ''+
  '<div class="report-card '+themeClass+'" data-tier="'+rcTier(overall.subjectRows.length)+'" data-n="'+overall.subjectRows.length+'" data-section="'+escapeHtml(sectionName(classArm.sectionId))+'">'+
    '<div class="rc-watermark">'+(logoSrc ? '<img src="'+logoSrc+'" alt=""/>' : RC_CREST_SVG)+'</div>'+
    '<div class="rc-frame">'+
      '<i class="rc-corner rc-c-tl"></i><i class="rc-corner rc-c-tr"></i><i class="rc-corner rc-c-bl"></i><i class="rc-corner rc-c-br"></i>'+
      '<div class="rc-sheet">'+
        '<div class="rc-header">'+
          '<div class="rc-logo-wrap">'+logoHtml+'</div>'+
          '<div class="rc-school-info'+(String(state.school.name||"").length>46?' rc-name-xl':String(state.school.name||"").length>30?' rc-name-l':'')+'"><h1>'+escapeHtml(state.school.name)+'</h1>'+
            (state.school.address?'<p class="rc-address">'+escapeHtml(state.school.address)+'</p>':'')+
            (contact?'<p class="rc-contact">'+contact+'</p>':'')+
            (state.school.motto?'<p class="rc-motto">'+escapeHtml(state.school.motto)+'</p>':'')+'</div>'+
          '<div class="rc-photo-wrap'+(template.showPhoto?'':' rc-photo-off')+'">'+(template.showPhoto ? photoHtml : '')+'</div>'+
        '</div>'+
        '<div class="rc-title"><span class="rc-title-main">'+escapeHtml(termName(termId))+' Report Card</span>'+
          '<span class="rc-title-sub">'+escapeHtml(sectionName(classArm.sectionId))+' &middot; '+escapeHtml(sessionName(sessionId))+' Academic Session</span></div>'+
        (hdrNote ? '<div class="rc-inst-remark">'+escapeHtml(hdrNote)+'</div>' : '')+
        '<div class="rc-info-grid">'+
          cell("Student's Name", escapeHtml(stu.name), 5)+
          cell("Admission No.", escapeHtml(stu.admissionNo||"—"), 3)+
          cell("Class", escapeHtml(classArm.name), 4)+
          cell("Sex", escapeHtml(stu.gender||"—"), 2)+
          cell("Age", (calcAge(stu.dob)||"—"), 2)+
          cell("Term", escapeHtml(termName(termId)), 4)+
          cell("Session", escapeHtml(sessionName(sessionId)), 4)+
          cell("Next Term Begins", escapeHtml(rcFormatDate(term&&term.nextTermStartDate)||"—"), 4)+
          cell("Form Teacher", escapeHtml(ftName||"—"), 4)+
          cell("Section", escapeHtml(sectionLabel||"—"), 4)+
        '</div>'+
        (rcTemplateSectionEnabled(template,"showSummary") ? '<div class="rc-summary"><div class="rc-tiles rc-tiles-perf">'+perfTiles+'</div>'+(attTiles?'<div class="rc-tiles rc-tiles-att">'+attTiles+'</div>':'')+'</div>' : '')+
        (rcTemplateSectionEnabled(template,"showResults") ? '<div class="rc-results"><table class="rc-subject-table"><thead><tr><th class="rc-subject-head">Subject</th>'+compHeaderCols+'<th>Total</th><th>Grade</th><th>Class Avg</th>'+(showPosition?'<th>Position</th>':'')+(showRemark?'<th>Remark</th>':'')+'</tr></thead><tbody>'+subjectRows+'</tbody></table></div>' : '')+
        (rcTemplateSectionEnabled(template,"showGradingKey") && gradingLegend ? '<div class="rc-legend">'+gradingLegend+'</div>' : '')+
        (rcTemplateSectionEnabled(template,"showDomains") ? domainsHtml : '')+
        (rcTemplateSectionEnabled(template,"showComments") ? '<div class="rc-comments">'+
          '<div class="rc-comment"><span class="rc-label">Form Teacher\'s Comment</span><p>'+escapeHtml(comments.formTeacherComment||"—")+'</p>'+
            signBlock(ftImg, ftName, "Form Teacher's Signature")+'</div>'+
          '<div class="rc-comment"><span class="rc-label">Principal\'s Comment</span><p>'+escapeHtml(comments.principalComment||"—")+'</p>'+
            signBlock(prImg, principalSig&&principalSig.name, "Principal's Signature", stampSrc?'<img src="'+stampSrc+'" class="rc-stamp" alt=""/>':'')+'</div>'+
        '</div>' : '')+
        (template.showFees ? '<div class="rc-fees"><span class="rc-fees-title">Fees for Next Term</span><span>School Fee: <b>'+formatNaira(comments.nextFees||0)+'</b></span><span>Exam Fee: <b>'+formatNaira(comments.examFee||0)+'</b></span><span class="rc-fees-total">Total: <b>'+formatNaira(totalFees)+'</b></span></div>' : '')+
        (ftrNote ? '<div class="rc-inst-footer">'+escapeHtml(ftrNote)+'</div>' : '')+
        '<div class="rc-footer"><span>Not valid without the Principal\'s signature or the school stamp.</span><span>'+escapeHtml(state.school.name)+'</span></div>'+
      '</div>'+
    '</div>'+
  '</div>';
}

function ordinal(n){
  var s = ["th","st","nd","rd"], v = n%100;
  return n + (s[(v-20)%10]||s[v]||s[0]);
}

/* ==========================================================================
   FIT ENGINE - keeps every report card on exactly one A4 page.
   The sheet (.rc-sheet) is a flex column inside a fixed-size A4 card. We
   measure its real height in this browser (so the school's actual fonts and
   text lengths are taken into account) and choose, in this order:
     1. the largest font size (up to 12.6px) at which everything fits;
     2. if even 9.4px is too big (very many subjects), a "compact" layout with
        a slimmer header and tighter rhythm, down to a 7.6px floor;
     3. only past that floor (about 30+ subjects) a gentle uniform scale-down.
   Then spare height is shared out: table/skill rows get taller (capped) and
   the rest is spread evenly between sections - no big empty gaps at the foot.
   ========================================================================== */
var RC_FIT = { fsMax:12.6, fsComfort:9.4, fsMin:7.6, zMin:0.55 };

/* Fits = no vertical overflow, and nothing wider than the sheet. Header bands
   may deliberately bleed sideways into the frame's own padding (full-width
   banners), so that much horizontal spill is allowed; anything more is real. */
function rcFits(sheet, bleed){
  return sheet.scrollHeight <= sheet.clientHeight + 0.5 && sheet.scrollWidth <= sheet.clientWidth + (bleed||0) + 0.5;
}
function fitReportCard(card){
  var sheet = card.querySelector(".rc-sheet");
  if (!sheet) return null;
  var frame = sheet.parentNode, bleed = 0;
  try { bleed = parseFloat(window.getComputedStyle(frame).paddingRight) || 0; } catch (e) {}
  function set(k, v){ card.style.setProperty(k, v); }
  function clear(){ ["--fs","--rg","--cg","--z"].forEach(function(k){ card.style.removeProperty(k); }); card.removeAttribute("data-compact"); }
  /* largest value in [lo,hi] (to 0.1) for which fits() is true; null if even lo fails */
  function largest(lo, hi, apply){
    apply(hi); if (rcFits(sheet, bleed)) return hi;
    apply(lo); if (!rcFits(sheet, bleed)) return null;
    for (var i=0; i<7 && hi-lo>0.1; i++){
      var mid = (lo+hi)/2; apply(mid);
      if (rcFits(sheet, bleed)) lo = mid; else hi = mid;
    }
    apply(lo); return lo;
  }
  var applyFs = function(v){ set("--fs", v.toFixed(2)+"px"); };
  clear();
  var mode = "ok", fs = largest(RC_FIT.fsComfort, RC_FIT.fsMax, applyFs);
  if (fs === null){
    card.setAttribute("data-compact","1"); mode = "compact";
    fs = largest(RC_FIT.fsMin, RC_FIT.fsComfort, applyFs);
    if (fs === null){
      fs = RC_FIT.fsMin; applyFs(fs);
      var z = largest(RC_FIT.zMin, 1, function(v){ set("--z", v.toFixed(3)); });
      if (z === null){ set("--z", String(RC_FIT.zMin)); mode = "overflow"; } else mode = "scaled";
    }
  }
  /* spend spare height on roomier rows (never beyond ~3 lines per row) */
  var cap = fs * 0.55;
  if (mode === "ok" || mode === "compact"){
    var rg = largest(0, cap, function(v){ set("--rg", v.toFixed(2)+"px"); });
    if (rg === null) set("--rg", "0px");
    /* then more writing room in the comment boxes (capped); whatever is left
       is spread evenly between the sections by the flex layout */
    var cg = largest(0, fs * 4.5, function(v){ set("--cg", v.toFixed(2)+"px"); });
    if (cg === null) set("--cg", "0px");
  }
  card.setAttribute("data-fit", mode);
  card.setAttribute("data-fs", String(parseFloat(card.style.getPropertyValue("--fs"))||fs));
  return mode;
}
function fitReportCards(root){
  if (!root || !root.querySelectorAll) return;
  Array.prototype.slice.call(root.querySelectorAll(".report-card")).forEach(fitReportCard);
}

/* Cards must be laid out to be measured, but #print-area is display:none on
   screen. Measure them off-screen at the exact print width instead. */
function fitInPrintArea(pa){
  pa.classList.add("rc-measuring");
  try { fitReportCards(pa); } finally { pa.classList.remove("rc-measuring"); }
}

/* On-screen preview shows the true A4 sheet, scaled down to fit the window. */
function scaleReportPreview(){
  var body = qs(".report-preview-body");
  if (!body) return;
  var stage = qs(".rc-preview-stage", body), card = qs(".report-card", body);
  if (!stage || !card) return;
  var w = card.offsetWidth, h = card.offsetHeight;
  var avail = body.clientWidth - 24;
  var k = Math.max(0.3, Math.min(1, avail / w));
  card.style.transform = "scale("+k+")";
  card.style.transformOrigin = "top left";
  stage.style.width = Math.round(w*k)+"px";
  stage.style.height = Math.round(h*k)+"px";
}
if (typeof window !== "undefined" && window.addEventListener){
  window.addEventListener("resize", scaleReportPreview);
  /* Ctrl+P / browser Print while a preview is open: print THAT card on one A4
     sheet instead of the whole app (previews and prints stay identical). */
  window.addEventListener("beforeprint", function(){
    var pa = el("print-area"), prev = qs(".report-preview-body .report-card");
    if (!pa || !prev) return;
    pa.innerHTML = prev.outerHTML;
    var c = pa.querySelector(".report-card");
    if (c){ c.style.removeProperty("transform"); c.style.removeProperty("transform-origin"); }
  });
}

function previewReport(studentId, classArmId){
  var templateId = selectedTemplateId();
  var html = generateReportCardHtml(studentId, classArmId, state.currentSessionId, state.currentTermId, templateId);
  openModal('<div class="modal-header"><h3>Report Preview <span class="muted small">A4 &middot; 1 page</span></h3><button class="icon-btn" onclick="closeModal()">'+ICONS("x")+'</button></div>'+
    '<div class="modal-body report-preview-body"><div class="rc-preview-stage">'+html+'</div></div>'+
    '<div class="modal-footer"><button class="btn btn-ghost" onclick="closeModal()">Close</button>'+
    '<button class="btn btn-primary" onclick="printReportsNow([\''+studentId+'\'],\''+classArmId+'\')">Print</button></div>', {wide:true});
  fitReportCards(el("modal-root"));
  scaleReportPreview();
}

function printBulkReports(classArmId){
  var ids = qsa(".report-check:checked").map(function(cb){return cb.value;});
  if (!ids.length){ toast("Select at least one student first.", "warn"); return; }
  printReportsNow(ids, classArmId);
}
function printWholeClass(classArmId){
  var ids = sortStudentsMaleFemaleAlphabetically(studentsInClassArm(classArmId)).map(function(s){return s.id;});
  printReportsNow(ids, classArmId);
}
async function printReportsNow(studentIds, classArmId){
  var templateId = selectedTemplateId();
  /* Build in small browser turns. A whole 300–400 student class can otherwise
     monopolise a mid-range phone while every card's calculations and HTML run. */
  studentIds = Array.from(new Set((studentIds || []).filter(Boolean)));
  if (!studentIds.length) { toast("There are no valid students to print.", "warn"); return; }
  var parts = [], batchSize = 20;
  for (var start = 0; start < studentIds.length; start += batchSize) {
    var batch = studentIds.slice(start, start + batchSize);
    parts.push(batch.map(function(id){
      return generateReportCardHtml(id, classArmId, state.currentSessionId, state.currentTermId, templateId);
    }).join(""));
    if (start + batchSize < studentIds.length) {
      await new Promise(function(resolve){
        if (typeof requestAnimationFrame === "function") requestAnimationFrame(function(){ resolve(); });
        else setTimeout(resolve, 0);
      });
    }
  }
  /* No separator <div>s between cards: the stylesheet starts each card after
     the first on a new page, so there is never a blank page before or after. */
  var html = parts.join("");
  /* heads-up (never a block): AI-written comments the user has not approved yet */
  var unapproved = studentIds.filter(function(id){
    var c = state.studentComments[[id, state.currentSessionId, state.currentTermId].join("::")] || {};
    var gen = function(src){ return src === "ai" || src === "template"; };
    return (c.formTeacherComment && gen(c.ftSource) && !c.ftApproved) || (c.principalComment && gen(c.prSource) && !c.prApproved);
  }).length;
  if (unapproved) toast(unapproved + " report(s) include AI-written comments that are not approved yet.", "warn");
  var printArea = el("print-area");
  printArea.innerHTML = html;
  fitInPrintArea(printArea);
  addAudit(state, "Report card(s) printed", studentIds.length+" student(s) — "+classArmName(classArmId));
  scheduleSave();
  /* let logos/photos/signatures finish decoding so they print, then print */
  var imgs = Array.prototype.slice.call(printArea.querySelectorAll("img"));
  var waits = imgs.map(function(im){ return im.decode ? im.decode().catch(function(){}) : Promise.resolve(); });
  var go = function(){ window.print(); };
  var done = false; var once = function(){ if (done) return; done = true; go(); };
  Promise.all(waits).then(once, once);
  setTimeout(once, 1500);
}
/* ==========================================================================
   14 - ANALYTICS + 15 - AUDIT LOG
   ========================================================================== */

function renderAnalyticsView(){
  var user = state.currentUser;
  assertPermission(isWholeSchoolRole(user.role) || user.role==="PROPRIETOR", "Only Admin/Principal/Proprietor can view analytics.");   // Proprietor: read-only oversight (upgrade)
  var sessionId = state.currentSessionId, termId = state.currentTermId;

  // Build a single class-by-class view of score completion and the approval pipeline.
  var classStats = [];
  var totals = { subjects:0, complete:0, unassigned:0, pending:0, returned:0, submitted:0, review:0, published:0, formApproved:0 };
  state.classArms.filter(function(ca){return ca.active;}).forEach(function(ca){
    var overview = computeClassOverview(ca.id, sessionId, termId);
    var counts = { complete:0, unassigned:0, pending:0, returned:0, submitted:0, review:0, published:0 };
    overview.subjectStatuses.forEach(function(item){
      totals.subjects++;
      if (item.complete) { counts.complete++; totals.complete++; }
      if (item.status === "UNASSIGNED") { counts.unassigned++; totals.unassigned++; }
      else if (item.status === "PENDING") { counts.pending++; totals.pending++; }
      else if (item.status === "RETURNED") { counts.returned++; totals.returned++; }
      else if (item.status === "SUBMITTED") { counts.submitted++; totals.submitted++; }
      else if (item.status === "APPROVED" || item.status === "ADMIN_REVIEW") { counts.review++; totals.review++; }
      else if (item.status === "PUBLISHED" || item.status === "LOCKED") { counts.published++; totals.published++; }
    });
    var approvalKey = [ca.id, sessionId, termId].join("::");
    var approval = (state.classApproval || {})[approvalKey] || {};
    if (approval.status === "FORM_APPROVED") totals.formApproved++;
    classStats.push({ classArm:ca, students:overview.students.length, average:overview.classAverage,
      counts:counts, approval:approval.status || "IN_PROGRESS", total:overview.subjectStatuses.length });
  });
  var classCompletionRows = classStats.map(function(row){
    var c = row.counts;
    return '<tr><td>'+escapeHtml(row.classArm.name)+'</td><td>'+row.students+'</td>'+
      '<td>'+c.complete+' / '+row.total+'</td><td>'+c.unassigned+'</td><td>'+c.pending+'</td>'+
      '<td>'+c.returned+'</td><td>'+c.submitted+'</td><td>'+c.review+'</td><td>'+c.published+'</td>'+
      '<td>'+(row.average===null?'—':row.average+'%')+'</td><td><span class="status-badge status-'+String(row.approval).toLowerCase()+'">'+statusLabel(row.approval)+'</span></td></tr>';
  }).join("");
  var completionPct = totals.subjects ? Math.round(totals.complete / totals.subjects * 100) : 0;

  var subjectStats = {};
  state.classArms.filter(function(ca){return ca.active;}).forEach(function(ca){
    subjectsForClassArm(ca, termId).forEach(function(su){
      var res = computeSubjectClassResults(ca.id, su.id, sessionId, termId);
      var complete = res.rows.filter(function(r){return r.calc.isComplete && !r.calc.hasAbsent && !r.calc.hasExcused;});
      if (!complete.length) return;
      if (!subjectStats[su.id]) subjectStats[su.id] = { name: su.name, totals:[], pass:0, count:0 };
      complete.forEach(function(r){
        subjectStats[su.id].totals.push(r.calc.total);
        subjectStats[su.id].count++;
        if (r.calc.total >= (su.passMark||40)) subjectStats[su.id].pass++;
      });
    });
  });
  var subjectRows = Object.keys(subjectStats).map(function(id){
    var s = subjectStats[id];
    var avg = Math.round((s.totals.reduce(function(a,b){return a+b;},0)/s.totals.length)*100)/100;
    var passRate = Math.round((s.pass/s.count)*100);
    return '<tr><td>'+escapeHtml(s.name)+'</td><td>'+s.count+'</td><td>'+avg+'%</td><td>'+passRate+'%</td></tr>';
  }).join("");

  var teacherRows = state.users.filter(function(u){return u.role==="TEACHER";}).map(function(t){
    var assigns = state.teacherAssignments.filter(function(a){return a.teacherId===t.id && a.active && a.sessionId===sessionId && a.termId===termId;});
    var submittedAssigns = assigns.filter(function(a){
      var key = [a.classArmId, a.subjectId, sessionId, termId].join("::");
      var st = state.classSubjectStatus[key];
      return st && st!=="PENDING" && st!=="RETURNED";
    });
    // Submitted counts only when every student's scores are really entered;
    // earlier submissions that are missing scores are shown separately.
    var submitted = submittedAssigns.filter(function(a){ return isSubjectResultComplete(a.classArmId, a.subjectId, sessionId, termId); }).length;
    var incompleteSubmitted = submittedAssigns.length - submitted;
    return '<tr><td>'+escapeHtml(t.name)+'</td><td>'+assigns.length+'</td><td>'+submitted+'</td>'+
      '<td>'+(incompleteSubmitted ? '<span class="chip chip-warn">'+incompleteSubmitted+' missing scores</span>' : '<span class="muted">—</span>')+'</td>'+
      '<td>'+(assigns.length ? Math.round((submitted/assigns.length)*100)+"%" : "—")+'</td></tr>';
  }).join("");

  return ''+
  '<div class="page-header"><h2>Analytics</h2><p>'+escapeHtml(sessionName(sessionId))+' &middot; '+escapeHtml(termName(termId))+'</p></div>'+
  '<div class="stat-grid">'+
    statCard("Subjects fully scored", totals.complete+" / "+totals.subjects, totals.complete===totals.subjects && totals.subjects ? "good" : "info")+
    statCard("Completion rate", completionPct+"%", completionPct===100 && totals.subjects ? "good" : "warn")+
    statCard("Unassigned", totals.unassigned, totals.unassigned ? "warn" : "good")+
    statCard("Awaiting submission", totals.pending+totals.returned, totals.pending+totals.returned ? "warn" : "good")+
    statCard("In review", totals.submitted+totals.review, "info")+
    statCard("Published subjects", totals.published, "good")+
  '</div>'+
  '<div class="card analytics-completion-card"><div class="card-header"><div><h3>Overall result completion</h3><p class="muted small">Share of active class-subject combinations with complete scores.</p></div><strong class="analytics-completion-value">'+completionPct+'%</strong></div>'+
    '<div class="analytics-completion-track" role="progressbar" aria-label="Overall result completion" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+completionPct+'" aria-valuetext="'+totals.complete+' of '+totals.subjects+' class-subject combinations complete"><span style="width:'+completionPct+'%"></span></div>'+
    '<p class="muted small">'+totals.complete+' of '+totals.subjects+' class-subject combinations complete</p>'+
  '</div>'+
  '<div class="card"><div class="card-header"><h3>Class Completion &amp; Approval Pipeline</h3><span class="muted">Fully scored subjects are counted separately from workflow status.</span></div>'+
    (classCompletionRows ? '<div class="table-wrap"><table class="data-table"><thead><tr><th>Class</th><th>Students</th><th>Scores complete</th><th>Unassigned</th><th>Pending</th><th>Returned</th><th>Submitted</th><th>Admin review</th><th>Published</th><th>Class avg</th><th>Class stage</th></tr></thead><tbody>'+classCompletionRows+'</tbody></table></div>' : '<div class="empty-inline">No active classes.</div>')+
  '</div>'+
  '<div class="grid-2">'+
    '<div class="card"><div class="card-header"><h3>Subject Performance</h3></div>'+
      (subjectRows ? '<div class="table-wrap"><table class="data-table"><thead><tr><th>Subject</th><th>Results</th><th>Average</th><th>Pass Rate</th></tr></thead><tbody>'+subjectRows+'</tbody></table></div>' : '<div class="empty-inline">No complete results yet.</div>')+
    '</div>'+
    '<div class="card"><div class="card-header"><h3>Teacher Submission Status</h3></div>'+
      (teacherRows ? '<div class="table-wrap"><table class="data-table"><thead><tr><th>Teacher</th><th>Assignments</th><th>Submitted (complete)</th><th>Submitted, scores missing</th><th>%</th></tr></thead><tbody>'+teacherRows+'</tbody></table></div>' : '<div class="empty-inline">No teacher assignments this term.</div>')+
    '</div>'+
  '</div>';
}

function renderAuditView(){
  var user = state.currentUser;
  assertPermission(user.role==="SUPER_ADMIN" || user.role==="ADMIN", "Only Admin/Super Admin can view the audit log.");
  var rows = state.auditLog.slice(0,200).map(function(l){
    var d = new Date(l.time);
    return '<tr><td>'+d.toLocaleString()+'</td><td>'+escapeHtml(l.user)+'</td><td>'+escapeHtml(ROLE_LABELS[l.role]||l.role||"")+'</td><td>'+escapeHtml(l.action)+'</td><td>'+escapeHtml(l.details)+'</td></tr>';
  }).join("");
  return ''+
  '<div class="page-header"><h2>Audit Log</h2><p>Most recent 200 actions across the whole school.</p></div>'+
  '<div class="card">'+
    (rows ? '<div class="table-wrap"><table class="data-table"><thead><tr><th>Time</th><th>User</th><th>Role</th><th>Action</th><th>Details</th></tr></thead><tbody>'+rows+'</tbody></table></div>' : '<div class="empty-state"><h3>No activity recorded yet</h3></div>')+
  '</div>';
}
/* ==========================================================================
   15 - SETTINGS: shell + School Structure (sections/classArms/departments)
   ========================================================================== */

var SETTINGS_TABS = [
  ["structure","School Structure"],
  ["subjects","Subjects"],
  ["assessment","Assessment"],
  ["grading","Grading &amp; Ranking"],
  ["comments","Comments &amp; Signatures"],
  ["domains","Affective / Psychomotor"],
  ["templates","Report Templates"],
  ["design","Design Studio"],
  ["fields","Custom Fields"],
  ["school","School Profile"],
  ["sessions","Sessions &amp; Terms"],
  ["users","Users"],
  ["backup","Backup &amp; Data"],
  ["profile","My Profile"]
];

function renderSettingsView(){
  var user = state.currentUser;
  assertPermission(canManageSettings(user) || (state.viewParams&&state.viewParams.tab==="profile"), "Only Admin/Super Admin can access Settings.");
  var tab = (state.viewParams||{}).tab || "structure";
  var isAdmin = canManageSettings(user);
  var tabs = isAdmin ? SETTINGS_TABS : [["profile","My Profile"]];

  var tabHtml = tabs.map(function(t){ return '<button class="tab-btn'+(tab===t[0]?' active':'')+'" onclick="switchSettingsTab(\''+t[0]+'\')">'+t[1]+'</button>'; }).join("");

  var body;
  switch(tab){
    case "structure": body = renderStructureSettings(); break;
    case "subjects": body = renderSubjectSettings(); break;
    case "assessment": body = renderAssessmentSettings(); break;
    case "grading": body = renderGradingSettings(); break;
    case "comments": body = renderCommentsSignaturesSettings(); break;
    case "domains": body = renderDomainsSettings(); break;
    case "templates": body = renderTemplatesSettings(); break;
    case "design": body = renderDesignStudio(); break;
    case "fields": body = renderCustomFieldsSettings(); break;
    case "school": body = renderSchoolProfileSettings(); break;
    case "sessions": body = renderSessionsSettings(); break;
    case "users": body = renderUsersSettings(); break;
    case "backup": body = renderBackupSettings(); break;
    case "profile": body = renderMyProfileSettings(); break;
    default: body = renderStructureSettings();
  }
  return '<div class="page-header"><h2>Settings</h2></div><div class="tab-bar tab-bar-wrap">'+tabHtml+'</div>'+body;
}
function switchSettingsTab(t){ state.viewParams = { tab:t }; renderApp(); }

/* ---------- School Structure ---------- */
function renderStructureSettings(){
  var sectionRows = state.sections.sort(function(a,b){return a.order-b.order;}).map(function(s){
    var classCount = state.classArms.filter(function(c){return c.sectionId===s.id;}).length;
    return '<tr><td>'+escapeHtml(s.name)+'</td><td>'+classCount+' class(es)</td>'+
      '<td class="actions-cell"><button class="btn btn-sm btn-ghost" onclick="renameEntity(\'sections\',\''+s.id+'\')">Rename</button>'+
      '<button class="btn btn-sm btn-ghost" onclick="deleteEntity(\'sections\',\''+s.id+'\')">'+ICONS("trash")+'</button></td></tr>';
  }).join("");

  var deptRows = state.departments.map(function(d){
    return '<tr><td>'+escapeHtml(d.name)+'</td><td>'+escapeHtml(sectionName(d.sectionId))+'</td>'+
      '<td><span class="status-badge status-'+(d.active?'active':'inactive')+'">'+(d.active?'Active':'Inactive')+'</span></td>'+
      '<td class="actions-cell"><button class="btn btn-sm btn-ghost" onclick="renameEntity(\'departments\',\''+d.id+'\')">Rename</button>'+
      '<button class="btn btn-sm btn-ghost" onclick="toggleActive(\'departments\',\''+d.id+'\')">'+(d.active?'Deactivate':'Activate')+'</button>'+
      '<button class="btn btn-sm btn-ghost" style="color:#8E2A3B" onclick="deleteEntity(\'departments\',\''+d.id+'\')">Delete</button></td></tr>';
  }).join("");

  var classRows = state.classArms.map(function(c){
    return '<tr><td>'+escapeHtml(c.name)+'</td><td>'+escapeHtml(sectionName(c.sectionId))+'</td><td>'+escapeHtml(departmentName(c.departmentId))+'</td>'+
      '<td><span class="status-badge status-'+(c.active?'active':'inactive')+'">'+(c.active?'Active':'Inactive')+'</span></td>'+
      '<td class="actions-cell"><button class="btn btn-sm btn-ghost" onclick="renameEntity(\'classArms\',\''+c.id+'\')">Rename</button>'+
      '<button class="btn btn-sm btn-ghost" onclick="toggleActive(\'classArms\',\''+c.id+'\')">'+(c.active?'Deactivate':'Activate')+'</button>'+
      '<button class="btn btn-sm btn-ghost" style="color:#8E2A3B" onclick="deleteEntity(\'classArms\',\''+c.id+'\')">Delete</button></td></tr>';
  }).join("");

  var sectionOptionsForClass = state.sections.map(function(s){return '<option value="'+s.id+'">'+escapeHtml(s.name)+'</option>';}).join("");
  var sectionOptionsForDept = state.sections.map(function(s){return '<option value="'+s.id+'">'+escapeHtml(s.name)+'</option>';}).join("");

  return ''+
  '<div class="grid-2">'+
    '<div class="card"><div class="card-header"><h3>Sections / Levels</h3></div>'+
      '<div class="inline-add"><input class="field-input" id="new-section-name" placeholder="e.g. Nursery, Vocational Wing"/><button class="btn btn-primary btn-sm" onclick="addSection()">Add Section</button></div>'+
      (sectionRows?'<div class="table-wrap"><table class="data-table"><thead><tr><th>Name</th><th>Classes</th><th></th></tr></thead><tbody>'+sectionRows+'</tbody></table></div>':'')+
    '</div>'+
    '<div class="card"><div class="card-header"><h3>Departments / Categories</h3></div>'+
      '<div class="inline-add inline-add-wrap">'+
        '<input class="field-input" id="new-dept-name" placeholder="e.g. Science, Technical"/>'+
        '<select class="field-input" id="new-dept-section">'+sectionOptionsForDept+'</select>'+
        '<button class="btn btn-primary btn-sm" onclick="addDepartment()">Add</button></div>'+
      (deptRows?'<div class="table-wrap"><table class="data-table"><thead><tr><th>Name</th><th>Section</th><th>Status</th><th></th></tr></thead><tbody>'+deptRows+'</tbody></table></div>':'<div class="empty-inline">No departments yet.</div>')+
    '</div>'+
  '</div>'+
  '<div class="card"><div class="card-header"><h3>Classes / Arms</h3></div>'+
    '<div class="inline-add inline-add-wrap">'+
      '<input class="field-input" id="new-class-name" placeholder="e.g. JSS1A, SS1 Science A"/>'+
      '<select class="field-input" id="new-class-section" onchange="refreshClassDeptOptions(this.value)">'+sectionOptionsForClass+'</select>'+
      '<select class="field-input" id="new-class-dept"><option value="">No department</option></select>'+
      '<button class="btn btn-primary btn-sm" onclick="addClassArm()">Add Class</button></div>'+
    (classRows?'<div class="table-wrap"><table class="data-table"><thead><tr><th>Name</th><th>Section</th><th>Department</th><th>Status</th><th></th></tr></thead><tbody>'+classRows+'</tbody></table></div>':'')+
  '</div>';
}
function afterRenderHook(){
  var sel = el("new-class-section");
  if (sel) refreshClassDeptOptions(sel.value);
}
function refreshClassDeptOptions(sectionId){
  var target = el("new-class-dept"); if (!target) return;
  var depts = state.departments.filter(function(d){return d.active && d.sectionId===sectionId;});
  target.innerHTML = '<option value="">No department</option>' + depts.map(function(d){return '<option value="'+d.id+'">'+escapeHtml(d.name)+'</option>';}).join("");
}
function addSection(){
  var name = el("new-section-name").value.trim();
  if (!name){ toast("Enter a section name.", "error"); return; }
  state.sections.push({ id: uid("sec"), name:name, order: state.sections.length+1 });
  addAudit(state, "Section created", name);
  scheduleSave(); renderApp();
}
function addDepartment(){
  var name = el("new-dept-name").value.trim();
  var sectionId = el("new-dept-section").value;
  if (!name){ toast("Enter a department name.", "error"); return; }
  state.departments.push({ id: uid("dept"), name:name, sectionId:sectionId, active:true });
  addAudit(state, "Department created", name);
  scheduleSave(); renderApp();
}
function addClassArm(){
  var name = el("new-class-name").value.trim();
  var sectionId = el("new-class-section").value;
  var deptId = el("new-class-dept").value || null;
  if (!name){ toast("Enter a class/arm name.", "error"); return; }
  state.classArms.push({ id: uid("ca"), name:name, sectionId:sectionId, departmentId:deptId, active:true });
  addAudit(state, "Class/Arm created", name);
  scheduleSave(); renderApp();
}
function renameEntity(collection, id){
  var arr = state[collection];
  var item = byId(arr, id);
  var val = window.prompt("New name:", item.name);
  if (!val) return;
  var old = item.name;
  item.name = val.trim();
  addAudit(state, "Renamed", old+" -> "+item.name);
  scheduleSave(); renderApp();
}
function deleteEntity(collection, id){
  var item = byId(state[collection], id);
  if (!item) return;
  var blockers = [];
  if (collection === "sections") {
    if (state.classArms.some(function(x){return x.sectionId===id;})) blockers.push("classes");
    if (state.departments.some(function(x){return x.sectionId===id;})) blockers.push("departments");
    if (state.subjects.some(function(x){return (x.sectionIds||[]).indexOf(id)>-1;})) blockers.push("subjects");
  } else if (collection === "departments") {
    if (state.classArms.some(function(x){return x.departmentId===id;})) blockers.push("classes");
    if (state.students.some(function(x){return x.departmentId===id;})) blockers.push("students");
    if (state.subjects.some(function(x){return (x.departmentIds||[]).indexOf(id)>-1;})) blockers.push("subjects");
  } else if (collection === "classArms") {
    if (state.students.some(function(x){return x.classArmId===id;})) blockers.push("students");
    if (state.scores.some(function(x){return x.classArmId===id;})) blockers.push("scores");
    if (state.teacherAssignments.some(function(x){return x.classArmId===id;})) blockers.push("teacher assignments");
    if (state.formTeacherAssignments.some(function(x){return x.classArmId===id;})) blockers.push("form-teacher assignments");
  } else if (collection === "customFieldDefs") {
    if (state.students.some(function(x){return x.customFields && Object.prototype.hasOwnProperty.call(x.customFields,id);})) blockers.push("student records");
  }
  if (blockers.length) { toast("Cannot delete "+(item.name||"this record")+" while it is used by "+blockers.join(", ")+". Deactivate it instead.", "error"); return; }
  if (!window.confirm("Delete "+(item.name||"this record")+"? This cannot be undone.")) return;
  state[collection] = state[collection].filter(function(x){return x.id!==id;});
  addAudit(state, "Deleted "+collection, item.name||id);
  scheduleSave(); renderApp();
}
function toggleActive(collection, id){
  var item = byId(state[collection], id);
  item.active = !item.active;
  addAudit(state, (item.active?"Activated":"Deactivated")+" "+collection, item.name);
  scheduleSave(); renderApp();
}
/* ==========================================================================
   16 - SETTINGS: SUBJECTS
   Subjects are grouped visually by department so Admin can see at a glance
   which subjects are compulsory for everyone vs. specific to a department
   (e.g. Science/Arts/Commercial) - this matters most for mixed classes where
   students of different departments share one class-arm: each student only
   sees/needs the subjects in "Compulsory/General" plus their own department.
   ========================================================================== */

function subjectRowHtml(su){
  var offNow = (su.notTaken || []).filter(function(x){ return x.termId === state.currentTermId; }).length;
  var assignments = (state.teacherAssignments||[]).filter(function(a){return a.subjectId===su.id && a.active && a.sessionId===state.currentSessionId && a.termId===state.currentTermId;});
  var classCount = Array.from(new Set(assignments.map(function(a){return a.classArmId;}))).length;
  var teacherCount = Array.from(new Set(assignments.map(function(a){return a.teacherId;}))).length;
  var notes = (su.religiousTrack==="CRK" ? ' <span class="chip">CRK students only</span>' : (su.religiousTrack==="ISLAMIC" ? ' <span class="chip">Islamic Studies students only</span>' : ''))+
    (offNow ? ' <span class="chip chip-warn">Off for '+offNow+' class'+(offNow===1?'':'es')+' this term</span>' : '');
  return '<tr><td>'+escapeHtml(su.name)+' <span class="muted small">('+escapeHtml(su.code)+')</span>'+notes+'</td>'+
    '<td>'+(su.sectionIds||[]).map(sectionName).join(", ")+'</td>'+
    '<td>'+(su.core?'<span class="chip chip-good">Core</span>':'<span class="chip">Elective</span>')+'</td>'+
    '<td class="subject-flags"><span>Average: '+(su.includeInAverage?"Yes":"No")+'</span><span>Ranking: '+(su.includeInRanking?"Yes":"No")+'</span></td><td>'+classCount+' class(es) · '+teacherCount+' teacher(s)</td>'+
    '<td><span class="status-badge status-'+(su.active!==false?'active':'inactive')+'">'+(su.active!==false?'Active':'Inactive')+'</span></td>'+
    '<td class="actions-cell"><button class="btn btn-sm btn-ghost" onclick="openSubjectForm(\''+su.id+'\')">Edit</button>'+
    '<button class="btn btn-sm btn-ghost" onclick="toggleActive(\'subjects\',\''+su.id+'\')">'+(su.active!==false?'Deactivate':'Activate')+'</button>'+
    '<button class="btn btn-sm btn-ghost" style="color:#8E2A3B" onclick="deleteSubject(\''+su.id+'\')">Delete</button></td></tr>';
}

function subjectGroupCard(label, sub, addDeptId, subjects){
  var rows = subjects.slice().sort(function(a,b){return (a.order||0)-(b.order||0);}).map(subjectRowHtml).join("");
  return '<div class="card">'+
    '<div class="card-header"><div><h3>'+escapeHtml(label)+'</h3><p class="muted small">'+escapeHtml(sub)+'</p></div>'+
      '<button class="btn btn-sm btn-secondary" onclick="openSubjectForm(null,'+(addDeptId?"'"+addDeptId+"'":"null")+')">'+ICONS("plus")+' Add</button></div>'+
    (rows ? '<div class="table-wrap"><table class="data-table"><thead><tr><th>Subject</th><th>Sections</th><th>Type</th><th>Average / Ranking</th><th>Coverage</th><th>Status</th><th></th></tr></thead><tbody>'+rows+'</tbody></table></div>'
      : '<div class="empty-inline">No subjects in this group yet.</div>')+
  '</div>';
}

function renderSubjectSettings(){
  var activeSubjects = state.subjects.filter(function(su){return su.active!==false;});
  var usedIds = new Set((state.teacherAssignments||[]).filter(function(a){return a.active && a.sessionId===state.currentSessionId && a.termId===state.currentTermId;}).map(function(a){return a.subjectId;}));
  var assignedSubjects = activeSubjects.filter(function(su){return usedIds.has(su.id);}).length;
  var unassignedSubjects = activeSubjects.length-assignedSubjects;
  var coveredClasses = new Set((state.teacherAssignments||[]).filter(function(a){return a.active && a.sessionId===state.currentSessionId && a.termId===state.currentTermId;}).map(function(a){return a.classArmId;})).size;
  var activeClassCount=(state.classArms||[]).filter(function(c){return c.active!==false;}).length;
  var uncoveredClasses=Math.max(0,activeClassCount-coveredClasses);
  var usageHtml = '<div class="grid-2"><div class="card"><h3>Subject usage</h3><div class="stats-grid"><div><strong>'+activeSubjects.length+'</strong><span>Active subjects</span></div><div><strong>'+assignedSubjects+'</strong><span>Assigned subjects</span></div><div><strong>'+unassignedSubjects+'</strong><span>Not yet assigned</span></div><div><strong>'+coveredClasses+'/'+activeClassCount+'</strong><span>Classes covered</span></div></div></div><div class="card"><h3>Coverage check</h3><p class="muted small">Current session and term coverage. '+uncoveredClasses+' active class(es) have no subject assignment yet.</p><strong>'+((unassignedSubjects===0 && activeSubjects.length>0 && uncoveredClasses===0)?"All active subjects and classes are covered":"Review unassigned subjects and classes")+'</strong></div></div>';
  var general = state.subjects.filter(function(su){ return !su.departmentIds || !su.departmentIds.length; });
  var groupsHtml = subjectGroupCard(
    "Compulsory / General",
    "Shown to every student in the applicable section(s), regardless of department.",
    null, general
  );

  state.departments.filter(function(d){ return d.active; }).forEach(function(d){
    var subs = state.subjects.filter(function(su){ return su.departmentIds && su.departmentIds.indexOf(d.id) > -1; });
    groupsHtml += subjectGroupCard(
      d.name + " (" + sectionName(d.sectionId) + ")",
      "Only shown to students personally assigned to " + d.name + " - even in a mixed class where other students are in different departments.",
      d.id, subs
    );
  });

  return usageHtml+'<div class="banner">Subjects are grouped by department. A student only sees Compulsory/General subjects plus whichever department group matches their own profile - set per student in Students &rarr; Edit Profile &rarr; Department.</div>'
    + groupsHtml;
}

function openSubjectForm(subjectId, presetDeptId){
  var su = subjectId ? byId(state.subjects, subjectId) : null;
  var sectionChecks = state.sections.map(function(s){
    var checked = su && su.sectionIds.indexOf(s.id)>-1;
    return '<label class="check-chip"><input type="checkbox" value="'+s.id+'" class="subj-section-check" '+(checked?'checked':'')+'/> '+escapeHtml(s.name)+'</label>';
  }).join("");
  var deptChecks = state.departments.map(function(d){
    var checked = su ? (su.departmentIds && su.departmentIds.indexOf(d.id)>-1) : (presetDeptId===d.id);
    return '<label class="check-chip"><input type="checkbox" value="'+d.id+'" class="subj-dept-check" '+(checked?'checked':'')+'/> '+escapeHtml(d.name)+' ('+escapeHtml(sectionName(d.sectionId))+')</label>';
  }).join("");

  // Classes that do NOT take this subject (per term of the selected session)
  var offBlock = '';
  if (su){
    var sessTerms = state.terms.filter(function(t){ return t.sessionId === state.currentSessionId; });
    var offClasses = state.classArms.filter(function(c){ return c.active && su.sectionIds.indexOf(c.sectionId) > -1; });
    var offRows = offClasses.map(function(c){
      var chips = sessTerms.map(function(t){
        var isOff = (su.notTaken || []).some(function(x){ return x.classArmId === c.id && x.termId === t.id; });
        return '<label class="check-chip"><input type="checkbox" class="subj-off-check" data-cls="'+c.id+'" data-term="'+t.id+'" '+(isOff?'checked':'')+'/> '+escapeHtml(t.name)+'</label>';
      }).join("");
      return '<div style="margin:6px 0"><strong>'+escapeHtml(c.name)+'</strong><div class="check-chip-group">'+chips+'</div></div>';
    }).join("");
    offBlock = '<label class="field-label" style="margin-top:16px">Classes that do NOT take this subject ('+escapeHtml(sessionName(state.currentSessionId))+')</label>'+
      '<div class="muted small">Tick the term(s) a class does not take it. The subject then disappears for that class in score entry, results, report cards and counts. Nothing is deleted - scores already entered stay saved and return if you untick.</div>'+
      '<div id="subj-off-wrap">'+(offRows || '<span class="muted small">No classes in the selected sections.</span>')+'</div>';
  } else {
    offBlock = '<div class="muted small" style="margin-top:16px">After saving, edit the subject to switch it off for classes that do not take it.</div>';
  }

  var html = ''+
  '<div class="modal-header"><h3>'+(su?"Edit Subject":"Add Subject")+'</h3><button class="icon-btn" onclick="closeModal()">'+ICONS("x")+'</button></div>'+
  '<div class="modal-body">'+
    '<div class="form-grid">'+
      '<div><label class="field-label">Subject Name *</label><input class="field-input" id="sub-name" value="'+escapeHtml(su?su.name:'')+'"/></div>'+
      '<div><label class="field-label">Subject Code</label><input class="field-input" id="sub-code" value="'+escapeHtml(su?su.code:'')+'"/></div>'+
      '<div><label class="field-label">Pass Mark</label><input class="field-input" type="number" min="0" max="100" step="0.5" id="sub-pass" value="'+(su && su.passMark!=null ? su.passMark : 40)+'"/></div>'+
      '<div><label class="field-label">Type</label><select class="field-input" id="sub-core">'+
        '<option value="true"'+((su?su.core:!presetDeptId)?' selected':'')+'>Core (compulsory)</option>'+
        '<option value="false"'+((su?!su.core:!!presetDeptId)?' selected':'')+'>Elective</option>'+
      '</select></div>'+
      '<div><label class="field-label">Religion group</label><select class="field-input" id="sub-reli">'+
        '<option value=""'+((!su||!su.religiousTrack)?' selected':'')+'>Everyone (not a religion subject)</option>'+
        '<option value="ISLAMIC"'+((su&&su.religiousTrack==="ISLAMIC")?' selected':'')+'>Islamic Studies students only</option>'+
        '<option value="CRK"'+((su&&su.religiousTrack==="CRK")?' selected':'')+'>CRK students only</option>'+
      '</select></div>'+
    '</div>'+
    '<label class="field-label" style="margin-top:12px">Applicable Sections *</label><div class="check-chip-group">'+sectionChecks+'</div>'+
    '<label class="field-label" style="margin-top:12px">Applicable Departments (leave blank = Compulsory/General, shown to everyone)</label><div class="check-chip-group">'+(deptChecks||'<span class="muted small">No departments configured.</span>')+'</div>'+
    '<div class="form-grid" style="margin-top:12px">'+
      '<div><label class="checkbox-row"><input type="checkbox" id="sub-avg" '+(!su||su.includeInAverage?'checked':'')+'/> Include in average</label></div>'+
      '<div><label class="checkbox-row"><input type="checkbox" id="sub-rank" '+(!su||su.includeInRanking?'checked':'')+'/> Include in ranking</label></div>'+
    '</div>'+
    offBlock+
  '</div>'+
  '<div class="modal-footer"><button class="btn btn-ghost" onclick="closeModal()">Cancel</button>'+
    '<button class="btn btn-primary" onclick="saveSubjectForm('+(su?"'"+su.id+"'":"null")+')">Save</button></div>';
  openModal(html, {wide:true});
}
function saveSubjectForm(subjectId){
  var name = el("sub-name").value.trim();
  if (!name){ toast("Subject name is required.", "error"); return; }
  var sectionIds = qsa(".subj-section-check:checked").map(function(c){return c.value;});
  if (!sectionIds.length){ toast("Select at least one applicable section.", "error"); return; }
  var departmentIds = qsa(".subj-dept-check:checked").map(function(c){return c.value;});
  var passRaw = el("sub-pass").value.trim();
  var passMark = Number(passRaw);
  if (passRaw==="" || !Number.isFinite(passMark) || passMark<0 || passMark>100){ toast("Pass mark must be a number from 0 to 100.","error"); return; }
  var code = (el("sub-code").value.trim() || name.slice(0,3).toUpperCase()).toUpperCase();
  if (state.subjects.some(function(x){return x.id!==subjectId && String(x.code||"").trim().toUpperCase()===code;})){ toast("That subject code is already in use. Choose a unique code.","error"); return; }
  var invalidDept = departmentIds.some(function(id){var d=byId(state.departments,id);return !d || sectionIds.indexOf(d.sectionId)<0;});
  if (invalidDept){ toast("Each selected department must belong to one of the subject's applicable sections.","error"); return; }
  var incompatibleAssignment = (state.teacherAssignments||[]).some(function(a){if(a.subjectId!==subjectId || !a.active) return false; var c=byId(state.classArms,a.classArmId); return !c || sectionIds.indexOf(c.sectionId)<0;});
  if (incompatibleAssignment){ toast("The section/department change conflicts with existing teacher assignments. Reassign those classes first.","error"); return; }
  var data = {
    name:name, code:code,
    passMark: passMark,
    core: el("sub-core").value==="true",
    sectionIds: sectionIds, departmentIds: departmentIds,
    religiousTrack: el("sub-reli").value,
    includeInAverage: el("sub-avg").checked, includeInRanking: el("sub-rank").checked
  };
  if (subjectId){
    var subj = byId(state.subjects, subjectId);
    var offBoxes = qsa(".subj-off-check");
    if (offBoxes.length){
      var shown = {};
      offBoxes.forEach(function(c){ shown[c.dataset.cls] = true; });
      var sessTermIds = state.terms.filter(function(t){ return t.sessionId === state.currentSessionId; }).map(function(t){ return t.id; });
      var before = subj.notTaken || [];
      var kept = before.filter(function(x){ return !(shown[x.classArmId] && sessTermIds.indexOf(x.termId) > -1); });
      var added = offBoxes.filter(function(c){ return c.checked; }).map(function(c){ return { classArmId: c.dataset.cls, termId: c.dataset.term }; });
      var newlyOff = added.filter(function(a){ return !before.some(function(x){ return x.classArmId===a.classArmId && x.termId===a.termId; }); });
      var hidden = state.scores.filter(function(s){
        return s.subjectId===subjectId && Object.keys(s.components||{}).length>0 &&
          newlyOff.some(function(a){ return a.classArmId===s.classArmId && a.termId===s.termId; });
      }).length;
      if (hidden && !window.confirm(hidden+" score(s) have already been entered for the class/term you are switching off. They will be hidden from score entry, results and report cards, but NOT deleted - they return if you tick it back on. Continue?")) return;
      data.notTaken = kept.concat(added);
      if (newlyOff.length) addAudit(state, "Subject switched off for class", name+" — "+newlyOff.map(function(a){ return classArmName(a.classArmId)+" / "+termName(a.termId); }).join(", "));
    }
    Object.assign(subj, data);
    addAudit(state, "Subject edited", name);
  } else {
    state.subjects.push(Object.assign({ id: uid("subj"), order: state.subjects.length+1, active:true }, data));
    addAudit(state, "Subject created", name);
  }
  toast("Subject saved.");
  closeModal(); scheduleSave(); renderApp();
}
function deleteSubject(subjectId){
  var su = byId(state.subjects, subjectId);
  if (!su) return;
  var hasScores = state.scores.some(function(s){return s.subjectId===subjectId;});
  var hasAssignments = (state.teacherAssignments||[]).some(function(a){return a.subjectId===subjectId;});
  var hasProgress = Object.keys(state.subjectProgress||{}).some(function(k){return k.split("::")[1]===subjectId;});
  var hasStatus = Object.keys(state.classSubjectStatus||{}).some(function(k){return k.split("::")[1]===subjectId;});
  if (hasScores || hasAssignments || hasProgress || hasStatus){
    toast("This subject has historical scores, assignments or result records. Deactivate it instead; historical reports will remain linked.","error");
    return;
  }
  if (!window.confirm("Delete "+su.name+"? This subject has no linked academic history.")) return;
  state.subjects = state.subjects.filter(function(s){return s.id!==subjectId;});
  addAudit(state, "Subject deleted", su.name);
  toast("Subject deleted.");
  scheduleSave(); renderApp();
}
/* ==========================================================================
   17 - SETTINGS: ASSESSMENT SCHEMES
   ========================================================================== */

function renderAssessmentSettings(){
  var rows = state.assessmentSchemes.map(function(sc){
    var totalWeight = sc.components.filter(function(c){return c.active;}).reduce(function(a,c){return a+c.weight;},0);
    var compList = sc.components.map(function(c){return escapeHtml(c.name)+" ("+c.weight+"%)";}).join(", ");
    return '<div class="card">'+
      '<div class="card-header"><h3>'+escapeHtml(sc.name)+'</h3>'+
        '<span class="chip '+(totalWeight===100?'chip-good':'chip-warn')+'">Total weight: '+totalWeight+'%</span></div>'+
      '<p class="muted small">Applies to: '+(sc.sectionIds.map(sectionName).join(", ")||"—")+'</p>'+
      '<p>'+compList+'</p>'+
      '<div class="component-editor" id="comp-editor-'+sc.id+'">'+renderComponentRows(sc)+'</div>'+
      '<div class="inline-add"><input class="field-input" placeholder="Component name" id="new-comp-name-'+sc.id+'"/>'+
        '<input class="field-input" type="number" placeholder="Max score" style="max-width:110px" id="new-comp-max-'+sc.id+'"/>'+
        '<input class="field-input" type="number" placeholder="Weight %" style="max-width:110px" id="new-comp-weight-'+sc.id+'"/>'+
        '<button class="btn btn-primary btn-sm" onclick="addComponent(\''+sc.id+'\')">Add Component</button></div>'+
      '<div class="card-footer"><button class="btn btn-sm btn-ghost" onclick="renameEntity(\'assessmentSchemes\',\''+sc.id+'\')">Rename Scheme</button>'+
      '<button class="btn btn-sm btn-ghost" style="color:#8E2A3B" onclick="deleteAssessmentScheme(\''+sc.id+'\')">Delete Scheme</button></div>'+
    '</div>';
  }).join("");

  var sectionChecks = state.sections.map(function(s){return '<label class="check-chip"><input type="checkbox" class="new-scheme-section" value="'+s.id+'"/> '+escapeHtml(s.name)+'</label>';}).join("");

  return rows + '<div class="card"><div class="card-header"><h3>Create New Assessment Scheme</h3></div>'+
    '<input class="field-input" id="new-scheme-name" placeholder="Scheme name e.g. Vocational Standard"/>'+
    '<label class="field-label" style="margin-top:10px">Applies to sections</label><div class="check-chip-group">'+sectionChecks+'</div>'+
    '<button class="btn btn-primary btn-sm" style="margin-top:10px" onclick="addAssessmentScheme()">Create Scheme</button>'+
  '</div>';
}
function renderComponentRows(sc){
  return '<div class="table-wrap"><table class="data-table"><thead><tr><th>Component</th><th>Max Score</th><th>Weight %</th><th>Status</th><th></th></tr></thead><tbody>'+
    sc.components.map(function(c){
      return '<tr><td>'+escapeHtml(c.name)+'</td><td>'+c.maxScore+'</td><td>'+c.weight+'</td>'+
        '<td><span class="status-badge status-'+(c.active?'active':'inactive')+'">'+(c.active?'Active':'Inactive')+'</span></td>'+
        '<td class="actions-cell"><button class="btn btn-sm btn-ghost" onclick="toggleComponentActive(\''+sc.id+'\',\''+c.id+'\')">'+(c.active?'Disable':'Enable')+'</button>'+
        '<button class="btn btn-sm btn-ghost" onclick="removeComponent(\''+sc.id+'\',\''+c.id+'\')">'+ICONS("trash")+'</button></td></tr>';
    }).join("") + '</tbody></table></div>';
}
function addComponent(schemeId){
  var sc = byId(state.assessmentSchemes, schemeId);
  var name = el("new-comp-name-"+schemeId).value.trim();
  var max = Number(el("new-comp-max-"+schemeId).value);
  var weight = Number(el("new-comp-weight-"+schemeId).value);
  if (!name || !max || !weight){ toast("Fill in component name, max score, and weight.", "error"); return; }
  sc.components.push({ id: uid("comp"), name:name, maxScore:max, weight:weight, order: sc.components.length+1, active:true });
  addAudit(state, "Assessment component added", name+" -> "+sc.name);
  scheduleSave(); renderApp();
}
function toggleComponentActive(schemeId, compId){
  var sc = byId(state.assessmentSchemes, schemeId);
  var c = byId(sc.components, compId);
  c.active = !c.active;
  scheduleSave(); renderApp();
}
function removeComponent(schemeId, compId){
  if (!window.confirm("Remove this assessment component?")) return;
  var sc = byId(state.assessmentSchemes, schemeId);
  sc.components = sc.components.filter(function(c){return c.id!==compId;});
  scheduleSave(); renderApp();
}
function deleteAssessmentScheme(schemeId){
  var scheme = byId(state.assessmentSchemes, schemeId); if (!scheme) return;
  var sectionIds = scheme.sectionIds || [];
  var hasScores = (state.scores||[]).some(function(score){
    var student = byId(state.students, score.studentId);
    var cls = student && byId(state.classArms, student.classArmId);
    return cls && sectionIds.indexOf(cls.sectionId)>-1 && Object.keys(score.components||{}).length>0;
  });
  if (hasScores){ toast("This assessment scheme is used by recorded scores. Keep it to preserve historical calculations.", "error"); return; }
  if (!window.confirm("Delete the "+scheme.name+" assessment scheme? This cannot be undone.")) return;
  state.assessmentSchemes = state.assessmentSchemes.filter(function(x){return x.id!==schemeId;});
  addAudit(state, "Assessment scheme deleted", scheme.name);
  scheduleSave(); renderApp();
}

function addAssessmentScheme(){
  var name = el("new-scheme-name").value.trim();
  var sectionIds = qsa(".new-scheme-section:checked").map(function(c){return c.value;});
  if (!name || !sectionIds.length){ toast("Enter a name and select at least one section.", "error"); return; }
  state.assessmentSchemes.push({ id: uid("ascheme"), name:name, scope:"section", sectionIds:sectionIds, components:[] });
  addAudit(state, "Assessment scheme created", name);
  toast("Scheme created — now add components.");
  scheduleSave(); renderApp();
}
/* ==========================================================================
   18 - SETTINGS: GRADING SCHEMES + RANKING CONFIG
   ========================================================================== */

function renderGradingSettings(){
  var schemeCards = state.gradingSchemes.map(function(gs){
    var bandRows = gs.bands.map(function(b, i){
      return '<tr><td><input class="field-input field-input-sm" value="'+escapeHtml(b.grade)+'" onchange="updateBand(\''+gs.id+'\','+i+',\'grade\',this.value)"/></td>'+
        '<td><input class="field-input field-input-sm" type="number" value="'+b.min+'" onchange="updateBand(\''+gs.id+'\','+i+',\'min\',this.value)"/></td>'+
        '<td><input class="field-input field-input-sm" type="number" value="'+b.max+'" onchange="updateBand(\''+gs.id+'\','+i+',\'max\',this.value)"/></td>'+
        '<td><input class="field-input field-input-sm" value="'+escapeHtml(b.remark)+'" onchange="updateBand(\''+gs.id+'\','+i+',\'remark\',this.value)"/></td>'+
        '<td><button class="btn btn-sm btn-ghost" onclick="removeBand(\''+gs.id+'\','+i+')">'+ICONS("trash")+'</button></td></tr>';
    }).join("");
    return '<div class="card"><div class="card-header"><h3>'+escapeHtml(gs.name)+'</h3></div>'+
      '<p class="muted small">Applies to: '+(gs.sectionIds.map(sectionName).join(", ")||"—")+'</p>'+
      '<div class="table-wrap"><table class="data-table"><thead><tr><th>Grade</th><th>Min</th><th>Max</th><th>Remark</th><th></th></tr></thead><tbody>'+bandRows+'</tbody></table></div>'+
      '<button class="btn btn-sm btn-secondary" style="margin-top:8px" onclick="addBand(\''+gs.id+'\')">'+ICONS("plus")+' Add Band</button>'+
    '</div>';
  }).join("");

  var tieOptions = ["competition","dense","ordinal"].map(function(m){
    return '<option value="'+m+'"'+(state.rankingConfig.tieMethod===m?' selected':'')+'>'+m.charAt(0).toUpperCase()+m.slice(1)+' ranking</option>';
  }).join("");
  var basisOptions = ["average","total"].map(function(m){
    return '<option value="'+m+'"'+(state.rankingConfig.basis===m?' selected':'')+'>Position by '+m+'</option>';
  }).join("");

  return schemeCards + '<div class="card"><div class="card-header"><h3>Ranking Configuration</h3></div>'+
    '<div class="form-grid form-grid-3">'+
      '<div><label class="field-label">Rank Basis</label><select class="field-input" onchange="updateRankingConfig(\'basis\',this.value)">'+basisOptions+'</select></div>'+
      '<div><label class="field-label">Tie Method</label><select class="field-input" onchange="updateRankingConfig(\'tieMethod\',this.value)">'+tieOptions+'</select></div>'+
      '<div><label class="checkbox-row" style="margin-top:28px"><input type="checkbox" '+(state.rankingConfig.requireCompleteResults?'checked':'')+' onchange="updateRankingConfig(\'requireCompleteResults\',this.checked)"/> Only rank students with complete results</label></div>'+
    '</div>'+
  '</div>';
}
function updateBand(schemeId, idx, field, value){
  var gs = byId(state.gradingSchemes, schemeId);
  gs.bands[idx][field] = (field==="min"||field==="max") ? Number(value) : value;
  scheduleSave(); renderApp();
}
function addBand(schemeId){
  var gs = byId(state.gradingSchemes, schemeId);
  gs.bands.push({ grade:"NEW", min:0, max:0, remark:"" });
  scheduleSave(); renderApp();
}
function removeBand(schemeId, idx){
  var gs = byId(state.gradingSchemes, schemeId);
  gs.bands.splice(idx,1);
  scheduleSave(); renderApp();
}
function updateRankingConfig(key, value){
  state.rankingConfig[key] = value;
  addAudit(state, "Ranking configuration changed", key+" = "+value);
  scheduleSave(); renderApp();
}
/* ==========================================================================
   19 - SETTINGS: COMMENTS + SIGNATURES
   Signature uploads are Admin-only (Settings is admin-gated already) - Form
   Teachers never get a self-service upload button. Admin can add a
   signature "slot" for the Principal (one, role-based) and for individual
   teachers (one per teacher, so each Form Teacher's actual signature can
   appear on their own class's report cards).
   ========================================================================== */

function renderCommentsSignaturesSettings(){
  var commentRows = state.commentTemplates.map(function(c){
    return '<tr><td>'+escapeHtml(c.text)+'</td><td>'+c.category+'</td>'+
      '<td><span class="status-badge status-'+(c.active?'active':'inactive')+'">'+(c.active?'Active':'Inactive')+'</span></td>'+
      '<td class="actions-cell"><button class="btn btn-sm btn-ghost" onclick="toggleActive(\'commentTemplates\',\''+c.id+'\')">'+(c.active?'Deactivate':'Activate')+'</button>'+
      '<button class="btn btn-sm btn-ghost" onclick="deleteEntity(\'commentTemplates\',\''+c.id+'\')">'+ICONS("trash")+'</button></td></tr>';
  }).join("");

  var sigRows = state.signatures.map(function(s){
    var label = s.role==="PRINCIPAL" ? "Principal" : "Form Teacher";
    return '<tr><td>'+label+'</td><td>'+escapeHtml(s.name)+'</td>'+
      '<td>'+(s.image?'<img src="'+s.image+'" class="sig-thumb"/>':'<span class="muted">None</span>')+'</td>'+
      '<td class="actions-cell"><button class="btn btn-sm btn-ghost" onclick="uploadSignature(\''+s.id+'\')">'+(s.image?'Replace':'Upload')+'</button>'+
      '<button class="btn btn-sm btn-ghost" onclick="renameSignature(\''+s.id+'\')">Rename</button>'+
      (s.image?'<button class="btn btn-sm btn-ghost" onclick="clearSignatureImage(\''+s.id+'\')">Remove image</button>':'')+
      '<button class="btn btn-sm btn-ghost" onclick="toggleActive(\'signatures\',\''+s.id+'\')">'+(s.active?'Deactivate':'Activate')+'</button>'+
      '<button class="btn btn-sm btn-ghost" style="color:#8E2A3B" onclick="deleteEntity(\'signatures\',\''+s.id+'\')">'+ICONS("trash")+'</button></td></tr>';
  }).join("");

  var teachersWithoutSig = state.users.filter(function(u){
    return u.role==="TEACHER" && !state.signatures.some(function(s){return s.userId===u.id;});
  });
  var teacherOptions = teachersWithoutSig.map(function(t){return '<option value="'+t.id+'">'+escapeHtml(t.name)+'</option>';}).join("");

  /* Principal's signature: always has a place to add / replace / rename, even
     when the Principal slot was never created or was deleted. */
  var principalSig = state.signatures.filter(function(x){return x.role==="PRINCIPAL";})[0] || null;
  var principalUser = state.users.filter(function(u){return u.role==="PRINCIPAL" && u.active;})[0];
  var principalName = principalSig ? principalSig.name : (principalUser ? principalUser.name : "");
  var principalPanel =
    '<div class="card"><div class="card-header"><h3>Principal\'s Signature</h3></div>'+
      '<p class="muted small">Printed above the Principal\'s name on every report card. Upload a clear photo or scan of the signature on white paper.</p>'+
      '<div class="inline-add inline-add-wrap" style="align-items:center">'+
        '<div style="min-width:180px;min-height:64px;display:flex;align-items:center;justify-content:center;border:1px dashed var(--border,#C3CBD8);border-radius:8px;padding:6px;background:#fff">'+
          (principalSig && principalSig.image ? '<img src="'+principalSig.image+'" class="sig-thumb" style="max-height:64px"/>' : '<span class="muted small">No signature uploaded</span>')+'</div>'+
        '<input class="field-input" id="principal-sig-name" placeholder="Principal\'s name (printed under the signature)" value="'+escapeHtml(principalName)+'"/>'+
        '<button class="btn btn-primary btn-sm" onclick="uploadPrincipalSignature()">'+(principalSig && principalSig.image ? 'Replace Signature' : 'Upload Signature')+'</button>'+
        '<button class="btn btn-secondary btn-sm" onclick="savePrincipalSignatureName()">Save Name</button>'+
        (principalSig && principalSig.image ? '<button class="btn btn-ghost btn-sm" onclick="clearSignatureImage(\''+principalSig.id+'\')">Remove image</button>' : '')+
        (principalSig && !principalSig.active ? '<button class="btn btn-ghost btn-sm" onclick="toggleActive(\'signatures\',\''+principalSig.id+'\')">Activate (currently hidden on reports)</button>' : '')+
      '</div>'+
    '</div>';

  return ''+
  principalPanel+
  '<div class="card"><div class="card-header"><h3>Comment Library</h3></div>'+
    '<div class="inline-add inline-add-wrap">'+
      '<input class="field-input" id="new-comment-text" placeholder="e.g. Shows great improvement this term."/>'+
      '<select class="field-input" id="new-comment-cat"><option value="positive">Positive</option><option value="neutral">Neutral</option><option value="improvement">Needs Improvement</option></select>'+
      '<button class="btn btn-primary btn-sm" onclick="addCommentTemplate()">Add</button></div>'+
    (commentRows?'<div class="table-wrap"><table class="data-table"><thead><tr><th>Comment</th><th>Category</th><th>Status</th><th></th></tr></thead><tbody>'+commentRows+'</tbody></table></div>':'')+
  '</div>'+
  '<div class="card"><div class="card-header"><h3>Signatures</h3></div>'+
    '<p class="muted small">Signatures are managed here by Admin only - teachers never get a self-upload option. Add one slot per Form Teacher so their actual signature appears on their class\'s report cards.</p>'+
    (sigRows?'<div class="table-wrap"><table class="data-table"><thead><tr><th>Type</th><th>Name</th><th>Signature</th><th></th></tr></thead><tbody>'+sigRows+'</tbody></table></div>':'<div class="empty-inline">No signatures added yet.</div>')+
    (teacherOptions ? '<div class="inline-add" style="margin-top:12px"><select class="field-input" id="new-sig-teacher">'+teacherOptions+'</select>'+
      '<button class="btn btn-primary btn-sm" onclick="addTeacherSignatureSlot()">Add Teacher Signature Slot</button></div>' : '')+
    '<input type="file" accept="image/*" id="sig-file-input" style="display:none" onchange="handleSignatureUpload(event)"/>'+
  '</div>';
}
function addCommentTemplate(){
  var text = el("new-comment-text").value.trim();
  if (!text){ toast("Enter comment text.", "error"); return; }
  state.commentTemplates.push({ id: uid("ct"), text:text, category: el("new-comment-cat").value, sectionId:null, active:true });
  addAudit(state, "Comment template added", text);
  scheduleSave(); renderApp();
}
function addTeacherSignatureSlot(){
  var teacherId = el("new-sig-teacher").value;
  var t = byId(state.users, teacherId);
  if (!t) return;
  state.signatures.push({ id: uid("sig"), role:"FORM_TEACHER", userId:teacherId, name:t.name, image:"", active:true });
  addAudit(state, "Signature slot added", t.name);
  toast("Signature slot added - upload their signature image now.");
  scheduleSave(); renderApp();
}
/* Finds the Principal's signature slot, creating it when missing. */
function ensurePrincipalSlot(){
  var sig = state.signatures.filter(function(x){return x.role==="PRINCIPAL";})[0];
  if (sig) return sig;
  var pu = state.users.filter(function(u){return u.role==="PRINCIPAL" && u.active;})[0];
  var nameEl = el("principal-sig-name");
  var nm = (nameEl && nameEl.value.trim()) || (pu ? pu.name : "Principal");
  sig = { id: uid("sig"), role:"PRINCIPAL", userId: pu ? pu.id : null, name:nm, image:"", active:true };
  state.signatures.push(sig);
  addAudit(state, "Signature slot added", nm + " (Principal)");
  return sig;
}
function uploadPrincipalSignature(){
  var sig = ensurePrincipalSlot();
  _sigTargetId = sig.id;
  el("sig-file-input").click();
}
function savePrincipalSignatureName(){
  var nm = el("principal-sig-name").value.trim();
  if (!nm){ toast("Enter the Principal's name.", "error"); return; }
  var sig = ensurePrincipalSlot();
  sig.name = nm; sig.active = true;
  addAudit(state, "Signature name updated", nm + " (Principal)");
  toast("Principal's name saved.");
  scheduleSave(); renderApp();
}
function renameSignature(sigId){
  var sig = byId(state.signatures, sigId); if (!sig) return;
  var nm = window.prompt("Name printed under this signature:", sig.name || "");
  if (nm === null) return;
  nm = nm.trim(); if (!nm){ toast("Name cannot be empty.", "error"); return; }
  sig.name = nm;
  addAudit(state, "Signature name updated", nm);
  scheduleSave(); renderApp();
}
function clearSignatureImage(sigId){
  var sig = byId(state.signatures, sigId); if (!sig) return;
  sig.image = "";
  addAudit(state, "Signature image removed", sig.name);
  toast("Signature image removed.");
  scheduleSave(); renderApp();
}
var _sigTargetId = null;
function uploadSignature(sigId){ _sigTargetId = sigId; el("sig-file-input").click(); }
function handleSignatureUpload(e){
  var file = e.target.files[0]; if (!file) return;
  var reader = new FileReader();
  reader.onload = function(){
    compressImage(reader.result, 260, function(compressed){
      var sig = byId(state.signatures, _sigTargetId);
      if (!sig) return;
      sig.image = compressed;
      addAudit(state, "Signature uploaded", sig.name);
      toast("Signature uploaded.");
      scheduleSave(); renderApp();
    });
  };
  reader.readAsDataURL(file);
  e.target.value = "";
}

/* Looks up the actual signature image for whoever is the current Form
   Teacher of a given class-arm (used by the report card generator). */
function formTeacherSignatureFor(classArmId){
  var assign = state.formTeacherAssignments.filter(function(a){return a.classArmId===classArmId && a.active;})[0];
  if (!assign) return null;
  return state.signatures.filter(function(s){return s.role==="FORM_TEACHER" && s.userId===assign.teacherId && s.active;})[0] || null;
}
/* ==========================================================================
   20 - SETTINGS: DOMAINS + REPORT TEMPLATES + CUSTOM FIELDS
   ========================================================================== */

function renderDomainsSettings(){
  function domainCard(title, key, inputId){
    var rows = state[key].map(function(d){
      return '<tr><td>'+escapeHtml(d.name)+'</td><td><span class="status-badge status-'+(d.active?'active':'inactive')+'">'+(d.active?'Active':'Inactive')+'</span></td>'+
        '<td class="actions-cell"><button class="btn btn-sm btn-ghost" onclick="toggleActive(\''+key+'\',\''+d.id+'\')">'+(d.active?'Deactivate':'Activate')+'</button>'+
        '<button class="btn btn-sm btn-ghost" onclick="deleteEntity(\''+key+'\',\''+d.id+'\')">'+ICONS("trash")+'</button></td></tr>';
    }).join("");
    return '<div class="card"><div class="card-header"><h3>'+title+'</h3></div>'+
      '<div class="inline-add"><input class="field-input" id="'+inputId+'" placeholder="e.g. Punctuality"/><button class="btn btn-primary btn-sm" onclick="addDomain(\''+key+'\',\''+inputId+'\')">Add</button></div>'+
      (rows?'<div class="table-wrap"><table class="data-table"><thead><tr><th>Domain</th><th>Status</th><th></th></tr></thead><tbody>'+rows+'</tbody></table></div>':'')+
    '</div>';
  }
  return domainCard("Affective Domains", "affectiveDomains", "new-affective") +
         domainCard("Psychomotor Domains", "psychomotorDomains", "new-psychomotor") +
    '<div class="card"><div class="card-header"><h3>Rating Levels</h3></div><p>'+state.ratingLevels.join(" &middot; ")+'</p>'+
    '<p class="muted small">Used across affective/psychomotor rating dropdowns.</p></div>';
}
function addDomain(key, inputId){
  var name = el(inputId).value.trim();
  if (!name){ toast("Enter a domain name.", "error"); return; }
  state[key].push({ id: uid("dom"), name:name, active:true });
  addAudit(state, "Domain added", name);
  scheduleSave(); renderApp();
}

/* Add the shipped luxury templates to existing schools without replacing
   or changing any of their saved templates. New schools already receive them
   from seedState(); style-key checks make this safe to run on every login. */
function ensureBuiltInLuxuryTemplates(target){
  if (!target || !Array.isArray(target.reportTemplates) || !Array.isArray(target.sections)) return false;
  var specs = [
    ["luxury-onyx-gold","SS Premium Onyx & Gold","Senior Secondary",true],
    ["luxury-imperial-emerald","SS Imperial Emerald","Senior Secondary",true],
    ["luxury-sapphire-regal","SS Sapphire Regal","Senior Secondary",true],
    ["luxury-burgundy-royal","JSS Burgundy Royal","Junior Secondary",true],
    ["luxury-platinum-silver","JSS Platinum Silver","Junior Secondary",true],
    ["luxury-midnight-champagne","JSS Midnight Champagne","Junior Secondary",true],
    ["luxury-ivory-gold","Primary Ivory & Gold","Primary",true],
    ["luxury-rosewood","Primary Rosewood Prestige","Primary",true],
    ["luxury-arabesque-emerald","Nursery Arabesque Emerald","Nursery",false],
    ["luxury-obsidian-copper","Nursery Obsidian Copper","Nursery",false]
  ];
  var changed = false;
  specs.forEach(function(spec){
    if (target.reportTemplates.some(function(t){return t.style===spec[0];})) return;
    var section = target.sections.filter(function(s){return String(s.name||"").toLowerCase()===spec[2].toLowerCase();})[0];
    if (!section) return;
    target.reportTemplates.push({
      id:uid("rt"),name:spec[1],sectionIds:[section.id],style:spec[0],
      showPhoto:true,showAttendance:spec[3],showAffective:true,showFees:true,
      showSummary:true,showResults:true,showGradingKey:true,showDomains:true,
      showComments:true,showPosition:true,showSignatures:true,isDefault:false,active:true
    });
    changed = true;
  });
  return changed;
}

var RC_THEMES = [
  ["classic-navy","Classic Navy (double border, gold accent)"],
  ["modern-teal","Modern Teal (clean, solid border)"],
  ["royal-purple","Royal Purple (formal, gold accent)"],
  ["crimson-gold","Crimson & Gold (bold, formal)"],
  ["corporate-slate","Corporate Slate (minimal, professional)"],
  ["elegant-serif","Elegant Serif (traditional, understated)"],
  ["sunburst-orange","Sunburst Orange (playful, child-friendly)"],
  ["forest-green","Forest Green (warm, natural)"],
  ["minimal-mono","Minimal Monochrome (clean, modern)"],
  ["double-frame-formal","Double Frame Formal (ornate border)"],
  ["luxury-onyx-gold","Luxury Onyx & Gold (luxury report design)"],
  ["luxury-imperial-emerald","Imperial Emerald (luxury report design)"],
  ["luxury-sapphire-regal","Sapphire Regal (luxury report design)"],
  ["luxury-burgundy-royal","Burgundy Royal (luxury report design)"],
  ["luxury-platinum-silver","Platinum Silver (luxury report design)"],
  ["luxury-midnight-champagne","Midnight Champagne (luxury report design)"],
  ["luxury-ivory-gold","Ivory & Gold (luxury report design)"],
  ["luxury-rosewood","Rosewood Prestige (luxury report design)"],
  ["luxury-arabesque-emerald","Arabesque Emerald (luxury report design)"],
  ["luxury-obsidian-copper","Obsidian Copper (luxury report design)"]
];

function renderTemplatesSettings(){
  var themeOptions = function(current){
    return RC_THEMES.map(function(t){
      return '<option value="'+t[0]+'"'+(current===t[0]?' selected':'')+'>'+t[1]+'</option>';
    }).join("");
  };
  var rows = state.reportTemplates.map(function(t){
    return '<div class="card"><div class="card-header"><h3>'+escapeHtml(t.name)+'</h3>'+
      '<span class="status-badge status-'+(t.active?'active':'inactive')+'">'+(t.active?'Active':'Inactive')+'</span></div>'+
      '<p class="muted small">Sections: '+t.sectionIds.map(sectionName).join(", ")+'</p>'+
      '<label class="field-label">Visual Theme</label><select class="field-input" onchange="updateTemplateStyle(\''+t.id+'\',this.value)">'+themeOptions(t.style)+'</select>'+
      '<div class="form-grid form-grid-4" style="margin-top:12px">'+
        checkToggle(t.id,'showPhoto','Show student photo',t.showPhoto)+
        checkToggle(t.id,'showAttendance','Show attendance',t.showAttendance)+
        checkToggle(t.id,'showAffective','Show skills/behaviours',t.showAffective)+
        checkToggle(t.id,'showFees','Show fees',t.showFees)+
        checkToggle(t.id,'showSummary','Show performance summary',t.showSummary!==false)+
        checkToggle(t.id,'showResults','Show subject results',t.showResults!==false)+
        checkToggle(t.id,'showGradingKey','Show grading key',t.showGradingKey!==false)+
        checkToggle(t.id,'showDomains','Show skills and behaviour grids',t.showDomains!==false)+
        checkToggle(t.id,'showComments','Show teacher/principal comments',t.showComments!==false)+
        checkToggle(t.id,'showPosition','Show student position',t.showPosition!==false)+
        checkToggle(t.id,'showSignatures','Show signature blocks',t.showSignatures!==false)+
      '</div>'+
      '<div class="form-grid" style="margin-top:12px">'+
        '<div><label class="field-label">Header remark <span class="muted small">(optional, shown under the title)</span></label><input class="field-input" maxlength="140" value="'+escapeHtml(t.headerNote||"")+'" onchange="updateTemplateText(\''+t.id+'\',\'headerNote\',this.value)"/></div>'+
        '<div><label class="field-label">Footer remark <span class="muted small">(optional, shown above the validity line)</span></label><input class="field-input" maxlength="160" value="'+escapeHtml(t.footerNote||"")+'" onchange="updateTemplateText(\''+t.id+'\',\'footerNote\',this.value)"/></div>'+
      '</div>'+
      '<div class="card-footer">'+
        '<label class="checkbox-row"><input type="radio" name="default-template-'+t.sectionIds[0]+'" '+(t.isDefault?'checked':'')+' onchange="setDefaultTemplate(\''+t.id+'\')"/> Set as default for this section</label>'+
        '<button class="btn btn-sm btn-ghost" onclick="resetTemplateDefaults(\''+t.id+'\')">Restore defaults</button>'+
        '<button class="btn btn-sm btn-ghost" style="color:#8E2A3B" onclick="deleteReportTemplate(\''+t.id+'\')">'+ICONS("trash")+' Delete</button>'+
      '</div>'+
    '</div>';
  }).join("");

  var sectionChecks = state.sections.map(function(s){return '<label class="check-chip"><input type="checkbox" class="new-template-section" value="'+s.id+'"/> '+escapeHtml(s.name)+'</label>';}).join("");

  return rows +
  '<div class="card"><div class="card-header"><h3>Create New Report Template</h3></div>'+
    '<input class="field-input" id="new-template-name" placeholder="e.g. SS Executive Slate"/>'+
    '<label class="field-label" style="margin-top:10px">Visual Theme</label><select class="field-input" id="new-template-style">'+themeOptions(null)+'</select>'+
    '<label class="field-label" style="margin-top:10px">Applies to sections</label><div class="check-chip-group">'+sectionChecks+'</div>'+
    '<button class="btn btn-primary btn-sm" style="margin-top:10px" onclick="addReportTemplate()">Create Template</button>'+
  '</div>'+
  '<div class="banner">Preview any theme from the Report Cards page — pick a class, choose a template from the dropdown, then Preview a student.</div>';
}
function checkToggle(templateId, field, label, checked){
  return '<label class="checkbox-row"><input type="checkbox" '+(checked?'checked':'')+' onchange="toggleTemplateFlag(\''+templateId+'\',\''+field+'\',this.checked)"/> '+label+'</label>';
}
function toggleTemplateFlag(templateId, field, value){
  var t = byId(state.reportTemplates, templateId);
  t[field] = value;
  scheduleSave(); renderApp();
}
/* Free-text remarks are stored as plain text, trimmed and length-capped; the report card escapes them on output. */
function updateTemplateText(templateId, field, value){
  if (field !== "headerNote" && field !== "footerNote") return;
  var t = byId(state.reportTemplates, templateId); if (!t) return;
  var v = String(value == null ? "" : value).replace(/\s+/g," ").trim().slice(0, field === "headerNote" ? 140 : 160);
  if (v) t[field] = v; else delete t[field];
  addAudit(state, "Report template remark changed", t.name+" ("+(field==="headerNote"?"header":"footer")+")");
  scheduleSave(); renderApp();
}
/* Restores the template's section toggles and remarks to the shipped defaults. The theme and the default/active flags are left alone. */
function resetTemplateDefaults(templateId){
  var t = byId(state.reportTemplates, templateId); if (!t) return;
  if (!window.confirm("Restore the default sections and remove the header and footer remarks for \""+t.name+"\"? The visual theme is not changed.")) return;
  ["showPhoto","showAttendance","showAffective","showFees"].forEach(function(k){ t[k] = true; });
  ["showSummary","showResults","showGradingKey","showDomains","showComments","showPosition","showSignatures","headerNote","footerNote"].forEach(function(k){ delete t[k]; });
  addAudit(state, "Report template restored to defaults", t.name);
  toast("Template restored to its defaults.");
  scheduleSave(); renderApp();
}
function updateTemplateStyle(templateId, style){
  var t = byId(state.reportTemplates, templateId);
  t.style = style;
  addAudit(state, "Report template style changed", t.name+" -> "+style);
  scheduleSave(); renderApp();
}
function setDefaultTemplate(templateId){
  var t = byId(state.reportTemplates, templateId);
  state.reportTemplates.filter(function(x){return x.sectionIds.some(function(s){return t.sectionIds.indexOf(s)>-1;});}).forEach(function(x){x.isDefault=false;});
  t.isDefault = true;
  scheduleSave(); renderApp();
}
function addReportTemplate(){
  var name = el("new-template-name").value.trim();
  var style = el("new-template-style").value;
  var sectionIds = qsa(".new-template-section:checked").map(function(c){return c.value;});
  if (!name || !sectionIds.length){ toast("Enter a name and select at least one section.", "error"); return; }
  state.reportTemplates.push({ id: uid("rt"), name:name, sectionIds:sectionIds, style:style,
    showPhoto:true, showAttendance:true, showAffective:true, showFees:true, showSummary:true, showResults:true, showGradingKey:true, showDomains:true, showComments:true, showPosition:true, isDefault:false, active:true });
  addAudit(state, "Report template created", name);
  toast("Template created.");
  scheduleSave(); renderApp();
}
function deleteReportTemplate(templateId){
  var t = byId(state.reportTemplates, templateId);
  if (t.isDefault){ toast("This is a section's default template. Set another template as default first.", "error"); return; }
  if (!window.confirm("Delete the \""+t.name+"\" template? This cannot be undone.")) return;
  state.reportTemplates = state.reportTemplates.filter(function(x){return x.id!==templateId;});
  addAudit(state, "Report template deleted", t.name);
  toast("Template deleted.");
  scheduleSave(); renderApp();
}

function renderCustomFieldsSettings(){
  var rows = state.customFieldDefs.map(function(cf){
    return '<tr><td>'+escapeHtml(cf.name)+'</td><td>'+cf.type+'</td><td>'+(cf.required?"Required":"Optional")+'</td>'+
      '<td>'+(cf.sectionIds&&cf.sectionIds.length?cf.sectionIds.map(sectionName).join(", "):"All sections")+'</td>'+
      '<td class="actions-cell"><button class="btn btn-sm btn-ghost" onclick="toggleActive(\'customFieldDefs\',\''+cf.id+'\')">'+(cf.active?'Deactivate':'Activate')+'</button>'+
      '<button class="btn btn-sm btn-ghost" onclick="deleteEntity(\'customFieldDefs\',\''+cf.id+'\')">'+ICONS("trash")+'</button></td></tr>';
  }).join("");
  return '<div class="card"><div class="card-header"><h3>Custom Student Fields</h3></div>'+
    '<div class="form-grid form-grid-4">'+
      '<div><input class="field-input" id="cf-name" placeholder="Field name e.g. House"/></div>'+
      '<div><select class="field-input" id="cf-type"><option value="text">Text</option><option value="number">Number</option><option value="date">Date</option><option value="select">Dropdown</option></select></div>'+
      '<div><label class="checkbox-row"><input type="checkbox" id="cf-required"/> Required</label></div>'+
      '<div><button class="btn btn-primary btn-block" onclick="addCustomField()">Add Field</button></div>'+
    '</div>'+
    (rows?'<div class="table-wrap"><table class="data-table"><thead><tr><th>Field</th><th>Type</th><th>Required?</th><th>Sections</th><th></th></tr></thead><tbody>'+rows+'</tbody></table></div>':'<div class="empty-inline">No custom fields defined yet.</div>')+
  '</div>';
}
function addCustomField(){
  var name = el("cf-name").value.trim();
  if (!name){ toast("Enter a field name.", "error"); return; }
  state.customFieldDefs.push({ id: uid("cf"), name:name, type: el("cf-type").value, required: el("cf-required").checked, sectionIds:[], order: state.customFieldDefs.length+1, active:true });
  addAudit(state, "Custom field added", name);
  scheduleSave(); renderApp();
}
/* ==========================================================================
   21 - SETTINGS: SCHOOL PROFILE/BRANDING + SESSIONS/TERMS
   ========================================================================== */

function renderSchoolProfileSettings(){
  var s = state.school;
  return '<div class="card"><div class="card-header"><h3>School Profile</h3></div>'+
    '<div class="photo-uploader">'+
      '<div class="photo-preview" id="logo-preview">'+(s.logo?'<img src="'+s.logo+'"/>':'<span>'+ICONS("camera")+'</span>')+'</div>'+
      '<input type="file" accept="image/*" id="logo-input" style="display:none" onchange="handleLogoSelect(event)"/>'+
      '<div class="photo-actions"><button class="btn btn-sm btn-secondary" onclick="document.getElementById(\'logo-input\').click()">Upload Logo</button></div>'+
    '</div>'+
    '<div class="form-grid">'+
      '<div><label class="field-label">School Name</label><input class="field-input" id="school-name" value="'+escapeHtml(s.name)+'"/></div>'+
      '<div><label class="field-label">Motto</label><input class="field-input" id="school-motto" value="'+escapeHtml(s.motto)+'"/></div>'+
      '<div class="span-2"><label class="field-label">Address</label><input class="field-input" id="school-address" value="'+escapeHtml(s.address)+'"/></div>'+
      '<div><label class="field-label">Phone</label><input class="field-input" id="school-phone" value="'+escapeHtml(s.phone)+'"/></div>'+
      '<div><label class="field-label">Email</label><input class="field-input" id="school-email" value="'+escapeHtml(s.email)+'"/></div>'+
      '<div><label class="field-label">Website</label><input class="field-input" id="school-website" value="'+escapeHtml(s.website)+'"/></div>'+
    '</div>'+
    '<button class="btn btn-primary" style="margin-top:12px" onclick="saveSchoolProfile()">Save Profile</button>'+
  '</div>';
}
var _pendingLogo = null;
function handleLogoSelect(e){
  var file = e.target.files[0]; if (!file) return;
  var reader = new FileReader();
  reader.onload = function(){
    compressImage(reader.result, 240, function(compressed){
      _pendingLogo = compressed;
      el("logo-preview").innerHTML = '<img src="'+compressed+'"/>';
    });
  };
  reader.readAsDataURL(file);
}
function saveSchoolProfile(){
  state.school.name = el("school-name").value.trim();
  state.school.motto = el("school-motto").value.trim();
  state.school.address = el("school-address").value.trim();
  state.school.phone = el("school-phone").value.trim();
  state.school.email = el("school-email").value.trim();
  state.school.website = el("school-website").value.trim();
  if (_pendingLogo) state.school.logo = _pendingLogo;
  addAudit(state, "School profile updated", state.school.name);
  toast("School profile saved.");
  _pendingLogo = null;
  scheduleSave(); renderApp();
}

function renderSessionsSettings(){
  var sessionRows = state.sessions.map(function(s){
    var termCount = state.terms.filter(function(t){return t.sessionId===s.id;}).length;
    return '<tr><td>'+escapeHtml(s.name)+'</td><td>'+termCount+' term(s)</td>'+
      '<td><span class="status-badge status-'+(s.active?'active':'inactive')+'">'+(s.active?'Active':'Inactive')+'</span></td>'+
      '<td class="actions-cell"><button class="btn btn-sm btn-ghost" onclick="renameEntity(\'sessions\',\''+s.id+'\')">Rename</button>'+
      '<button class="btn btn-sm btn-ghost" onclick="toggleAcademicSession(\''+s.id+'\')">'+(s.active?'Deactivate':'Activate')+'</button>'+
      '<button class="btn btn-sm btn-ghost" style="color:#8E2A3B" onclick="deleteAcademicSession(\''+s.id+'\')">Delete</button></td></tr>';
  }).join("");
  var termRows = state.terms.filter(function(t){return t.sessionId===state.currentSessionId;}).sort(function(a,b){return a.order-b.order;}).map(function(t){
    return '<tr><td>'+escapeHtml(t.name)+'</td><td>'+t.order+'</td>'+
      '<td><input type="date" class="field-input field-input-sm" value="'+(t.nextTermStartDate||'')+'" onchange="updateTermStartDate(\''+t.id+'\',this.value)"/></td>'+
      '<td class="actions-cell"><button class="btn btn-sm btn-ghost" onclick="renameEntity(\'terms\',\''+t.id+'\')">Rename</button>'+
      '<button class="btn btn-sm btn-ghost" style="color:#8E2A3B" onclick="deleteAcademicTerm(\''+t.id+'\')">Delete</button></td></tr>';
  }).join("");
  return '<div class="grid-2">'+
    '<div class="card"><div class="card-header"><h3>Academic Sessions</h3></div>'+
      '<div class="inline-add"><input class="field-input" id="new-session-name" placeholder="e.g. 2027/2028"/><button class="btn btn-primary btn-sm" onclick="addSession()">Add Session</button></div>'+
      '<div class="table-wrap"><table class="data-table"><thead><tr><th>Session</th><th>Terms</th><th>Status</th><th></th></tr></thead><tbody>'+sessionRows+'</tbody></table></div>'+
    '</div>'+
    '<div class="card"><div class="card-header"><h3>Terms — current session</h3></div>'+
      '<div class="inline-add"><input class="field-input" id="new-term-name" placeholder="e.g. Fourth Term"/><button class="btn btn-primary btn-sm" onclick="addTerm()">Add Term</button></div>'+
      '<p class="muted small">"Next Term Begins" prints on report cards.</p>'+
      '<div class="table-wrap"><table class="data-table"><thead><tr><th>Term</th><th>Order</th><th>Next Term Begins</th><th></th></tr></thead><tbody>'+termRows+'</tbody></table></div>'+
    '</div>'+
  '</div>' + renderTermArchivesPanel();
}

function toggleAcademicSession(sessionId){
  var session = byId(state.sessions, sessionId); if (!session) return;
  if (sessionId === state.currentSessionId && session.active){
    toast("Switch to another academic session before deactivating the current session.", "error"); return;
  }
  session.active = !session.active;
  addAudit(state, session.active ? "Academic session activated" : "Academic session deactivated", session.name);
  toast(session.active ? "Session activated." : "Session deactivated.");
  scheduleSave(); renderApp();
}
function deleteAcademicSession(sessionId){
  var session = byId(state.sessions, sessionId); if (!session) return;
  if (sessionId === state.currentSessionId){ toast("Switch to another academic session before deleting this one.", "error"); return; }
  var terms = state.terms.filter(function(t){return t.sessionId===sessionId;});
  var termIds = terms.map(function(t){return t.id;});
  var archived = (typeof _termArchiveRows!=="undefined" && _termArchiveRows.some(function(x){return x.session_id===sessionId || x.sessionId===sessionId || termIds.indexOf(x.term_id||x.termId)>-1;}));
  var hasRows = ["scores","teacherAssignments","formTeacherAssignments"].some(function(key){
    return (state[key]||[]).some(function(x){return x.sessionId===sessionId || termIds.indexOf(x.termId)>-1;});
  });
  var hasMaps = ["subjectProgress","classSubjectStatus","classApproval","studentComments","domainScores","attendance"].some(function(key){
    return Object.keys(state[key]||{}).some(function(k){return k.indexOf(sessionId)>-1 || termIds.some(function(id){return k.indexOf(id)>-1;});});
  });
  if (archived || hasRows || hasMaps){ toast("This session contains academic or archived history and cannot be deleted. Deactivate it to preserve its records.", "error"); return; }
  if (!window.confirm("Delete unused session "+session.name+" and its "+terms.length+" empty term(s)? This cannot be undone.")) return;
  state.terms = state.terms.filter(function(t){return t.sessionId!==sessionId;});
  state.sessions = state.sessions.filter(function(x){return x.id!==sessionId;});
  addAudit(state, "Academic session deleted", session.name);
  scheduleSave(); renderApp();
}
function deleteAcademicTerm(termId){
  var term = byId(state.terms, termId); if (!term) return;
  if (termId === state.currentTermId){ toast("The currently selected term cannot be deleted.", "error"); return; }
  var hasRows = ["scores","teacherAssignments"].some(function(key){
    return (state[key]||[]).some(function(x){return x.termId===termId;});
  });
  var hasMaps = ["subjectProgress","classSubjectStatus","classApproval","studentComments","domainScores","attendance"].some(function(key){
    return Object.keys(state[key]||{}).some(function(k){return k.indexOf(termId)>-1;});
  });
  var archived = (typeof _termArchiveRows!=="undefined" && _termArchiveRows.some(function(x){return x.term_id===termId || x.termId===termId;}));
  if (hasRows || hasMaps || archived){ toast("This term has academic or archived history. Keep it for records; do not delete it.", "error"); return; }
  if (!window.confirm("Delete "+term.name+"? This cannot be undone.")) return;
  state.terms = state.terms.filter(function(x){return x.id!==termId;});
  addAudit(state, "Academic term deleted", term.name);
  scheduleSave(); renderApp();
}

function addSession(){
  var name = el("new-session-name").value.trim();
  if (!name){ toast("Enter a session name.", "error"); return; }
  var newSession = { id: uid("sess"), name:name, active:true };
  state.sessions.push(newSession);
  ["First Term","Second Term","Third Term"].forEach(function(n,i){
    state.terms.push({ id: uid("term"), sessionId:newSession.id, name:n, order:i+1, nextTermStartDate:"" });
  });
  addAudit(state, "Session created", name);
  scheduleSave(); renderApp();
}
function addTerm(){
  var name = el("new-term-name").value.trim();
  if (!name){ toast("Enter a term name.", "error"); return; }
  var count = state.terms.filter(function(t){return t.sessionId===state.currentSessionId;}).length;
  state.terms.push({ id: uid("term"), sessionId: state.currentSessionId, name:name, order: count+1, nextTermStartDate:"" });
  addAudit(state, "Term created", name);
  scheduleSave(); renderApp();
}
function updateTermStartDate(termId, value){
  var t = byId(state.terms, termId);
  t.nextTermStartDate = value;
  scheduleSave(); renderApp();
}
/* ==========================================================================
   22 - SETTINGS: USERS (whole-school roles) + BACKUP + MY PROFILE
   ========================================================================== */

function renderUsersSettings(){
  var currentUserRole = state.currentUser.role;
  var currentUserId = state.currentUser.id;
  var wholeSchoolUsers = state.users.slice();
  var rows = wholeSchoolUsers.map(function(u){
    var protectedRow = u.role==="SUPER_ADMIN" || u.id===currentUserId;
    var contactBtn = (u.role!=="SUPER_ADMIN" || currentUserRole==="SUPER_ADMIN") ? '<button class="btn btn-sm btn-ghost" onclick="openStaffContactForm(\''+u.id+'\')">Contact</button>' : '';
    var actions = contactBtn + (protectedRow
      ? '<span class="muted small">'+(u.id===currentUserId?"This is you":"Protected")+'</span>'
      : '<button class="btn btn-sm btn-ghost" onclick="toggleUserActive(\''+u.id+'\')">'+(u.active?'Deactivate':'Activate')+'</button>'+
        '<button class="btn btn-sm btn-ghost" style="color:#8E2A3B" onclick="deleteWholeSchoolUser(\''+u.id+'\')">Delete</button>');
    return '<tr><td>'+escapeHtml(u.name)+'</td><td>'+escapeHtml(u.username)+'</td><td>'+ROLE_LABELS[u.role]+'</td>'+
      '<td><span class="status-badge status-'+(u.active?'active':'inactive')+'">'+(u.active?'Active':'Inactive')+'</span></td>'+
      '<td class="actions-cell">'+actions+'</td></tr>';
  }).join("");
  var roleOptions = ["ADMIN","PRINCIPAL","ACADEMIC_SUPERVISOR","PROPRIETOR","ACCOUNTANT"].map(function(r){return '<option value="'+r+'">'+ROLE_LABELS[r]+'</option>';}).join("");
  var canAddSuper = currentUserRole==="SUPER_ADMIN";
  return '<div class="card"><div class="card-header"><h3>Whole-School Users</h3></div>'+
    '<div class="form-grid form-grid-4">'+
      '<div><input class="field-input" id="wu-name" placeholder="Full name"/></div>'+
      '<div><input class="field-input" id="wu-username" placeholder="Username"/></div>'+
      '<div><select class="field-input" id="wu-role">'+roleOptions+(canAddSuper?'<option value="SUPER_ADMIN">Super Admin</option>':'')+'</select></div>'+
      '<div><input class="field-input" id="wu-password" placeholder="Password"/></div>'+
    '</div>'+
    '<button class="btn btn-primary btn-sm" style="margin-top:8px" onclick="addWholeSchoolUser()">Add User</button>'+
    '<div class="table-wrap" style="margin-top:14px"><table class="data-table"><thead><tr><th>Name</th><th>Username</th><th>Role</th><th>Status</th><th></th></tr></thead><tbody>'+rows+'</tbody></table></div>'+
  '</div>';
}
function addWholeSchoolUser(){
  var name = el("wu-name").value.trim(), username = el("wu-username").value.trim().toLowerCase(), role = el("wu-role").value, password = el("wu-password").value;
  if (!name || !username || !password){ toast("Fill in all fields.", "error"); return; }
  if (state.users.some(function(u){return u.username.toLowerCase()===username;})){ toast("Username already exists.", "error"); return; }
  state.users.push({ id: uid("user"), username:username, password:password, name:name, role:role, photo:"", signature:"", active:true });
  addAudit(state, "Whole-school user created", name+" ("+role+")");
  toast("User created.");
  scheduleSave(); renderApp();
}
function toggleUserActive(userId){
  var u = byId(state.users, userId);
  u.active = !u.active;
  addAudit(state, u.active?"User activated":"User deactivated", u.name);
  scheduleSave(); renderApp();
}
function deleteWholeSchoolUser(userId){
  var u = byId(state.users, userId);
  if (!u) return;
  if (u.id === state.currentUser.id){ toast("You can't delete your own account while logged in as it.", "error"); return; }
  if (u.role === "SUPER_ADMIN"){ toast("Super Admin accounts are protected and can't be deleted.", "error"); return; }
  if (!window.confirm("Permanently delete "+u.name+"'s account ("+ROLE_LABELS[u.role]+")? This cannot be undone.")) return;
  if (u.role === "TEACHER") {
    (state.teacherAssignments||[]).forEach(function(a){if(a.teacherId===userId)a.active=false;});
    (state.formTeacherAssignments||[]).forEach(function(a){if(a.teacherId===userId)a.active=false;});
  }
  state.users = state.users.filter(function(x){return x.id!==userId;});
  addAudit(state, "User deleted", u.name);
  toast("User deleted.");
  scheduleSave(); renderApp();
}

function renderBackupSettings(){
  var demoStudentCount = state.students.filter(function(s){return s.isDemo;}).length;
  var demoUserCount = state.users.filter(function(u){return u.isDemo && u.id!==state.currentUser.id;}).length;
  var hasRealStudents = state.students.some(function(s){return !s.isDemo;});
  return '<div class="card"><div class="card-header"><h3>Backup &amp; Restore</h3></div>'+
    '<p class="muted">All school data lives in your live school database, shared across every device. Export a backup regularly and keep a copy somewhere safe, in case anything ever goes wrong with the database itself.</p>'+
    '<div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:10px">'+
      '<button class="btn btn-primary" onclick="exportBackup()">Export Backup (.json)</button>'+
      '<button class="btn btn-secondary" onclick="document.getElementById(\'restore-input\').click()">Import Backup</button>'+
      '<input type="file" accept="application/json" id="restore-input" style="display:none" onchange="importBackupFromFile(this.files[0])"/>'+
    '</div>'+
  '</div>'+
  '<div class="card"><div class="card-header"><h3>Demo Data</h3></div>'+
    '<p class="muted">This installation currently '+(demoStudentCount||demoUserCount ? 'still contains '+demoStudentCount+' demo student(s) and '+demoUserCount+' demo account(s).' : 'no longer contains demo data.')+'</p>'+
    '<div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:10px">'+
      (demoStudentCount||demoUserCount ? '<button class="btn btn-secondary" onclick="deleteDemoData()">Remove Demo Accounts &amp; Students</button>' : '')+
      (hasRealStudents ? '' : '<button class="btn btn-secondary" onclick="resetToDemo()">Reload Demo Data</button>')+
      '<button class="btn btn-ghost" style="color:#8E2A3B" onclick="wipeAllData()">Wipe All Data</button>'+
    '</div>'+
  '</div>';
}

function renderMyProfileSettings(){
  var u = byId(state.users, state.currentUser.id);
  return '<div class="card"><div class="card-header"><h3>My Profile</h3></div>'+
    '<div class="form-grid">'+
      '<div><label class="field-label">Full Name</label><input class="field-input" id="mp-name" value="'+escapeHtml(u.name)+'"/></div>'+
      '<div><label class="field-label">New Password (leave blank to keep unchanged)</label><input class="field-input" type="text" id="mp-password"/></div>'+
    '</div>'+
    '<button class="btn btn-primary" style="margin-top:12px" onclick="saveMyProfile()">Save</button>'+
  '</div>';
}
function saveMyProfile(){
  var u = byId(state.users, state.currentUser.id);
  u.name = el("mp-name").value.trim() || u.name;
  var pw = el("mp-password").value;
  if (pw) u.password = pw;
  state.currentUser.name = u.name;
  addAudit(state, "Profile updated", u.name);
  toast("Profile saved.");
  scheduleSave(); renderApp();
}

function deleteDemoData(){
  var currentId = state.currentUser.id;
  var demoStudents = state.students.filter(function(s){return s.isDemo;});
  var demoUsers = state.users.filter(function(u){return u.isDemo && u.id!==currentId;});
  if (!demoStudents.length && !demoUsers.length){ toast("No demo data left to remove.", "warn"); return; }

  var keepingNote = state.users.filter(function(u){return u.isDemo && u.id===currentId;}).length
    ? " Your own currently logged-in demo account will be KEPT so you don't lose access - create yourself a real account first if you want to remove it too."
    : "";
  if (!window.confirm("Remove "+demoStudents.length+" demo student(s) and "+demoUsers.length+" demo staff account(s), plus their scores/assignments/comments?"+keepingNote+" This cannot be undone.")) return;

  var demoStudentIds = demoStudents.map(function(s){return s.id;});
  var demoUserIds = demoUsers.map(function(u){return u.id;});

  state.students = state.students.filter(function(s){return !s.isDemo;});
  state.users = state.users.filter(function(u){return !(u.isDemo && u.id!==currentId);});
  state.scores = state.scores.filter(function(s){return demoStudentIds.indexOf(s.studentId)===-1;});
  state.teacherAssignments = state.teacherAssignments.filter(function(a){return demoUserIds.indexOf(a.teacherId)===-1;});
  state.formTeacherAssignments = state.formTeacherAssignments.filter(function(a){return demoUserIds.indexOf(a.teacherId)===-1;});
  Object.keys(state.studentComments).forEach(function(k){ if (demoStudentIds.indexOf(k.split("::")[0])>-1) delete state.studentComments[k]; });
  Object.keys(state.domainScores).forEach(function(k){ if (demoStudentIds.indexOf(k.split("::")[0])>-1) delete state.domainScores[k]; });
  Object.keys(state.attendance).forEach(function(k){ if (demoStudentIds.indexOf(k.split("::")[0])>-1) delete state.attendance[k]; });
  state.isDemoData = false;

  addAudit(state, "Demo data removed", demoStudents.length+" student(s), "+demoUsers.length+" account(s)");
  toast("Demo data removed.");
  scheduleSave(); renderApp();
}

/* Staff contact details: used only for SMS/email messages sent by school leadership. Other staff never receive them
   (the server's scoped state exposes only id, name, role, photo and signature of colleagues). */
function openStaffContactForm(userId){
  var u = byId(state.users, userId); if (!u) return;
  openModal('<div class="modal-header"><h3>Contact details</h3><button class="icon-btn" onclick="closeModal()">'+ICONS("x")+'</button></div>'+
    '<div class="modal-body"><p class="muted">'+escapeHtml(u.name)+' · used only for SMS and email messages sent by school leadership. Other staff cannot see it.</p>'+
    '<div class="form-grid"><div><label class="field-label">Mobile phone</label><input class="field-input" id="sc-phone" inputmode="tel" placeholder="08012345678" value="'+escapeHtml(u.phone||"")+'"/></div>'+
    '<div><label class="field-label">Email</label><input class="field-input" id="sc-email" type="email" value="'+escapeHtml(u.email||"")+'"/></div></div></div>'+
    '<div class="modal-footer"><button class="btn btn-ghost" onclick="closeModal()">Cancel</button><button class="btn btn-primary" onclick="saveStaffContactForm(\''+u.id+'\')">Save</button></div>');
}
function saveStaffContactForm(userId){
  var u = byId(state.users, userId); if (!u) return;
  var phone = el("sc-phone").value.trim(), email = el("sc-email").value.trim(), digits = phone.replace(/[^\d]/g,"");
  if (phone && !(/^0\d{10}$/.test(digits) || /^[789]\d{9}$/.test(digits) || /^234\d{10}$/.test(digits) || (phone.charAt(0)==="+" && digits.length>=10 && digits.length<=15))){ toast("Enter a valid phone number, e.g. 08012345678 or +2348012345678.", "error"); return; }
  if (email && !/^[^\s@<>(),;:"]+@[^\s@<>(),;:"]+\.[^\s@<>(),;:"]+$/.test(email)){ toast("Enter a valid email address.", "error"); return; }
  if (phone) u.phone = phone; else delete u.phone;
  if (email) u.email = email; else delete u.email;
  addAudit(state, "Staff contact updated", u.name);
  toast("Contact details saved."); closeModal(); scheduleSave(); renderApp();
}
/* ==========================================================================
   23 - BOOT
   ========================================================================== */

var deferredInstallPrompt = null;
var installPromptAvailable = false;
window.addEventListener("beforeinstallprompt", function(e){
  e.preventDefault();
  deferredInstallPrompt = e;
  installPromptAvailable = true;
  qsa(".install-app-btn").forEach(function(btn){ btn.style.display = ""; });
});
function triggerInstall(){
  if (!deferredInstallPrompt) return;
  deferredInstallPrompt.prompt();
  deferredInstallPrompt.userChoice.then(function(){
    deferredInstallPrompt = null;
    installPromptAvailable = false;
    qsa(".install-app-btn").forEach(function(btn){ btn.style.display = "none"; });
  });
}

/* app.js is loaded dynamically by index.html so it may finish AFTER the
   browser's DOMContentLoaded event on slower mobile connections. Listening
   only for that event can leave the entire page blank forever. Start now
   when parsing has already completed; otherwise wait for the event. */
function bootEscapeHtml(value){
  if(typeof escapeHtml==="function") return escapeHtml(value);
  return String(value===undefined||value===null?"":value).replace(/[&<>"']/g,function(ch){
    return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch];
  });
}

function showBootConnectionError(){
  var root=el("app-root");
  if(!root)return;
  root.innerHTML='<section class="boot-loading boot-error-screen" role="alert" aria-live="assertive">'+
    '<div class="boot-brand"><img src="icons/icon-192.png" alt="School crest" decoding="async"/><strong>Connection problem</strong><span>Ladybird School Management</span></div>'+
    '<div class="boot-error-card"><div class="boot-error-icon" aria-hidden="true">!</div>'+
    '<h2>We could not connect to the school server</h2>'+
    '<p>Check your internet connection and try again. Your school records have not been deleted or changed.</p>'+
    '<p class="boot-network-status">'+(navigator.onLine===false?'Your device appears to be offline.':'The server may be temporarily unavailable.')+'</p>'+
    '<button type="button" class="btn btn-primary boot-retry-btn" onclick="window.location.reload()">Try again</button>'+
    '</div></section>';
}

function bootLadybirdApp(){
  var root = el("app-root");
  if (root){
    var splashTitle=String(document.title||"").toLowerCase().indexOf("ladybird")>-1?"Ladybird School":String(document.title||"School Portal").split(" - ")[0];
    var splashSubtitle=splashTitle.toLowerCase().indexOf("ladybird")>-1?"Audu Bako Memorial College":"Secure academic workspace";
    root.innerHTML = '<div class="boot-loading"><div class="boot-brand"><img src="icons/icon-192.png" alt="School crest" decoding="async"/><strong>'+bootEscapeHtml(splashTitle)+'</strong><span>'+bootEscapeHtml(splashSubtitle)+'</span></div><div class="boot-spinner"></div><p>Connecting to the live school database…</p></div>';
  }
  loadState(function(){
    /* Apply the configured school identity once school settings have loaded. */
    if (root && typeof root.querySelector === "function" && state && state.school){
      var splashBrand=root.querySelector(".boot-brand");
      var splashLogo=splashBrand && splashBrand.querySelector("img");
      var splashName=splashBrand && splashBrand.querySelector("strong");
      var splashSub=splashBrand && splashBrand.querySelector("span");
      if (splashLogo && state.school.logo) splashLogo.src=state.school.logo;
      if (splashLogo) splashLogo.alt="School crest";
      if (splashName && state.school.name) splashName.textContent=state.school.name;
      if (splashSub) splashSub.textContent=schoolBrandSubtitle();
    }
    restoreLocalSession();
    renderApp();
  });
  if ("serviceWorker" in navigator){
    navigator.serviceWorker.register("service-worker.js").catch(function(){ /* offline install optional */ });
  }
  window.addEventListener("online", function(){ toast("Back online — syncing with the live database."); });
  window.addEventListener("offline", function(){ toast("You're offline — changes will sync once you're back online.", "warn"); });
}

if (document.readyState === "loading"){
  document.addEventListener("DOMContentLoaded", bootLadybirdApp, { once:true });
} else {
  bootLadybirdApp();
}
/* ==========================================================================
   30 - SCHOOL FEES (UPGRADE, slice 3)
   Fee setup, invoices, MANUAL payments (cash / bank transfer / POS), discounts &
   waivers with approval, receipts, reversals and collection reports.
   All money is whole KOBO on the wire; people type and read Naira.
   No online payments exist anywhere in this module (decision D5).
   The server re-checks every permission - the checks below only decide what to show.
   ========================================================================== */

var FEES_ROLES = {
  config:  ["SUPER_ADMIN","ADMIN","ACCOUNTANT"],
  invoice: ["SUPER_ADMIN","ADMIN","ACCOUNTANT"],
  money:   ["SUPER_ADMIN","ACCOUNTANT"],
  approve: ["SUPER_ADMIN","ADMIN"],
  voidInv: ["SUPER_ADMIN","ADMIN"],
  editInv: ["SUPER_ADMIN","ADMIN"],
  read:    ["SUPER_ADMIN","ADMIN","ACCOUNTANT"],
  report:  ["SUPER_ADMIN","ADMIN","ACCOUNTANT","PROPRIETOR"],
  bulkVoid: ["SUPER_ADMIN","ADMIN","ACCOUNTANT"]
};
function feesCan(kind){ return !!state.currentUser && FEES_ROLES[kind].indexOf(state.currentUser.role) > -1; }

/* Receipt presentation is school-configurable, but deliberately allow-listed.
   Invalid or legacy values fall back to a safe, readable receipt design. */
function normalizeLadybirdReceiptDesign(input){
  input = input && typeof input === "object" && !Array.isArray(input) ? input : {};
  var accent = typeof input.accent === "string" && /^#[0-9a-fA-F]{6}$/.test(input.accent) ? input.accent.toUpperCase() : "#14213D";
  return {
    accent:accent,
    density:input.density === "compact" ? "compact" : "standard",
    showMotto:input.showMotto !== false,
    showContact:input.showContact !== false
  };
}

var FEES = { tab:"overview", ctx:"", loading:{}, summary:null, debtors:null, pending:null, cats:null, structs:null,
             invoices:null, filter:{ classArmId:"", status:"", search:"" }, report:null, repForm:null, detail:null, opId:null, receipt:null };

/* ---------- money (integers only - no floating point maths on money) ---------- */
function feesFmt(kobo){
  kobo = Math.round(Number(kobo)||0);
  var neg = kobo < 0; kobo = Math.abs(kobo);
  var whole = String(Math.floor(kobo/100)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return (neg?"-":"") + "\u20A6" + whole + "." + ("0"+(kobo%100)).slice(-2);
}
/* "15,000.50" -> 1500050 ; returns null for anything that is not a valid amount */
function feesParseNaira(text){
  var s = String(text==null?"":text).replace(/[,\s\u20A6]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  var p = s.split(".");
  var k = parseInt(p[0],10)*100 + (p[1] ? parseInt((p[1]+"0").slice(0,2),10) : 0);
  return (isFinite(k) && k <= 10000000000000) ? k : null;
}
function feesNairaInput(kobo){ kobo = Number(kobo)||0; return String(Math.floor(kobo/100)) + ((kobo%100) ? "." + ("0"+(kobo%100)).slice(-2) : ""); }

var FEES_ONES = ["","One","Two","Three","Four","Five","Six","Seven","Eight","Nine","Ten","Eleven","Twelve","Thirteen","Fourteen","Fifteen","Sixteen","Seventeen","Eighteen","Nineteen"];
var FEES_TENS = ["","","Twenty","Thirty","Forty","Fifty","Sixty","Seventy","Eighty","Ninety"];
function feesWords(n){
  if (n === 0) return "Zero";
  function below1000(x){
    var out = [];
    if (x >= 100){ out.push(FEES_ONES[Math.floor(x/100)] + " Hundred"); x = x % 100; if (x) out.push("and"); }
    if (x >= 20){ out.push(FEES_TENS[Math.floor(x/10)] + (x%10 ? "-" + FEES_ONES[x%10] : "")); }
    else if (x > 0){ out.push(FEES_ONES[x]); }
    return out.join(" ");
  }
  var units = [[1000000000,"Billion"],[1000000,"Million"],[1000,"Thousand"]];
  var parts = [];
  units.forEach(function(u){ if (n >= u[0]){ parts.push(below1000(Math.floor(n/u[0])) + " " + u[1]); n = n % u[0]; } });
  if (n > 0){ var tail = below1000(n); parts.push((parts.length && n < 100 ? "and " : "") + tail); }
  return parts.join(" ");
}
function feesAmountInWords(kobo){
  kobo = Math.round(Number(kobo)||0);
  var naira = Math.floor(kobo/100), k = kobo % 100;
  var s = feesWords(naira) + " Naira";
  if (k) s += " and " + feesWords(k) + " Kobo";
  return s + " Only";
}

/* ---------- server calls ---------- */
function feesGet(action, params){
  var q = "?action=" + encodeURIComponent(action);
  Object.keys(params||{}).forEach(function(k){ var v = params[k]; if (v !== undefined && v !== null && v !== "") q += "&" + k + "=" + encodeURIComponent(v); });
  return apiCall("/fees" + q, { method:"GET" });
}
function feesPost(body){
  return apiCall("/fees", { method:"POST", headers:{ "Content-Type":"application/json" }, body: JSON.stringify(body) });
}
function feesFail(res){ toast((res && res.error) || "Something went wrong. Please try again.", "error"); }
function feesRefresh(){ if (state.view === "fees") renderApp(); }
function feesCtx(){ return { sessionId: state.currentSessionId, termId: state.currentTermId }; }
function feesSyncCtx(){
  var key = state.currentSessionId + "|" + state.currentTermId;
  if (FEES.ctx !== key){ FEES.ctx = key; FEES.summary = null; FEES.debtors = null; FEES.invoices = null; FEES.report = null; FEES.structs = null; FEES.pending = null; FEES.loading = {}; }
}
/* load once; on failure remember the error so we never retry in a loop */
function feesEnsure(key, loader){
  if (FEES[key] !== null || FEES.loading[key]) return;
  FEES.loading[key] = true;
  Promise.resolve().then(loader).then(function(res){
    FEES[key] = res && res.ok ? res : { error: (res && res.error) || "Could not load.", code: res && res.code };
  }).catch(function(err){
    console.warn("Fees data request failed:", key, err);
    FEES[key] = { error:"We could not load this fees information. Check your connection and try again." };
  }).finally(function(){
    FEES.loading[key] = false;
    feesRefresh();
  });
}
function feesLoadSummary(){ feesEnsure("summary", function(){ return feesGet("summary", feesCtx()); }); }
function feesLoadDebtors(){ feesEnsure("debtors", function(){ return feesGet("report", { type:"debtors", sessionId: state.currentSessionId, termId: state.currentTermId }); }); }
function feesLoadPending(){ if (feesCan("approve") || feesCan("money")) feesEnsure("pending", function(){ return feesGet("pending-adjustments"); }); }
function feesLoadCats(){ feesEnsure("cats", function(){ return feesGet("categories"); }); }
function feesLoadStructs(){ feesEnsure("structs", function(){ return feesGet("structures", { sessionId: state.currentSessionId }); }); }
function feesInvoiceQuery(offset){
  return feesGet("invoices", { sessionId: state.currentSessionId, termId: state.currentTermId,
    classArmId: FEES.filter.classArmId, status: FEES.filter.status, search: FEES.filter.search,
    limit: 300, offset: offset || 0 });
}
function feesLoadInvoices(){
  feesEnsure("invoices", function(){ return feesInvoiceQuery(0); });
}
function feesLoadMoreInvoices(){
  var current = FEES.invoices;
  if (!current || current.error || !current.hasMore || FEES.loading.more) return;
  FEES.loading.more = true;
  var requestedFilter = [state.currentSessionId, state.currentTermId, FEES.filter.classArmId, FEES.filter.status, FEES.filter.search].join("|");
  feesInvoiceQuery(current.offset + current.invoices.length).then(function(res){
    var liveFilter = [state.currentSessionId, state.currentTermId, FEES.filter.classArmId, FEES.filter.status, FEES.filter.search].join("|");
    if (FEES.invoices !== current || liveFilter !== requestedFilter) return;
    if (!res || !res.ok) { toast((res && res.error) || "Could not load more invoices.", "error"); return; }
    var seen = {};
    (current.invoices || []).forEach(function(x){ seen[x.id] = true; });
    var next = (res.invoices || []).filter(function(x){ if (seen[x.id]) return false; seen[x.id] = true; return true; });
    FEES.invoices = Object.assign({}, res, { invoices:(current.invoices || []).concat(next) });
  }).catch(function(){ toast("Could not load more invoices. Check your connection and try again.", "error"); })
    .finally(function(){ FEES.loading.more = false; feesRefresh(); });
}
function feesReload(keys){ keys.forEach(function(k){ FEES[k] = null; FEES.loading[k] = false; }); }
function feesErrorBox(res){
  if (res && res.code === "NOT_MIGRATED") return '<div class="empty-state"><h3>Fees are not switched on for this school yet</h3><p>The database update (migration 0003) has not been applied. Ask the person who manages your deployment to apply it.</p></div>';
  return '<div class="empty-state"><h3>Could not load</h3><p>'+escapeHtml(res.error)+'</p><button class="btn btn-secondary" onclick="feesRetry()">Try again</button></div>';
}
function feesRetry(){ FEES.summary = FEES.debtors = FEES.pending = FEES.cats = FEES.structs = FEES.invoices = null; FEES.loading = {}; renderApp(); }

/* ---------- small html helpers ---------- */
function feesStatusBadge(status){
  var map = { PAID:["status-active","Paid"], PART_PAID:["status-repeated","Part paid"], UNPAID:["status-pending","Unpaid"], VOID:["status-inactive","Void"] };
  var m = map[status] || ["status-pending", status];
  return '<span class="status-badge '+m[0]+'">'+m[1]+'</span>';
}
function feesTable(headers, rows, opts){
  opts = opts || {};
  var num = opts.num || [];
  var head = headers.map(function(h,i){ return '<th'+(num.indexOf(i)>-1?' class="num"':'')+'>'+h+'</th>'; }).join("");
  var body = rows.map(function(r){
    return '<tr>'+r.map(function(c,i){ return '<td data-label="'+escapeHtml(headers[i].replace(/<[^>]*>/g,""))+'"'+(num.indexOf(i)>-1?' class="num"':'')+'>'+c+'</td>'; }).join("")+'</tr>';
  }).join("");
  return '<div class="table-wrap"><table class="data-table stack-mobile"><thead><tr>'+head+'</tr></thead><tbody>'+body+'</tbody></table></div>';
}
function feesOptions(list, selected, blankLabel){
  return (blankLabel!==undefined ? '<option value="">'+escapeHtml(blankLabel)+'</option>' : '') +
    list.map(function(x){ return '<option value="'+escapeHtml(x[0])+'"'+(String(x[0])===String(selected)?' selected':'')+'>'+escapeHtml(x[1])+'</option>'; }).join("");
}
function feesClassOptions(selected, blank){ return feesOptions(state.classArms.filter(function(c){return c.active!==false;}).map(function(c){ return [c.id, c.name]; }), selected, blank); }
function feesContextLine(){ return escapeHtml(sessionName(state.currentSessionId)) + " &middot; " + escapeHtml(termName(state.currentTermId)); }
function feesToday(){ var d = new Date(); return d.getFullYear()+"-"+("0"+(d.getMonth()+1)).slice(-2)+"-"+("0"+d.getDate()).slice(-2); }
function feesDateNice(iso){ if (!iso) return ""; var p = String(iso).slice(0,10).split("-"); var m = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"]; return p.length===3 ? (parseInt(p[2],10)+" "+m[parseInt(p[1],10)-1]+" "+p[0]) : iso; }
function feesUserName(id){ return userName(id) || id || ""; }
function feesMethodLabel(m){ return { CASH:"Cash", TRANSFER:"Bank transfer", POS:"POS" }[m] || m; }

/* ==========================================================================
   MAIN VIEW
   ========================================================================== */
function renderFeesView(){
  var user = state.currentUser;
  assertPermission(FEES_ROLES.report.indexOf(user.role) > -1, "You do not have access to school fees.");
  feesSyncCtx();
  var tabs = user.role === "PROPRIETOR" ? [["overview","Overview"],["reports","Reports"]] : [["overview","Overview"],["invoices","Invoices"],["setup","Fee Setup"],["reports","Reports"]];
  if (!tabs.some(function(t){ return t[0] === FEES.tab; })) FEES.tab = "overview";
  var tabHtml = tabs.map(function(t){ return '<button class="tab-btn'+(FEES.tab===t[0]?' active':'')+'" onclick="feesSwitchTab(\''+t[0]+'\')">'+t[1]+'</button>'; }).join("");
  var body = FEES.tab === "invoices" ? renderFeesInvoices() : FEES.tab === "setup" ? renderFeesSetup() : FEES.tab === "reports" ? renderFeesReports() : renderFeesOverview();
  return '<div class="page-header"><h2>School Fees</h2><p>'+feesContextLine()+' &middot; amounts in Naira (&#8358;)</p></div><div class="tab-bar tab-bar-wrap">'+tabHtml+'</div>'+body;
}
function feesSwitchTab(tab){ FEES.tab = tab; renderApp(); }

/* ---------------- overview ---------------- */
function renderFeesOverview(){
  feesLoadSummary(); feesLoadDebtors(); feesLoadPending();
  var s = FEES.summary, html = "";
  if (!s) return '<div class="card fees-loading-card" role="status" aria-busy="true"><div class="card-header"><h3>Loading fees overview</h3></div><div class="lb-skeleton-list"><span class="lb-skeleton lb-skeleton-line"></span><span class="lb-skeleton lb-skeleton-line"></span><span class="lb-skeleton lb-skeleton-line"></span></div><span class="sr-only">Loading fees overview</span></div>';
  if (s.error) return feesErrorBox(s);
  html += '<div class="stat-grid">'+
    statCard("Total billed", feesFmt(s.billedKobo), "info") +
    statCard("Collected", feesFmt(s.collectedKobo), "good") +
    statCard("Outstanding", feesFmt(s.outstandingKobo), s.outstandingKobo>0?"warn":"good") +
    statCard("Students owing", s.studentsOwing) + '</div>';
  var pend = FEES.pending;
  if (pend && !pend.error && pend.adjustments && pend.adjustments.length){
    html += '<div class="card" style="margin-top:18px"><h3>Waiting for approval ('+pend.adjustments.length+')</h3>'+
      feesTable(["Student","Invoice","Type","Amount","Reason", feesCan("approve")?"Decision":""], pend.adjustments.map(function(a){
        return [escapeHtml(a.studentName)+'<div class="muted">'+escapeHtml(a.classLabel)+'</div>', escapeHtml(a.invoiceNo), escapeHtml(a.kind.toLowerCase()), feesFmt(a.amountKobo), escapeHtml(a.reason),
          feesCan("approve") ? '<button class="btn btn-sm btn-primary" onclick="feesDecide(\''+escapeHtml(a.id)+'\',true)">Approve</button> <button class="btn btn-sm btn-ghost" onclick="feesDecide(\''+escapeHtml(a.id)+'\',false)">Reject</button>' : '<span class="muted">Pending</span>'];
      }), { num:[3] }) + '</div>';
  }
  var d = FEES.debtors;
  html += '<div class="card" style="margin-top:18px"><div class="page-header-row"><h3>Biggest outstanding balances</h3>'+(feesCan("read")?'<button class="btn btn-sm btn-secondary" onclick="feesSwitchTab(\'invoices\')">Open invoices</button>':'')+'</div>';
  if (!d) html += '<p class="muted">Loading&hellip;</p>';
  else if (d.error) html += '<p class="muted">'+escapeHtml(d.error)+'</p>';
  else if (!d.rows.length) html += '<div class="empty-state"><p>'+(s.invoices ? 'Nobody owes anything for this term.' : 'No invoices yet for this term. Set up the fees, then generate invoices.')+'</p></div>';
  else html += feesTable(["Student","Class","Billed","Paid","Balance"], d.rows.slice(0,10).map(function(r){ return [escapeHtml(r.studentName)+'<div class="muted">'+escapeHtml(r.admissionNo)+'</div>', escapeHtml(r.classLabel), feesFmt(r.billedKobo), feesFmt(r.paidKobo), '<strong>'+feesFmt(r.balanceKobo)+'</strong>']; }), { num:[2,3,4] });
  return html + '</div>';
}

/* ---------------- invoices ---------------- */
function renderFeesInvoices(){
  assertPermission(feesCan("read"), "You do not have access to invoices.");
  feesLoadInvoices(); feesLoadPending();
  var f = FEES.filter, inv = FEES.invoices;
  var bar = '<div class="card fees-toolbar">'+
    '<div><label class="field-label">Class</label><select class="field-input field-input-sm" onchange="feesSetFilter(\'classArmId\',this.value)">'+feesClassOptions(f.classArmId,"All classes")+'</select></div>'+
    '<div><label class="field-label">Status</label><select class="field-input field-input-sm" onchange="feesSetFilter(\'status\',this.value)">'+feesOptions([["UNPAID","Unpaid"],["PART_PAID","Part paid"],["PAID","Paid"],["VOID","Void"]], f.status, "All statuses")+'</select></div>'+
    '<div class="grow"><label class="field-label">Search</label><input class="field-input field-input-sm" type="search" id="fees-search" placeholder="Name, admission no. or invoice no." value="'+escapeHtml(f.search)+'" onkeydown="if(event.key===\'Enter\')feesSetFilter(\'search\',this.value)" onchange="feesSetFilter(\'search\',this.value)"/></div>'+
    (feesCan("invoice") ? '<div><button class="btn btn-primary" onclick="feesOpenGenerate()">'+ICONS("plus")+' Generate invoices</button></div>' : '')+
    (feesCan("bulkVoid") ? '<div><button class="btn btn-ghost" style="color:#8E2A3B" onclick="feesOpenBulkVoid()">Delete invoices</button></div>' : '')+'</div>';
  if (!inv) return bar + '<div class="empty-state"><p>Loading&hellip;</p></div>';
  if (inv.error) return bar + feesErrorBox(inv);
  if (!inv.invoices.length) return bar + '<div class="empty-state"><h3>No invoices to show</h3><p>'+(f.classArmId||f.status||f.search ? 'Nothing matches these filters.' : 'Set up the fees in the <b>Fee Setup</b> tab, then press <b>Generate invoices</b>.')+'</p></div>';
  var rows = inv.invoices.map(function(i){
    return [ '<strong>'+escapeHtml(i.studentName)+'</strong><div class="muted">'+escapeHtml(i.admissionNo)+' &middot; '+escapeHtml(i.invoiceNo)+'</div>', escapeHtml(i.classLabel), feesFmt(i.totalKobo), feesFmt(i.paidKobo),
      '<strong>'+feesFmt(i.balanceKobo)+'</strong>', feesStatusBadge(i.status), '<button class="btn btn-sm btn-secondary" onclick="feesOpenInvoice(\''+escapeHtml(i.id)+'\')">Open</button>' ];
  });
  return bar + '<p class="muted" style="margin:6px 2px 10px">Showing '+inv.invoices.length+' of '+inv.total+' invoice'+(inv.total===1?'':'s')+'.</p>' +
    feesTable(["Student","Class","Billed","Paid","Balance","Status",""], rows, { num:[2,3,4] }) +
    (inv.hasMore ? '<div class="card-actions" style="display:flex;justify-content:center;padding:14px"><button class="btn btn-secondary" '+(FEES.loading.more?'disabled':'')+' onclick="feesLoadMoreInvoices()">'+(FEES.loading.more?'Loading…':'Load more invoices')+'</button></div>' : '');
}
function feesSetFilter(key, value){ FEES.filter[key] = value; feesReload(["invoices"]); renderApp(); }

/* Bulk invoice deletion is an audited void, never a physical delete. The
   selected class filter scopes the operation; an empty class means all
   invoices in the currently selected session and term. */
function feesOpenBulkVoid(){
  assertPermission(feesCan("bulkVoid"),"Only Admin, Accountant or Super Admin can bulk-delete invoices.");
  var classId=FEES.filter.classArmId||"";
  var className=classId?(state.classArms.filter(function(c){return c.id===classId;})[0]||{}).name:"All classes";
  openModal('<div class="modal-header"><h3>Bulk delete invoices</h3><button class="icon-btn" onclick="closeModal()">'+ICONS("x")+'</button></div>'+
    '<div class="modal-body"><p>This will void eligible invoices for <b>'+escapeHtml(className)+'</b> in <b>'+feesContextLine()+'</b>. Paid or part-paid invoices will be skipped. Original invoice and audit records will be retained.</p>'+
    '<label class="field-label">Reason for this bulk action *</label><textarea class="field-input" id="fbv-reason" rows="3" placeholder="Explain why these invoices are being voided"></textarea><p class="muted" id="fbv-msg" style="color:#8E2A3B"></p></div>'+
    '<div class="modal-footer"><button class="btn btn-ghost" onclick="closeModal()">Cancel</button><button class="btn btn-primary" id="fbv-go" style="background:#8E2A3B" onclick="feesDoBulkVoid()">Void eligible invoices</button></div>');
}
function feesDoBulkVoid(){
  assertPermission(feesCan("bulkVoid"),"You cannot bulk-delete invoices.");
  var reason=el("fbv-reason").value.trim();
  if(reason.length<5){el("fbv-msg").textContent="Please give a reason (at least 5 characters).";return;}
  var go=el("fbv-go");go.disabled=true;
  feesPost({action:"invoices-bulk-void",sessionId:state.currentSessionId,termId:state.currentTermId,classArmId:FEES.filter.classArmId||"",reason:reason}).then(function(res){
    if(!res.ok){go.disabled=false;el("fbv-msg").textContent=res.error||"Could not complete the bulk action.";return;}
    closeModal();feesReload(["invoices","summary","debtors","pending"]);renderApp();
    toast(res.voided+" invoice(s) voided; "+res.skippedPaid+" paid/part-paid and "+res.skippedVoid+" already void were skipped.","success");
  }).catch(function(){go.disabled=false;el("fbv-msg").textContent="Connection problem. Please try again.";});
}

/* generate invoices */
function feesOpenGenerate(){
  assertPermission(feesCan("invoice"), "You cannot generate invoices.");
  openModal('<div class="modal-header"><h3>Generate invoices</h3><button class="icon-btn" onclick="closeModal()">'+ICONS("x")+'</button></div>'+
    '<div class="modal-body"><p>Creates an invoice for every active student who has fees for <b>'+feesContextLine()+'</b>, and adds any fee that is missing from an existing invoice. It is safe to run again: nothing is ever duplicated, and invoices already issued keep their prices.</p>'+
    '<label class="field-label">Class (optional)</label><select class="field-input" id="fg-class">'+feesClassOptions("","All classes")+'</select>'+
    '<p id="fg-progress" class="muted" style="margin-top:14px"></p></div>'+
    '<div class="modal-footer"><button class="btn btn-ghost" onclick="closeModal()">Cancel</button><button class="btn btn-primary" id="fg-go" onclick="feesRunGenerate()">Generate</button></div>');
}
function feesRunGenerate(){
  var go = el("fg-go"); go.disabled = true;
  var classArmId = el("fg-class").value, totals = { invoicesCreated:0, itemsAdded:0, studentsWithoutFees:0 }, rounds = 0;
  function step(){
    rounds++;
    feesPost({ action:"invoices-generate", sessionId: state.currentSessionId, termId: state.currentTermId, classArmId: classArmId || undefined }).then(function(res){
      if (!res.ok){ feesFail(res); go.disabled = false; return; }
      totals.invoicesCreated += res.invoicesCreated; totals.itemsAdded += res.itemsAdded; totals.studentsWithoutFees = res.studentsWithoutFees;
      var pr = el("fg-progress"); if (pr) pr.textContent = totals.invoicesCreated + " invoice(s) created so far" + (res.done ? "" : " - " + res.remaining + " to go...");
      if (!res.done && (res.invoicesCreated + res.itemsAdded) > 0 && rounds < 200) step();
      else {
        closeModal(); feesReload(["invoices","summary","debtors"]); renderApp();
        toast(totals.invoicesCreated || totals.itemsAdded ? (totals.invoicesCreated + " invoice(s) created, " + totals.itemsAdded + " fee line(s) added." + (totals.studentsWithoutFees ? " " + totals.studentsWithoutFees + " student(s) have no fees assigned." : "")) : "Everything was already up to date." + (totals.studentsWithoutFees ? " " + totals.studentsWithoutFees + " student(s) have no fees assigned." : ""), "success");
      }
    });
  }
  step();
}

/* ---------------- invoice detail ---------------- */
function feesOpenInvoice(id){
  feesGet("invoice", { id: id }).then(function(res){
    if (!res.ok){ feesFail(res); return; }
    FEES.detail = res; feesShowInvoice();
  });
}
function feesShowInvoice(){
  var d = FEES.detail, i = d.invoice, canMoney = feesCan("money");
  var items = feesTable(["Fee","Amount"], d.items.map(function(x){ return [escapeHtml(x.description)+(x.category?'<div class="muted">'+escapeHtml(x.category)+'</div>':''), feesFmt(x.amountKobo)]; }), { num:[1] });
  var adj = d.adjustments.length ? feesTable(["Adjustment","Amount","Status",""], d.adjustments.map(function(a){
    var act = (a.status==="PENDING" && feesCan("approve")) ? '<button class="btn btn-sm btn-primary" onclick="feesDecide(\''+escapeHtml(a.id)+'\',true,true)">Approve</button> <button class="btn btn-sm btn-ghost" onclick="feesDecide(\''+escapeHtml(a.id)+'\',false,true)">Reject</button>' : "";
    return [escapeHtml(a.kind.toLowerCase())+'<div class="muted">'+escapeHtml(a.reason)+'</div>', "-"+feesFmt(a.amountKobo), '<span class="status-badge '+(a.status==="APPROVED"?"status-active":a.status==="REJECTED"?"status-inactive":"status-pending")+'">'+a.status.toLowerCase()+'</span>', act];
  }), { num:[1] }) : '<p class="muted">No discounts or waivers.</p>';
  var pays = d.payments.length ? feesTable(["Receipt","Date","Method","Amount",""], d.payments.map(function(p){
    var acts = '<button class="btn btn-sm btn-secondary" onclick="feesShowReceipt(\''+escapeHtml(p.id)+'\')">Receipt</button>' +
      ((canMoney && !p.reversal) ? ' <button class="btn btn-sm btn-ghost" style="color:#8E2A3B" onclick="feesOpenReverse(\''+escapeHtml(p.id)+'\')">Reverse</button>' : '');
    return [escapeHtml(p.receiptNo)+(p.reversal?'<div><span class="status-badge status-inactive">Reversed</span></div><div class="muted">'+escapeHtml(p.reversal.reason)+'</div>':''), feesDateNice(p.paidOn), escapeHtml(feesMethodLabel(p.method))+(p.reference?'<div class="muted">'+escapeHtml(p.reference)+'</div>':''), (p.reversal?'<s>':'')+feesFmt(p.amountKobo)+(p.reversal?'</s>':''), acts];
  }), { num:[3] }) : '<p class="muted">No payments yet.</p>';
  var actions = "";
  if (i.status !== "VOID"){
    if (feesCan("editInv") && i.paidKobo === 0) actions += '<button class="btn btn-secondary" onclick="feesOpenEditInvoice()">Edit due date</button> ';
    if (canMoney && i.balanceKobo > 0) actions += '<button class="btn btn-primary" onclick="feesOpenPayment()">Record payment</button> ';
    if (canMoney && i.balanceKobo > 0) actions += '<button class="btn btn-secondary" onclick="feesOpenAdjust()">Discount / waiver</button> ';
    if (feesCan("voidInv")) actions += '<button class="btn btn-ghost" style="color:#8E2A3B" onclick="feesOpenVoid()">Delete invoice</button>';
  } else actions = '<span class="muted">Voided: '+escapeHtml(i.voidReason||"")+'</span>';
  openModal('<div class="modal-header"><h3>'+escapeHtml(i.studentName)+' &middot; '+escapeHtml(i.invoiceNo)+'</h3><button class="icon-btn" onclick="closeModal()">'+ICONS("x")+'</button></div>'+
    '<div class="modal-body"><p class="muted">'+escapeHtml(i.admissionNo)+' &middot; '+escapeHtml(i.classLabel)+' &middot; '+escapeHtml(i.sessionName)+' &middot; '+escapeHtml(i.termName)+(i.dueDate?' &middot; due '+feesDateNice(i.dueDate):'')+'</p>'+
    '<div class="stat-grid stat-grid-compact">'+statCard("Billed",feesFmt(i.totalKobo),"info")+statCard("Paid",feesFmt(i.paidKobo),"good")+statCard("Balance",feesFmt(i.balanceKobo),i.balanceKobo>0?"warn":"good")+'</div>'+
    '<h4 class="fees-h">Fees</h4>'+items+'<h4 class="fees-h">Discounts &amp; waivers</h4>'+adj+'<h4 class="fees-h">Payments</h4>'+pays+'</div>'+
    '<div class="modal-footer fees-actions">'+actions+'<button class="btn btn-secondary" onclick="feesPrintInvoice()">Print invoice</button><button class="btn btn-ghost" onclick="closeModal()">Close</button></div>', { wide:true });
}
function feesReopen(){ var id = FEES.detail && FEES.detail.invoice.id; feesReload(["invoices","summary","debtors","pending"]); if (id) feesOpenInvoice(id); else { closeModal(); renderApp(); } }

/* ---------------- record payment ---------------- */
function feesOpenPayment(){
  assertPermission(feesCan("money"), "You cannot record payments.");
  var i = FEES.detail.invoice;
  FEES.opId = uid("op");          // one id per form: pressing Save twice, or retrying after a bad network, can never record twice
  openModal('<div class="modal-header"><h3>Record payment</h3><button class="icon-btn" onclick="feesShowInvoice()">'+ICONS("x")+'</button></div>'+
    '<div class="modal-body"><p class="muted">'+escapeHtml(i.studentName)+' &middot; '+escapeHtml(i.invoiceNo)+' &middot; balance <b>'+feesFmt(i.balanceKobo)+'</b></p>'+
    '<div class="form-grid"><div><label class="field-label">Amount received (&#8358;) *</label><input class="field-input" id="fp-amount" inputmode="decimal" placeholder="e.g. 25000" />'+
    '<button type="button" class="btn btn-sm btn-ghost" onclick="el(\'fp-amount\').value=\''+feesNairaInput(i.balanceKobo)+'\'">Pay full balance</button></div>'+
    '<div><label class="field-label">Payment method *</label><select class="field-input" id="fp-method" onchange="feesPayMethodChanged()">'+feesOptions([["CASH","Cash"],["TRANSFER","Bank transfer"],["POS","POS"]],"CASH")+'</select></div>'+
    '<div><label class="field-label" id="fp-ref-label">Reference (optional for cash)</label><input class="field-input" id="fp-ref" placeholder="Bank / POS reference" autocomplete="off"/></div>'+
    '<div><label class="field-label">Date received *</label><input type="date" class="field-input" id="fp-date" max="'+feesToday()+'" value="'+feesToday()+'"/></div></div>'+
    '<label class="field-label">Note (optional)</label><input class="field-input" id="fp-note" maxlength="200"/>'+
    '<p class="muted" id="fp-msg" style="margin-top:10px"></p></div>'+
    '<div class="modal-footer"><button class="btn btn-ghost" onclick="feesShowInvoice()">Back</button><button class="btn btn-primary" id="fp-save" onclick="feesSavePayment()">Save payment</button></div>');
}
function feesPayMethodChanged(){ var m = el("fp-method").value; el("fp-ref-label").textContent = m === "CASH" ? "Reference (optional for cash)" : "Transaction reference *"; }
function feesSavePayment(){
  var i = FEES.detail.invoice, msg = el("fp-msg");
  var kobo = feesParseNaira(el("fp-amount").value), method = el("fp-method").value, ref = el("fp-ref").value.trim(), date = el("fp-date").value;
  msg.style.color = "#8E2A3B";
  if (!kobo || kobo <= 0){ msg.textContent = "Enter the amount received, for example 25000 or 25000.50."; return; }
  if (kobo > i.balanceKobo){ msg.textContent = "That is more than the outstanding balance of " + feesFmt(i.balanceKobo) + "."; return; }
  if (method !== "CASH" && !ref){ msg.textContent = "Enter the bank / POS transaction reference."; return; }
  if (!date){ msg.textContent = "Choose the date the money was received."; return; }
  var btn = el("fp-save"); btn.disabled = true; msg.style.color = ""; msg.textContent = "Saving...";
  feesPost({ action:"payment-record", invoiceId: i.id, amountKobo: kobo, method: method, reference: ref, paidOn: date, note: el("fp-note").value.trim(), opId: FEES.opId }).then(function(res){
    if (res.ok){
      toast("Payment recorded - receipt " + res.payment.receiptNo + (res.duplicate ? " (it had already been saved)" : "") + ".", "success");
      feesReload(["invoices","summary","debtors"]);
      feesShowReceipt(res.payment.id, true);
      return;
    }
    btn.disabled = false; msg.style.color = "#8E2A3B";
    msg.textContent = res._networkError ? "No connection. If you are not sure it saved, press Save again - it will never be recorded twice." : (res.error || "Could not save the payment.");
  });
}

/* ---------------- reverse / adjust / void ---------------- */
function feesOpenReverse(paymentId){
  var p = FEES.detail.payments.filter(function(x){ return x.id === paymentId; })[0]; if (!p) return;
  openModal('<div class="modal-header"><h3>Reverse payment</h3><button class="icon-btn" onclick="feesShowInvoice()">'+ICONS("x")+'</button></div>'+
    '<div class="modal-body"><p>Reverse receipt <b>'+escapeHtml(p.receiptNo)+'</b> ('+feesFmt(p.amountKobo)+')? The payment stays on record, marked reversed, and the balance goes back up. This cannot be undone; if it was a mistake, record the payment again.</p>'+
    '<label class="field-label">Reason *</label><textarea class="field-input" id="fr-reason" placeholder="e.g. Entered against the wrong student"></textarea><p class="muted" id="fr-msg" style="color:#8E2A3B"></p></div>'+
    '<div class="modal-footer"><button class="btn btn-ghost" onclick="feesShowInvoice()">Back</button><button class="btn btn-primary" id="fr-go" onclick="feesDoReverse(\''+escapeHtml(paymentId)+'\')">Reverse payment</button></div>');
}
function feesDoReverse(paymentId){
  var reason = el("fr-reason").value.trim();
  if (reason.length < 5){ el("fr-msg").textContent = "Please give a reason (at least 5 characters)."; return; }
  el("fr-go").disabled = true;
  feesPost({ action:"payment-reverse", paymentId: paymentId, reason: reason }).then(function(res){
    if (res.ok){ toast("Payment reversed.", "success"); feesReopen(); } else { el("fr-go").disabled = false; el("fr-msg").textContent = res.error || "Could not reverse."; }
  });
}
function feesOpenAdjust(){
  var i = FEES.detail.invoice;
  openModal('<div class="modal-header"><h3>Discount, scholarship or waiver</h3><button class="icon-btn" onclick="feesShowInvoice()">'+ICONS("x")+'</button></div>'+
    '<div class="modal-body"><p class="muted">'+escapeHtml(i.studentName)+' &middot; balance '+feesFmt(i.balanceKobo)+'. '+(state.currentUser.role==="SUPER_ADMIN"?'As Super Admin your request is applied immediately.':'An Administrator must approve it before the balance changes.')+'</p>'+
    '<div class="form-grid"><div><label class="field-label">Type *</label><select class="field-input" id="fa-kind">'+feesOptions([["DISCOUNT","Discount"],["SCHOLARSHIP","Scholarship"],["WAIVER","Waiver"],["REDUCTION","Special reduction"]],"DISCOUNT")+'</select></div>'+
    '<div><label class="field-label">Amount to reduce (&#8358;) *</label><input class="field-input" id="fa-amount" inputmode="decimal"/></div></div>'+
    '<label class="field-label">Reason *</label><textarea class="field-input" id="fa-reason"></textarea><p class="muted" id="fa-msg" style="color:#8E2A3B"></p></div>'+
    '<div class="modal-footer"><button class="btn btn-ghost" onclick="feesShowInvoice()">Back</button><button class="btn btn-primary" id="fa-go" onclick="feesDoAdjust()">Submit</button></div>');
}
function feesDoAdjust(){
  var i = FEES.detail.invoice, kobo = feesParseNaira(el("fa-amount").value), reason = el("fa-reason").value.trim();
  if (!kobo || kobo <= 0){ el("fa-msg").textContent = "Enter the amount."; return; }
  if (kobo > i.balanceKobo){ el("fa-msg").textContent = "That is more than the outstanding balance."; return; }
  if (reason.length < 5){ el("fa-msg").textContent = "Please give a reason (at least 5 characters)."; return; }
  el("fa-go").disabled = true;
  feesPost({ action:"adjustment-request", invoiceId: i.id, kind: el("fa-kind").value, amountKobo: kobo, reason: reason }).then(function(res){
    if (res.ok){ toast(res.adjustment.status === "APPROVED" ? "Applied." : "Sent for approval.", "success"); feesReopen(); } else { el("fa-go").disabled = false; el("fa-msg").textContent = res.error || "Could not submit."; }
  });
}
function feesDecide(adjustmentId, approve, fromInvoice){
  feesPost({ action:"adjustment-decide", adjustmentId: adjustmentId, approve: !!approve }).then(function(res){
    if (!res.ok){ feesFail(res); return; }
    toast(approve ? "Approved." : "Rejected.", "success");
    feesReload(["pending","summary","debtors","invoices"]);
    if (fromInvoice) feesReopen(); else renderApp();
  });
}
function feesOpenEditInvoice(){
  assertPermission(feesCan("editInv"),"Only an Administrator can edit an invoice.");
  var i=FEES.detail.invoice;
  if(i.paidKobo>0){toast("Invoices with payments cannot be edited.","warn");return;}
  openModal('<div class="modal-header"><h3>Edit invoice</h3><button class="icon-btn" onclick="feesShowInvoice()">'+ICONS("x")+'</button></div>'+
    '<div class="modal-body"><p class="muted">You can update the due date. Issued fee lines and amounts are immutable for financial audit. To correct amounts, update Fee Setup, then delete/void and regenerate the invoice.</p>'+
    '<label class="field-label">Due date</label><input class="field-input" type="date" id="fe-due" value="'+escapeHtml(i.dueDate||"")+'"/><p class="muted" id="fe-msg"></p></div>'+
    '<div class="modal-footer"><button class="btn btn-ghost" onclick="feesShowInvoice()">Cancel</button><button class="btn btn-primary" id="fe-save" onclick="feesSaveInvoiceEdit()">Save changes</button></div>');
}
function feesSaveInvoiceEdit(){
  var dueDate=el("fe-due").value||null,button=el("fe-save");button.disabled=true;
  feesPost({action:"invoice-edit",invoiceId:FEES.detail.invoice.id,dueDate:dueDate}).then(function(res){
    if(res.ok){toast("Invoice updated.","success");feesReopen();}
    else{button.disabled=false;el("fe-msg").textContent=res.error||"Could not update invoice.";}
  });
}
function feesOpenVoid(){
  var i = FEES.detail.invoice;
  openModal('<div class="modal-header"><h3>Delete invoice</h3><button class="icon-btn" onclick="feesShowInvoice()">'+ICONS("x")+'</button></div>'+
    '<div class="modal-body"><p>Delete <b>'+escapeHtml(i.invoiceNo)+'</b> for '+escapeHtml(i.studentName)+' from active use? The system will void it and preserve the original financial record for audit. Only possible when it has no live payments. To correct amounts, update Fee Setup and generate a replacement invoice.</p>'+
    '<label class="field-label">Reason *</label><textarea class="field-input" id="fv-reason"></textarea><p class="muted" id="fv-msg" style="color:#8E2A3B"></p></div>'+
    '<div class="modal-footer"><button class="btn btn-ghost" onclick="feesShowInvoice()">Back</button><button class="btn btn-primary" id="fv-go" onclick="feesDoVoid()">Delete invoice</button></div>');
}
function feesDoVoid(){
  var reason = el("fv-reason").value.trim();
  if (reason.length < 5){ el("fv-msg").textContent = "Please give a reason (at least 5 characters)."; return; }
  el("fv-go").disabled = true;
  feesPost({ action:"invoice-void", invoiceId: FEES.detail.invoice.id, reason: reason }).then(function(res){
    if (res.ok){ toast("Invoice deleted from active use. Audit history retained.", "success"); closeModal(); feesReload(["invoices","summary","debtors"]); renderApp(); } else { el("fv-go").disabled = false; el("fv-msg").textContent = res.error || "Could not void."; }
  });
}

/* ---------------- receipts ---------------- */
function feesShowReceipt(paymentId, justRecorded){
  feesGet("receipt", { id: paymentId }).then(function(res){
    if (!res.ok){ feesFail(res); return; }
    FEES.receipt = res;
    openModal('<div class="modal-header"><h3>'+(justRecorded?'Payment recorded':'Receipt')+'</h3><button class="icon-btn" onclick="closeModal()">'+ICONS("x")+'</button></div>'+
      '<div class="modal-body receipt-preview">'+feesReceiptHtml(res)+'</div>'+
      '<div class="modal-footer"><button class="btn btn-ghost" onclick="closeModal()">Close</button>'+(FEES.detail?'<button class="btn btn-ghost" onclick="feesReopen()">Back to invoice</button>':'')+'<button class="btn btn-primary" onclick="feesPrintReceipt()">Print / Save as PDF</button></div>', { wide:true });
  });
}
function feesReceiptHtml(r){
  var p = r.payment, i = r.invoice, sc = state.school || {};
  var logo = (typeof rcImgSrc === "function") ? rcImgSrc(sc.logo) : "";
  var contact = [sc.address, sc.phone, sc.email].filter(Boolean).map(escapeHtml).join(" &middot; ");
  var rd = (typeof normalizeLadybirdReceiptDesign==="function") ? normalizeLadybirdReceiptDesign(sc.receiptDesign) : {accent:"#14213d",density:"standard",showMotto:true,showContact:true};
  var receiptStyle = " style=\"--receipt-accent:"+rd.accent+"\"";
  var rows = r.items.map(function(x){ return '<tr><td>'+escapeHtml(x.description)+'</td><td class="num">'+feesFmt(x.amountKobo)+'</td></tr>'; }).join("");
  return '<div class="receipt-sheet'+(p.reversal?' is-reversed':'')+(rd.density==='compact'?' rcpt-compact':'')+'"'+receiptStyle+'>' +
    '<div class="rcpt-head">'+(logo?'<img class="rcpt-logo" src="'+escapeHtml(logo)+'" alt=""/>':'')+'<div><div class="rcpt-school">'+escapeHtml(sc.name||"")+'</div>'+(rd.showMotto&&sc.motto?'<div class="rcpt-motto">'+escapeHtml(sc.motto)+'</div>':'')+(rd.showContact&&contact?'<div class="rcpt-contact">'+contact+'</div>':'')+'</div></div>'+
    '<div class="rcpt-title"><span>OFFICIAL RECEIPT</span><span>'+escapeHtml(p.receiptNo)+'</span></div>'+
    (p.reversal ? '<div class="rcpt-reversed">THIS RECEIPT HAS BEEN REVERSED AND IS NOT VALID<br/><small>'+escapeHtml(p.reversal.reason)+'</small></div>' : '')+
    '<table class="rcpt-info"><tr><td>Received from</td><td><b>'+escapeHtml(i.studentName)+'</b></td><td>Date</td><td>'+feesDateNice(p.paidOn)+'</td></tr>'+
    '<tr><td>Admission no.</td><td>'+escapeHtml(i.admissionNo)+'</td><td>Class</td><td>'+escapeHtml(i.classLabel)+'</td></tr>'+
    '<tr><td>Session / Term</td><td>'+escapeHtml(i.sessionName)+' &middot; '+escapeHtml(i.termName)+'</td><td>Invoice no.</td><td>'+escapeHtml(i.invoiceNo)+'</td></tr>'+
    '<tr><td>Payment method</td><td>'+escapeHtml(feesMethodLabel(p.method))+'</td><td>Reference</td><td>'+escapeHtml(p.reference||"-")+'</td></tr></table>'+
    '<div class="rcpt-amount"><span>Amount received</span><strong>'+feesFmt(p.amountKobo)+'</strong></div>'+
    '<div class="rcpt-words">'+escapeHtml(feesAmountInWords(p.amountKobo))+'</div>'+
    '<table class="rcpt-items"><thead><tr><th>Fee breakdown</th><th class="num">Amount</th></tr></thead><tbody>'+rows+
    '<tr class="rcpt-sum"><td>Total billed</td><td class="num">'+feesFmt(i.itemsKobo)+'</td></tr>'+
    (i.adjustmentsKobo?'<tr class="rcpt-sum"><td>Discounts / waivers</td><td class="num">-'+feesFmt(i.adjustmentsKobo)+'</td></tr>':'')+
    '<tr class="rcpt-sum"><td><b>Outstanding balance after this payment</b></td><td class="num"><b>'+feesFmt(r.balanceAfterKobo)+'</b></td></tr></tbody></table>'+
    (p.note?'<div class="rcpt-note">Note: '+escapeHtml(p.note)+'</div>':'')+
    '<div class="rcpt-sign"><div><div class="rcpt-line"></div>Authorised signature<br/><small>Received by: '+escapeHtml(p.recordedByName||feesUserName(p.recordedBy))+'</small></div><div class="rcpt-thanks">Thank you.<br/><small>Keep this receipt as proof of payment.</small></div></div>'+
    '</div>';
}
function feesPrint(html){
  var area = el("print-area"); area.innerHTML = html;
  var imgs = Array.prototype.slice.call(area.querySelectorAll("img"));
  var waits = imgs.map(function(im){ return im.decode ? im.decode().catch(function(){}) : Promise.resolve(); });
  var done = false, once = function(){ if (done) return; done = true; window.print(); };
  Promise.all(waits).then(once, once); setTimeout(once, 1500);
}
/* Printable INVOICE. Uses the same school branding and the same fee-document design settings as receipts
   (accent colour, density, motto, contact line), so one Design Studio setting styles both. Only APPROVED discounts and
   NON-reversed payments are shown, so the figures on paper always equal the invoice's server-computed totals. */
function feesInvoiceHtml(d){
  var i = d.invoice, sc = state.school || {};
  var logo = (typeof rcImgSrc === "function") ? rcImgSrc(sc.logo) : "";
  var contact = [sc.address, sc.phone, sc.email].filter(Boolean).map(escapeHtml).join(" &middot; ");
  var rd = (typeof normalizeLadybirdReceiptDesign==="function") ? normalizeLadybirdReceiptDesign(sc.receiptDesign) : {accent:"#14213D",density:"standard",showMotto:true,showContact:true};
  var voided = i.status === "VOID", paid = !voided && i.balanceKobo <= 0;
  var items = (d.items||[]).map(function(x){ return '<tr><td>'+escapeHtml(x.description)+(x.category?'<div class="muted">'+escapeHtml(x.category)+'</div>':'')+'</td><td class="num">'+feesFmt(x.amountKobo)+'</td></tr>'; }).join("");
  var adj = (d.adjustments||[]).filter(function(a){ return a.status === "APPROVED"; }).map(function(a){ return '<tr class="rcpt-sum"><td>'+escapeHtml(String(a.kind||"Adjustment").toLowerCase().replace(/^./,function(c){return c.toUpperCase();}))+(a.reason?': '+escapeHtml(a.reason):'')+'</td><td class="num">-'+feesFmt(a.amountKobo)+'</td></tr>'; }).join("");
  var pays = (d.payments||[]).filter(function(p){ return !p.reversal; }).map(function(p){ return '<tr><td>'+escapeHtml(p.receiptNo)+' &middot; '+feesDateNice(p.paidOn)+' &middot; '+escapeHtml(feesMethodLabel(p.method))+'</td><td class="num">'+feesFmt(p.amountKobo)+'</td></tr>'; }).join("");
  return '<div class="receipt-sheet'+(voided?' is-reversed':'')+(rd.density==='compact'?' rcpt-compact':'')+'" style="--receipt-accent:'+rd.accent+'">' +
    '<div class="rcpt-head">'+(logo?'<img class="rcpt-logo" src="'+escapeHtml(logo)+'" alt=""/>':'')+'<div><div class="rcpt-school">'+escapeHtml(sc.name||"")+'</div>'+(rd.showMotto&&sc.motto?'<div class="rcpt-motto">'+escapeHtml(sc.motto)+'</div>':'')+(rd.showContact&&contact?'<div class="rcpt-contact">'+contact+'</div>':'')+'</div></div>'+
    '<div class="rcpt-title"><span>INVOICE</span><span>'+escapeHtml(i.invoiceNo)+'</span></div>'+
    (voided ? '<div class="rcpt-reversed">THIS INVOICE HAS BEEN VOIDED AND IS NOT PAYABLE<br/><small>'+escapeHtml(i.voidReason||"")+'</small></div>' : '')+
    '<table class="rcpt-info"><tr><td>Billed to</td><td><b>'+escapeHtml(i.studentName)+'</b></td><td>Due date</td><td>'+(i.dueDate?feesDateNice(i.dueDate):'-')+'</td></tr>'+
    '<tr><td>Admission no.</td><td>'+escapeHtml(i.admissionNo)+'</td><td>Class</td><td>'+escapeHtml(i.classLabel)+'</td></tr>'+
    '<tr><td>Session / Term</td><td>'+escapeHtml(i.sessionName)+' &middot; '+escapeHtml(i.termName)+'</td><td>Status</td><td>'+(voided?'Void':paid?'Paid in full':String(i.status||"").replace(/_/g," ").toLowerCase().replace(/^./,function(c){return c.toUpperCase();}))+'</td></tr></table>'+
    '<table class="rcpt-items"><thead><tr><th>Fee description</th><th class="num">Amount</th></tr></thead><tbody>'+items+
    '<tr class="rcpt-sum"><td>Total fees</td><td class="num">'+feesFmt(i.itemsKobo)+'</td></tr>'+adj+
    (i.adjustmentsKobo?'<tr class="rcpt-sum"><td>Total after discounts / waivers</td><td class="num">'+feesFmt(i.totalKobo)+'</td></tr>':'')+
    pays+(pays?'<tr class="rcpt-sum"><td>Total paid</td><td class="num">'+feesFmt(i.paidKobo)+'</td></tr>':'')+
    '<tr class="rcpt-sum"><td><b>Balance due</b></td><td class="num"><b>'+feesFmt(voided?0:i.balanceKobo)+'</b></td></tr></tbody></table>'+
    '<div class="rcpt-sign"><div><div class="rcpt-line"></div>Authorised signature</div><div class="rcpt-thanks">Please quote the invoice number with every payment.<br/><small>Receipts are issued for each payment received.</small></div></div>'+
    '</div>';
}
function feesPrintInvoice(){ if (FEES.detail) feesPrint(feesInvoiceHtml(FEES.detail)); }
function feesPrintReceipt(){ if (FEES.receipt) feesPrint(feesReceiptHtml(FEES.receipt)); }

/* ==========================================================================
   FEE SETUP
   ========================================================================== */
function renderFeesSetup(){
  assertPermission(feesCan("config"), "You do not have access to fee setup.");
  feesLoadCats(); feesLoadStructs();
  var cats = FEES.cats, st = FEES.structs;
  if (!cats || !st) return '<div class="empty-state"><p>Loading&hellip;</p></div>';
  if (cats.error) return feesErrorBox(cats);
  if (st.error) return feesErrorBox(st);
  var catName = {}; cats.categories.forEach(function(c){ catName[c.id] = c.name; });
  var html = '<div class="card"><div class="page-header-row"><h3>Fee categories</h3><button class="btn btn-sm btn-secondary" onclick="feesOpenCategory()">'+ICONS("plus")+' Add category</button></div>'+
    (cats.categories.length ? '<div class="fees-chips">'+cats.categories.map(function(c){ return '<button class="chip'+(c.active?'':' off')+'" onclick="feesOpenCategory(\''+escapeHtml(c.id)+'\')">'+escapeHtml(c.name)+(c.active?'':' (off)')+'</button>'; }).join("")+'</div>' : '<p class="muted">No categories yet. Start with <b>School Fees</b> - then add any others your school charges (registration, uniform, excursion...).</p>')+'</div>';
  html += '<div class="card" style="margin-top:18px"><div class="page-header-row"><h3>Fees for '+escapeHtml(sessionName(state.currentSessionId))+'</h3><button class="btn btn-primary" onclick="feesOpenStructure()" '+(cats.categories.length?'':'disabled title="Add a category first"')+'>'+ICONS("plus")+' Add fee</button></div>';
  if (!st.structures.length) html += '<div class="empty-state"><p>No fees set up for this session yet.</p></div>';
  else html += feesTable(["Fee","Category","Amount","Applies to","Term","Deadline","Status",""], st.structures.map(function(f){
    var who = f.scope === "ALL" ? "All students" : f.scope === "CLASS" ? escapeHtml(classArmName(f.classArmId)) : (f.studentIds||[]).length + " selected student(s)";
    return ['<strong>'+escapeHtml(f.name)+'</strong>'+(f.description?'<div class="muted">'+escapeHtml(f.description)+'</div>':''), escapeHtml(catName[f.categoryId]||""), feesFmt(f.amountKobo), who, f.termId?escapeHtml(termName(f.termId)):"Every term", f.dueDate?feesDateNice(f.dueDate):"-",
      '<span class="status-badge '+(f.active?'status-active':'status-inactive')+'">'+(f.active?'Active':'Off')+'</span>',
      '<button class="btn btn-sm btn-secondary" onclick="feesOpenStructure(\''+escapeHtml(f.id)+'\')">Edit</button> <button class="btn btn-sm btn-ghost" onclick="feesToggleStructure(\''+escapeHtml(f.id)+'\','+(f.active?'false':'true')+')">'+(f.active?'Turn off':'Turn on')+'</button> <button class="btn btn-sm btn-ghost" onclick="feesOpenHistory(\''+escapeHtml(f.id)+'\')">History</button>'];
  }), { num:[2] });
  html += '<p class="muted" style="margin-top:12px">Changing a price affects only invoices generated <b>after</b> the change; invoices already issued keep the price they were issued with.</p></div>';
  return html;
}
function feesOpenCategory(id){
  var c = id ? FEES.cats.categories.filter(function(x){ return x.id === id; })[0] : null;
  openModal('<div class="modal-header"><h3>'+(c?'Edit category':'Add fee category')+'</h3><button class="icon-btn" onclick="closeModal()">'+ICONS("x")+'</button></div>'+
    '<div class="modal-body"><label class="field-label">Name *</label><input class="field-input" id="fc-name" maxlength="80" value="'+escapeHtml(c?c.name:"")+'" placeholder="e.g. School Fees, Uniform, Excursion"/>'+
    '<label class="field-label">Description</label><input class="field-input" id="fc-desc" maxlength="300" value="'+escapeHtml(c?c.description:"")+'"/>'+
    (c?'<label class="field-label"><input type="checkbox" id="fc-active" '+(c.active?'checked':'')+'/> Active</label>':'')+'<p class="muted" id="fc-msg" style="color:#8E2A3B"></p></div>'+
    '<div class="modal-footer"><button class="btn btn-ghost" onclick="closeModal()">Cancel</button><button class="btn btn-primary" id="fc-go" onclick="feesSaveCategory('+(c?"'"+escapeHtml(c.id)+"'":"null")+')">Save</button></div>');
}
function feesSaveCategory(id){
  var name = el("fc-name").value.trim(); if (!name){ el("fc-msg").textContent = "Give the category a name."; return; }
  el("fc-go").disabled = true;
  feesPost({ action:"category-save", id: id || undefined, name: name, description: el("fc-desc").value.trim(), active: id ? el("fc-active").checked : true }).then(function(res){
    if (res.ok){ closeModal(); feesReload(["cats"]); renderApp(); toast("Saved.", "success"); } else { el("fc-go").disabled = false; el("fc-msg").textContent = res.error || "Could not save."; }
  });
}
function feesOpenStructure(id){
  var f = id ? FEES.structs.structures.filter(function(x){ return x.id === id; })[0] : null;
  var terms = state.terms.filter(function(t){ return t.sessionId === state.currentSessionId; }).map(function(t){ return [t.id, t.name]; });
  var scope = f ? f.scope : "ALL";
  FEES.pickStudents = f ? (f.studentIds||[]).slice() : [];
  openModal('<div class="modal-header"><h3>'+(f?'Edit fee':'Add fee')+'</h3><button class="icon-btn" onclick="closeModal()">'+ICONS("x")+'</button></div>'+
    '<div class="modal-body"><div class="form-grid">'+
    '<div><label class="field-label">Fee name *</label><input class="field-input" id="ff-name" maxlength="120" value="'+escapeHtml(f?f.name:"")+'" placeholder="e.g. Tuition"/></div>'+
    '<div><label class="field-label">Category *</label><select class="field-input" id="ff-cat">'+feesOptions(FEES.cats.categories.filter(function(c){return c.active||(f&&f.categoryId===c.id);}).map(function(c){ return [c.id,c.name]; }), f?f.categoryId:"")+'</select></div>'+
    '<div><label class="field-label">Amount (&#8358;) *</label><input class="field-input" id="ff-amount" inputmode="decimal" value="'+(f?feesNairaInput(f.amountKobo):"")+'"/></div>'+
    '<div><label class="field-label">Deadline</label><input type="date" class="field-input" id="ff-due" value="'+(f&&f.dueDate?f.dueDate:"")+'"/></div>'+
    '<div><label class="field-label">Applies to *</label><select class="field-input" id="ff-scope" onchange="feesScopeChanged()">'+feesOptions([["ALL","All students"],["CLASS","One class"],["STUDENTS","Selected students"]], scope)+'</select></div>'+
    '<div><label class="field-label">Term</label><select class="field-input" id="ff-term">'+feesOptions(terms, f?f.termId||"":"", "Every term of this session")+'</select></div></div>'+
    '<div id="ff-class-wrap" style="display:'+(scope==="CLASS"?'block':'none')+'"><label class="field-label">Class *</label><select class="field-input" id="ff-class">'+feesClassOptions(f?f.classArmId:"")+'</select></div>'+
    '<div id="ff-stu-wrap" style="display:'+(scope==="STUDENTS"?'block':'none')+'"><label class="field-label">Students *</label>'+
      '<select class="field-input field-input-sm" id="ff-stu-class" onchange="feesRenderStudentPicker()">'+feesClassOptions("", "All classes")+'</select><div id="ff-stu-list" class="fees-picker"></div><p class="muted" id="ff-stu-count"></p></div>'+
    '<label class="field-label">Description</label><input class="field-input" id="ff-desc" maxlength="300" value="'+escapeHtml(f?f.description:"")+'"/>'+
    '<label class="field-label"><input type="checkbox" id="ff-active" '+(!f||f.active?'checked':'')+'/> Active (included when invoices are generated)</label>'+
    '<p class="muted" id="ff-msg" style="color:#8E2A3B"></p></div>'+
    '<div class="modal-footer"><button class="btn btn-ghost" onclick="closeModal()">Cancel</button><button class="btn btn-primary" id="ff-go" onclick="feesSaveStructure('+(f?"'"+escapeHtml(f.id)+"'":"null")+')">Save</button></div>', { wide:true });
  feesRenderStudentPicker();
}
function feesScopeChanged(){ var s = el("ff-scope").value; el("ff-class-wrap").style.display = s==="CLASS"?"block":"none"; el("ff-stu-wrap").style.display = s==="STUDENTS"?"block":"none"; }
function feesRenderStudentPicker(){
  var host = el("ff-stu-list"); if (!host) return;
  var cls = el("ff-stu-class").value;
  var list = state.students.filter(function(s){ return (s.status==="Active"||s.status==="Repeated") && (!cls || s.classArmId===cls); }).slice(0, 400);
  host.innerHTML = list.map(function(s){ return '<label class="fees-pick"><input type="checkbox" value="'+escapeHtml(s.id)+'" '+(FEES.pickStudents.indexOf(s.id)>-1?'checked':'')+' onchange="feesTogglePick(this)"/> '+escapeHtml(s.name)+' <span class="muted">'+escapeHtml(classArmName(s.classArmId))+'</span></label>'; }).join("") || '<p class="muted">No students.</p>';
  feesPickCount();
}
function feesTogglePick(cb){ var i = FEES.pickStudents.indexOf(cb.value); if (cb.checked && i < 0) FEES.pickStudents.push(cb.value); if (!cb.checked && i > -1) FEES.pickStudents.splice(i,1); feesPickCount(); }
function feesPickCount(){ var c = el("ff-stu-count"); if (c) c.textContent = FEES.pickStudents.length + " selected"; }
function feesSaveStructure(id){
  var msg = el("ff-msg"), kobo = feesParseNaira(el("ff-amount").value), scope = el("ff-scope").value, name = el("ff-name").value.trim();
  if (!name){ msg.textContent = "Give the fee a name."; return; }
  if (kobo === null){ msg.textContent = "Enter a valid amount, for example 85000 or 85000.50."; return; }
  if (scope === "STUDENTS" && !FEES.pickStudents.length){ msg.textContent = "Select at least one student."; return; }
  el("ff-go").disabled = true;
  feesPost({ action:"structure-save", id: id || undefined, categoryId: el("ff-cat").value, name: name, description: el("ff-desc").value.trim(), amountKobo: kobo, scope: scope,
    classArmId: scope==="CLASS" ? el("ff-class").value : undefined, studentIds: scope==="STUDENTS" ? FEES.pickStudents : undefined, sessionId: state.currentSessionId, termId: el("ff-term").value || undefined,
    dueDate: el("ff-due").value || undefined, active: el("ff-active").checked }).then(function(res){
    if (res.ok){ closeModal(); feesReload(["structs"]); renderApp(); toast("Fee saved. Press Generate invoices (Invoices tab) to apply it.", "success"); }
    else { el("ff-go").disabled = false; msg.textContent = res.error || "Could not save."; }
  });
}
function feesToggleStructure(id, active){
  feesPost({ action:"structure-active", id: id, active: active }).then(function(res){ if (res.ok){ feesReload(["structs"]); renderApp(); } else feesFail(res); });
}
function feesOpenHistory(id){
  feesGet("structure-history", { id: id }).then(function(res){
    if (!res.ok){ feesFail(res); return; }
    var rows = res.history.slice().reverse().map(function(h){ var s = h.snapshot || {}; return [escapeHtml(String(h.changedAt||"").slice(0,16).replace("T"," ")), escapeHtml(feesUserName(h.changedBy)), escapeHtml(String(h.action).replace("FEE_","").toLowerCase()), s.amountKobo!==undefined ? feesFmt(s.amountKobo) : "-"]; });
    openModal('<div class="modal-header"><h3>Change history</h3><button class="icon-btn" onclick="closeModal()">'+ICONS("x")+'</button></div><div class="modal-body">'+feesTable(["When","By","Change","Amount"], rows, { num:[3] })+'</div><div class="modal-footer"><button class="btn btn-ghost" onclick="closeModal()">Close</button></div>');
  });
}

/* ==========================================================================
   REPORTS
   ========================================================================== */
var FEES_REPORTS = [["collections","Collections (daily, weekly, monthly...)"],["methods","Payment methods"],["outstanding","Outstanding balances"],["debtors","Student debtors"],["class","Class collection summary"]];
function renderFeesReports(){
  assertPermission(feesCan("report"), "You do not have access to fee reports.");
  if (!FEES.repForm){ var t = feesToday(); FEES.repForm = { type:"collections", groupBy:"day", from: t.slice(0,8)+"01", to: t, classArmId:"" }; }
  var f = FEES.repForm, needsDates = f.type === "collections" || f.type === "methods";
  var form = '<div class="card fees-toolbar"><div class="grow"><label class="field-label">Report</label><select class="field-input field-input-sm" onchange="feesRepSet(\'type\',this.value)">'+feesOptions(FEES_REPORTS, f.type)+'</select></div>'+
    (f.type==="collections" ? '<div><label class="field-label">Group by</label><select class="field-input field-input-sm" onchange="feesRepSet(\'groupBy\',this.value)">'+feesOptions([["day","Day"],["week","Week"],["month","Month"],["term","Term"],["year","Year"]], f.groupBy)+'</select></div>' : '')+
    (needsDates ? '<div><label class="field-label">From</label><input type="date" class="field-input field-input-sm" value="'+f.from+'" onchange="feesRepSet(\'from\',this.value)"/></div><div><label class="field-label">To</label><input type="date" class="field-input field-input-sm" value="'+f.to+'" onchange="feesRepSet(\'to\',this.value)"/></div>'
      : '<div><label class="field-label">Class</label><select class="field-input field-input-sm" onchange="feesRepSet(\'classArmId\',this.value)">'+feesClassOptions(f.classArmId,"All classes")+'</select></div>')+
    '<div><button class="btn btn-primary" onclick="feesRunReport()">Show report</button></div></div>';
  var r = FEES.report;
  if (!r) return form + '<div class="empty-state"><p>Choose a report and press <b>Show report</b>.</p></div>';
  if (r.loading) return form + '<div class="empty-state"><p>Loading&hellip;</p></div>';
  if (r.error) return form + feesErrorBox(r);
  return form + feesReportBody(r);
}
function feesRepSet(k, v){ FEES.repForm[k] = v; if (k === "type"){ FEES.report = null; renderApp(); } }
function feesRunReport(){
  var f = FEES.repForm; FEES.report = { loading:true }; renderApp();
  var q = { type: f.type };
  if (f.type === "collections" || f.type === "methods"){ q.from = f.from; q.to = f.to; if (f.type === "collections") q.groupBy = f.groupBy; }
  else { q.sessionId = state.currentSessionId; q.termId = state.currentTermId; q.classArmId = f.classArmId; }
  feesGet("report", q).then(function(res){ FEES.report = res.ok ? Object.assign({ _type: f.type, _form: Object.assign({}, f) }, res) : { error: res.error, code: res.code }; renderApp(); });
}
function feesReportTable(r){
  var t = r._type;
  if (t === "collections") return { head:["Period","Receipts","Cash","Bank transfer","POS","Total"], num:[1,2,3,4,5], rows: r.rows.map(function(x){ return [x.key, x.count, feesFmt(x.byMethod.CASH), feesFmt(x.byMethod.TRANSFER), feesFmt(x.byMethod.POS), feesFmt(x.totalKobo)]; }), foot:"Total collected: " + feesFmt(r.totalKobo) + (r.reversedKobo ? "  (excludes " + feesFmt(r.reversedKobo) + " reversed)" : "") };
  if (t === "methods") return { head:["Method","Receipts","Total"], num:[1,2], rows: r.rows.map(function(x){ return [feesMethodLabel(x.method), x.count, feesFmt(x.totalKobo)]; }), foot:"Total collected: " + feesFmt(r.totalKobo) + (r.reversedKobo ? "  (excludes " + feesFmt(r.reversedKobo) + " reversed)" : "") };
  if (t === "outstanding") return { head:["Student","Admission no.","Class","Invoice","Billed","Paid","Balance"], num:[4,5,6], rows: r.rows.map(function(x){ return [x.studentName, x.admissionNo, x.classLabel, x.invoiceNo, feesFmt(x.totalKobo), feesFmt(x.paidKobo), feesFmt(x.balanceKobo)]; }), foot:"Total outstanding: " + feesFmt(r.totalKobo) };
  if (t === "debtors") return { head:["Student","Admission no.","Class","Invoices","Billed","Paid","Owes"], num:[3,4,5,6], rows: r.rows.map(function(x){ return [x.studentName, x.admissionNo, x.classLabel, x.invoices, feesFmt(x.billedKobo), feesFmt(x.paidKobo), feesFmt(x.balanceKobo)]; }), foot:"Total owed: " + feesFmt(r.totalKobo) + " by " + r.rows.length + " student(s)" };
  return { head:["Class","Invoices","Billed","Collected","Outstanding"], num:[1,2,3,4], rows: r.rows.map(function(x){ return [x.classLabel, x.invoices, feesFmt(x.billedKobo), feesFmt(x.collectedKobo), feesFmt(x.outstandingKobo)]; }), foot:"Billed " + feesFmt(r.billedKobo) + " - collected " + feesFmt(r.collectedKobo) + " - outstanding " + feesFmt(r.outstandingKobo) };
}
function feesReportBody(r){
  var tb = feesReportTable(r);
  if (!tb.rows.length) return '<div class="empty-state"><p>Nothing to show for these choices.</p></div>';
  return '<div class="card" style="margin-top:14px"><div class="page-header-row"><h3>'+escapeHtml((FEES_REPORTS.filter(function(x){return x[0]===r._type;})[0]||[,""])[1])+'</h3><div class="page-header-actions"><button class="btn btn-sm btn-secondary" onclick="feesPrintReport()">Print</button> <button class="btn btn-sm btn-secondary" onclick="feesExportReport()">Download CSV</button></div></div>'+
    feesTable(tb.head.map(escapeHtml), tb.rows.map(function(row){ return row.map(function(c){ return escapeHtml(String(c)); }); }), { num: tb.num }) + '<p style="margin-top:10px"><strong>'+escapeHtml(tb.foot)+'</strong></p></div>';
}
function feesPrintReport(){
  var r = FEES.report; if (!r || !r.rows) return;
  var tb = feesReportTable(r), sc = state.school || {};
  var th = tb.head.map(function(h,i){ return '<th'+(tb.num.indexOf(i)>-1?' class="num"':'')+'>'+escapeHtml(h)+'</th>'; }).join("");
  var tr = tb.rows.map(function(row){ return '<tr>'+row.map(function(c,i){ return '<td'+(tb.num.indexOf(i)>-1?' class="num"':'')+'>'+escapeHtml(String(c))+'</td>'; }).join("")+'</tr>'; }).join("");
  feesPrint('<div class="receipt-sheet fees-report-sheet"><div class="rcpt-head"><div><div class="rcpt-school">'+escapeHtml(sc.name||"")+'</div><div class="rcpt-contact">'+escapeHtml((FEES_REPORTS.filter(function(x){return x[0]===r._type;})[0]||[,""])[1])+' &middot; printed '+feesDateNice(feesToday())+'</div></div></div><table class="rcpt-items"><thead><tr>'+th+'</tr></thead><tbody>'+tr+'</tbody></table><p><b>'+escapeHtml(tb.foot)+'</b></p></div>');
}
function feesCsvCell(v){
  var s = String(v == null ? "" : v).replace(/\u20A6/g, "");
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;              // stop spreadsheet formula injection
  return '"' + s.replace(/"/g, '""') + '"';
}
function feesExportReport(){
  var r = FEES.report; if (!r || !r.rows) return;
  var tb = feesReportTable(r);
  var csv = [tb.head].concat(tb.rows).map(function(row){ return row.map(feesCsvCell).join(","); }).join("\r\n");
  var blob = new Blob(["\uFEFF" + csv], { type:"text/csv;charset=utf-8" });
  var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "fees-" + r._type + "-" + feesToday() + ".csv";
  document.body.appendChild(a); a.click(); setTimeout(function(){ URL.revokeObjectURL(a.href); a.remove(); }, 500);
}
/* ==========================================================================
   31 - DAILY ATTENDANCE (UPGRADE, slice 4)
   Daily register per class (P present / A absent / L late / E excused), corrections with a reason,
   monthly summaries with warnings, and one button to copy the term totals into the report card.
   Form Teachers see their own class only; whole-school roles can open any class.
   The server re-checks every permission; this screen only decides what to show.
   Needs an internet connection for now (offline attendance arrives with the offline-sync slice).
   ========================================================================== */

var ATT = { tab:"register", classArmId:"", date:"", reg:null, loadingKey:"", edits:{}, notes:{}, reason:"", month:"", summary:null, saving:false };
var ATT_LABELS = { P:"Present", A:"Absent", L:"Late", E:"Excused" };

function attGet(action, params){
  var q = "?action=" + encodeURIComponent(action);
  Object.keys(params||{}).forEach(function(k){ var v = params[k]; if (v !== undefined && v !== null && v !== "") q += "&" + k + "=" + encodeURIComponent(v); });
  return apiCall("/attendance" + q, { method:"GET" });
}
function attPost(body){ return apiCall("/attendance", { method:"POST", headers:{ "Content-Type":"application/json" }, body: JSON.stringify(body) }); }
function attToday(){ var d = new Date(); return d.getFullYear()+"-"+("0"+(d.getMonth()+1)).slice(-2)+"-"+("0"+d.getDate()).slice(-2); }
function attClasses(){
  var u = state.currentUser;
  if (u.role === "TEACHER") return state.classArms.filter(function(c){ return myFormClassArmIds(u.id).indexOf(c.id) > -1; });
  return state.classArms.filter(function(c){ return c.active !== false; });
}
function attInit(){
  var cls = attClasses();
  if (!ATT.classArmId || !cls.some(function(c){ return c.id === ATT.classArmId; })) { ATT.classArmId = cls.length ? cls[0].id : ""; ATT.reg = null; ATT.summary = null; }
  if (!ATT.date) ATT.date = attToday();
  if (!ATT.month) ATT.month = attToday().slice(0,7);
}

function renderAttendanceView(){
  var user = state.currentUser;
  assertPermission(["SUPER_ADMIN","ADMIN","PRINCIPAL","ACADEMIC_SUPERVISOR","TEACHER"].indexOf(user.role) > -1, "You do not have access to attendance.");
  attInit();
  var cls = attClasses();
  if (!cls.length) return '<div class="page-header"><h2>Attendance</h2></div><div class="empty-state"><h3>No class assigned</h3><p>Attendance is taken by the Form Teacher of a class.</p></div>';
  var classSel = cls.length > 1 ? '<div><label class="field-label">Class</label><select class="field-input field-input-sm" onchange="attSetClass(this.value)">'+cls.map(function(c){ return '<option value="'+escapeHtml(c.id)+'"'+(c.id===ATT.classArmId?' selected':'')+'>'+escapeHtml(c.name)+'</option>'; }).join("")+'</select></div>' : "";
  var tabs = [["register","Daily register"],["summary","Summary"]].map(function(t){ return '<button class="tab-btn'+(ATT.tab===t[0]?' active':'')+'" onclick="attSwitchTab(\''+t[0]+'\')">'+t[1]+'</button>'; }).join("");
  return '<div class="page-header"><h2>Attendance</h2><p>'+escapeHtml(classArmName(ATT.classArmId))+' &middot; '+escapeHtml(sessionName(state.currentSessionId))+' &middot; '+escapeHtml(termName(state.currentTermId))+'</p></div>'+
    '<div class="tab-bar tab-bar-wrap">'+tabs+'</div>' + (ATT.tab === "summary" ? renderAttSummary(classSel) : renderAttRegister(classSel));
}
function attSwitchTab(t){ ATT.tab = t; renderApp(); }
function attSetClass(id){ ATT.classArmId = id; ATT.reg = null; ATT.summary = null; ATT.edits = {}; ATT.notes = {}; ATT.reason = ""; renderApp(); }

/* ---------------- daily register ---------------- */
function attLoadRegister(){
  var key = ATT.classArmId + "|" + ATT.date;
  if (ATT.reg && ATT.reg._key === key) return;
  if (ATT.loadingKey === key) return;
  ATT.loadingKey = key;
  attGet("register", { classArmId: ATT.classArmId, date: ATT.date }).then(function(res){
    ATT.loadingKey = "";
    if (ATT.classArmId + "|" + ATT.date !== key) return;           // the person already moved on
    ATT.reg = res.ok ? Object.assign({ _key: key }, res) : { _key: key, error: res.error || "Could not load the register.", offline: !!res._networkError };
    ATT.edits = {}; ATT.notes = {}; ATT.reason = "";
    if (ATT.reg.students) ATT.reg.students.forEach(function(s){ if (s.status) ATT.edits[s.id] = s.status; if (s.note) ATT.notes[s.id] = s.note; });
    if (state.view === "attendance") renderApp();
  }).catch(function(err){
    console.warn("Attendance register request failed:",err);
    if (ATT.classArmId + "|" + ATT.date !== key) return;
    ATT.loadingKey = "";
    ATT.reg = { _key:key, error:"Unable to load the attendance register. Check your connection and try again.", offline:true };
    if (state.view === "attendance") renderApp();
  });
}
function renderAttRegister(classSel){
  attLoadRegister();
  var bar = '<div class="card fees-toolbar">'+classSel+'<div><label class="field-label">Date</label><input type="date" class="field-input field-input-sm" max="'+attToday()+'" value="'+ATT.date+'" onchange="attSetDate(this.value)"/></div></div>';
  var r = ATT.reg;
  if (!r || r._key !== ATT.classArmId + "|" + ATT.date) return bar + '<div class="card" role="status" aria-busy="true"><div class="card-header"><h3>Loading attendance register</h3></div><div class="lb-skeleton-list"><span class="lb-skeleton lb-skeleton-line"></span><span class="lb-skeleton lb-skeleton-line"></span><span class="lb-skeleton lb-skeleton-line"></span><span class="lb-skeleton lb-skeleton-line"></span></div><span class="sr-only">Loading attendance register</span></div>';
  if (r.error) return bar + '<div class="empty-state"><h3>Could not open the register</h3><p>'+escapeHtml(r.error)+'</p><button class="btn btn-secondary" onclick="attReload()">Try again</button></div>';
  if (!r.students.length) return bar + '<div class="empty-state"><p>There are no active students in this class.</p></div>';
  var counts = { P:0, A:0, L:0, E:0, none:0 };
  var rows = r.students.map(function(s, i){
    var st = ATT.edits[s.id] || null; counts[st || "none"]++;
    var btns = ["P","A","L","E"].map(function(k){ return '<button type="button" class="att-btn att-'+k+(st===k?' on':'')+'" aria-pressed="'+(st===k)+'" onclick="attMark(\''+escapeHtml(s.id)+'\',\''+k+'\')" '+(r.canEdit?'':'disabled')+'>'+k+'<span>'+ATT_LABELS[k]+'</span></button>'; }).join("");
    return '<div class="att-row"><div class="att-who"><b>'+(i+1)+'. '+escapeHtml(s.name)+'</b><small>'+escapeHtml(s.admissionNo)+'</small>'+
      (st && st !== "P" ? '<input class="field-input field-input-sm att-note" placeholder="Note (optional)" maxlength="200" value="'+escapeHtml(ATT.notes[s.id]||"")+'" oninput="ATT.notes[\''+escapeHtml(s.id)+'\']=this.value" '+(r.canEdit?'':'disabled')+'/>' : '')+'</div><div class="att-btns">'+btns+'</div></div>';
  }).join("");
  var changed = attChangedCount();
  var head = r.exists ? '<div class="card" style="margin:0 0 12px;padding:12px 16px"><b>Register taken</b> by '+escapeHtml(r.takenBy||"")+(r.takenAt?' &middot; '+escapeHtml(String(r.takenAt).slice(0,16).replace("T"," ")):'')+
      (r.canEdit ? '<div class="muted">You can correct it below. Every correction needs a reason and is recorded.</div>' : '<div class="muted">This day is too old for you to change. Ask an Administrator if a correction is needed.</div>')+'</div>'
    : '<div class="card" style="margin:0 0 12px;padding:12px 16px">Nobody has taken the register for this day yet. <button class="btn btn-sm btn-secondary" onclick="attAllPresent()">Mark everyone present</button></div>';
  var reason = (r.exists && changed) ? '<div class="card" style="margin:12px 0"><label class="field-label">Reason for the correction *</label><input class="field-input" id="att-reason" maxlength="300" placeholder="e.g. Parent phoned: she was ill" value="'+escapeHtml(ATT.reason)+'" oninput="ATT.reason=this.value"/></div>' : '';
  var corr = r.corrections && r.corrections.length ? '<details class="card" style="margin:12px 0;padding:12px 16px"><summary><b>Corrections ('+r.corrections.length+')</b></summary>'+r.corrections.map(function(c){ var s = r.students.filter(function(x){return x.id===c.studentId;})[0]; return '<div class="muted" style="margin-top:6px">'+escapeHtml(s?s.name:c.studentId)+': '+ATT_LABELS[c.oldStatus]+' &rarr; '+ATT_LABELS[c.newStatus]+' &middot; '+escapeHtml(c.reason)+' ('+escapeHtml(c.correctedByName||"")+')</div>'; }).join("")+'</details>' : '';
  var foot = '<div class="att-foot"><span><b>'+counts.P+'</b> present &middot; <b>'+counts.A+'</b> absent &middot; <b>'+counts.L+'</b> late &middot; <b>'+counts.E+'</b> excused'+(counts.none?' &middot; <b style="color:#8E2A3B">'+counts.none+' not marked</b>':'')+'</span>'+
    (r.canEdit ? '<button class="btn btn-primary" id="att-save" onclick="attSave()" '+((r.exists && !changed) || (!r.exists && counts.none) || ATT.saving ? 'disabled' : '')+'>'+(r.exists?'Save corrections':'Save register')+'</button>' : '')+'</div>';
  return bar + head + '<div class="att-list">'+rows+'</div>' + reason + corr + foot;
}
function attSetDate(d){ if (!d) return; ATT.date = d; ATT.reg = null; renderApp(); }
function attReload(){ ATT.reg = null; ATT.loadingKey = ""; renderApp(); }
function attMark(studentId, status){
  if (!ATT.reg || !ATT.reg.canEdit) return;
  ATT.edits[studentId] = status; if (status === "P") delete ATT.notes[studentId];
  renderApp();
}
function attAllPresent(){ ATT.reg.students.forEach(function(s){ ATT.edits[s.id] = "P"; }); renderApp(); }
function attChangedCount(){
  if (!ATT.reg || !ATT.reg.exists) return 0;
  return ATT.reg.students.filter(function(s){ return (ATT.edits[s.id] || null) !== (s.status || null) || (ATT.notes[s.id] || "") !== (s.note || ""); }).length;
}
function attSave(){
  var r = ATT.reg; if (!r || ATT.saving) return;
  var marks = r.students.filter(function(s){ return ATT.edits[s.id]; }).map(function(s){ return { studentId: s.id, status: ATT.edits[s.id], note: ATT.notes[s.id] || "" }; });
  if (r.exists && ATT.reason.trim().length < 5){ toast("Please give a reason for the correction (at least 5 characters).", "error"); var f = el("att-reason"); if (f) f.focus(); return; }
  ATT.saving = true; renderApp();
  attPost({ action:"save", classArmId: ATT.classArmId, date: ATT.date, marks: marks, reason: ATT.reason.trim() }).then(function(res){
    ATT.saving = false;
    if (res.ok){
      toast(res.created ? "Register saved." : (res.changed ? "Correction saved." : "Nothing had changed."), "success");
      ATT.reg = null; ATT.summary = null; renderApp();
    } else {
      toast(res._networkError ? "No internet connection - nothing was saved. Please try again when you are online." : (res.error || "Could not save the register."), "error");
      renderApp();
    }
  });
}

/* ---------------- summary ---------------- */
function attLoadSummary(){
  var key = ATT.classArmId + "|" + ATT.month;
  if (ATT.summary && ATT.summary._key === key) return;
  if (ATT.loadingKey === "s" + key) return;
  ATT.loadingKey = "s" + key;
  attGet("monthly", { classArmId: ATT.classArmId, month: ATT.month }).then(function(res){
    ATT.loadingKey = "";
    ATT.summary = res.ok ? Object.assign({ _key: key }, res) : { _key: key, error: res.error || "Could not load." };
    if (state.view === "attendance" && ATT.tab === "summary") renderApp();
  });
}
function renderAttSummary(classSel){
  attLoadSummary();
  var bar = '<div class="card fees-toolbar">'+classSel+'<div><label class="field-label">Month</label><input type="month" class="field-input field-input-sm" value="'+ATT.month+'" max="'+attToday().slice(0,7)+'" onchange="attSetMonth(this.value)"/></div>'+
    '<div><button class="btn btn-secondary" onclick="attCopyToReportCards()">Use daily totals for report cards</button></div></div>';
  var s = ATT.summary;
  if (!s || s._key !== ATT.classArmId + "|" + ATT.month) return bar + '<div class="empty-state"><p>Loading&hellip;</p></div>';
  if (s.error) return bar + '<div class="empty-state"><p>'+escapeHtml(s.error)+'</p></div>';
  if (!s.registers) return bar + '<div class="empty-state"><p>No register was taken in this month.</p></div>';
  var warn = s.warnings.length ? '<div class="card" style="margin-bottom:14px;border-left:4px solid #C0392B"><h3>Needs attention</h3>'+s.warnings.map(function(w){ return '<div class="p-row-lite"><b>'+escapeHtml(w.name)+'</b> &mdash; '+escapeHtml(w.reasons.join("; "))+'</div>'; }).join("")+'</div>' : "";
  var rows = s.rows.map(function(r){ return ['<strong>'+escapeHtml(r.name)+'</strong><div class="muted">'+escapeHtml(r.admissionNo)+'</div>', r.present, r.absent, r.late, r.excused, r.ratePercent === null ? "-" : r.ratePercent+"%", r.warnings.length ? '<span class="status-badge status-inactive">Check</span>' : ""]; });
  return bar + warn + '<div class="card"><h3>'+s.registers+' day'+(s.registers===1?"":"s")+' recorded &middot; class attendance '+(s.classRatePercent===null?"-":s.classRatePercent+"%")+'</h3>'+
    feesTable(["Student","Present","Absent","Late","Excused","Rate",""], rows, { num:[1,2,3,4,5] })+'<p class="muted">Rate = (present + late) &divide; recorded days. Excused days are not counted against the student.</p></div>';
}
function attSetMonth(m){ if (!m) return; ATT.month = m; ATT.summary = null; renderApp(); }

/* copy this term's daily totals into the report-card attendance boxes (the existing per-term record) */
function attCopyToReportCards(){
  var user = state.currentUser;
  assertPermission(isFormTeacherOf(user, ATT.classArmId), "Only the Form Teacher or an administrator can update report-card attendance.");
  attGet("term-summary", { classArmId: ATT.classArmId }).then(function(res){
    if (!res.ok){ toast(res.error || "Could not read the daily totals.", "error"); return; }
    if (!res.totalDays){ toast("No register has been taken this term yet.", "warn"); return; }
    var n = 0;
    res.students.forEach(function(s){
      var key = [s.studentId, res.sessionId, res.termId].join("::");
      var cur = state.attendance[key] || {};
      state.attendance[key] = Object.assign({}, cur, { totalDays: s.totalDays, present: s.present, absent: s.absent, late: s.late });
      n++;
    });
    addAudit(state, "Report-card attendance updated from daily registers", classArmName(ATT.classArmId) + " (" + n + " students, " + res.totalDays + " days)");
    scheduleSave();
    toast("Report-card attendance updated for " + n + " students (" + res.totalDays + " school days).", "success");
  });
}
/* ==========================================================================
   32 - PARENTS & ANNOUNCEMENTS (UPGRADE, slice 4)
   Administrators create parent accounts (with a one-time temporary password), link children, issue
   one-time reset codes and deactivate accounts. The Principal, Administrators and Form Teachers
   (own class only) send announcements. Parents sign in at /portal.html - a separate page.
   Passwords and codes are shown ONCE, here, and are never stored or shown again.
   ========================================================================== */

var PAR = { tab:"parents", list:null, requests:null, requestsLoading:false, search:"", loading:false, pick:[], pickClass:"" };

function parGet(action, params){
  var q = "?action=" + encodeURIComponent(action);
  Object.keys(params||{}).forEach(function(k){ var v = params[k]; if (v !== undefined && v !== null && v !== "") q += "&" + k + "=" + encodeURIComponent(v); });
  return apiCall("/portal-admin" + q, { method:"GET" });
}
function parPost(body){ return apiCall("/portal-admin", { method:"POST", headers:{ "Content-Type":"application/json" }, body: JSON.stringify(body) }); }
function parCanManage(){ return ["SUPER_ADMIN","ADMIN"].indexOf(state.currentUser.role) > -1; }
function parCanAnnounce(){
  var u = state.currentUser;
  return ["SUPER_ADMIN","ADMIN","PRINCIPAL"].indexOf(u.role) > -1 || (u.role === "TEACHER" && myFormClassArmIds(u.id).length > 0);
}
function parPortalUrl(){ return location.origin + "/?portal=parent"; }

function renderParentsView(){
  var user = state.currentUser;
  assertPermission(parCanManage() || parCanAnnounce(), "You do not have access to parents and announcements.");
  if (!parCanManage()) PAR.tab = "announce";
  var tabs = (parCanManage() ? [["parents","Parent accounts"],["requests","Registration requests"]] : []).concat([["announce","Announcements"]]);
  var tabHtml = tabs.map(function(t){ return '<button class="tab-btn'+(PAR.tab===t[0]?' active':'')+'" onclick="parSwitchTab(\''+t[0]+'\')">'+t[1]+'</button>'; }).join("");
  return '<div class="page-header"><h2>Parents &amp; Announcements</h2><p>Parents sign in at <b>'+escapeHtml(parPortalUrl())+'</b></p></div><div class="tab-bar tab-bar-wrap">'+tabHtml+'</div>' +
    (PAR.tab === "announce" ? renderParAnnounce() : PAR.tab === "requests" ? renderParRequests() : renderParList());
}
function parSwitchTab(t){ PAR.tab = t; renderApp(); }

function parLoadRequests(){
  if(PAR.requests||PAR.requestsLoading)return;
  PAR.requestsLoading=true;
  parGet("registration-requests").then(function(r){PAR.requestsLoading=false;PAR.requests=r.ok?r:{error:r.error||"Could not load requests."};if(state.view==="parents"&&PAR.tab==="requests")renderApp();});
}
function renderParRequests(){
  assertPermission(parCanManage(),"Only an Administrator can review registration requests.");
  parLoadRequests();
  if(!PAR.requests)return '<div class="card"><p class="muted">Loading registration requests…</p></div>';
  if(PAR.requests.error)return '<div class="card"><p>'+escapeHtml(PAR.requests.error)+'</p><button class="btn btn-secondary" onclick="PAR.requests=null;renderApp()">Retry</button></div>';
  var rows=PAR.requests.requests||[];
  if(!rows.length)return '<div class="card"><div class="empty-state"><h3>No pending requests</h3><p>New parent and staff account requests will appear here.</p></div></div>';
  return '<div class="card"><div class="card-header"><h3>Pending account requests</h3><button class="btn btn-secondary btn-sm" onclick="PAR.requests=null;renderApp()">Refresh</button></div>'+
    rows.map(function(r){return '<article class="list-row" style="align-items:flex-start"><div class="grow"><strong>'+escapeHtml(r.fullName)+'</strong><div class="muted">'+escapeHtml(r.accountType)+' · '+escapeHtml(r.phone||r.email||"")+'</div>'+
      (r.accountType==="PARENT"?'<div class="muted">Child: '+escapeHtml(r.childName)+' · Admission: '+escapeHtml(r.admissionNo)+' · '+escapeHtml(r.relationship||"Guardian")+'</div>':'<div class="muted">New staff account (Teacher role; class and subject assignment required after approval).</div>')+
      '<div class="muted">'+escapeHtml(String(r.createdAt||"").slice(0,16).replace("T"," "))+'</div></div>'+
      '<div class="form-actions"><button class="btn btn-primary btn-sm" onclick="parReviewRegistration(\''+escapeHtml(r.id)+'\',\'APPROVE\')">Approve</button><button class="btn btn-ghost btn-sm" onclick="parReviewRegistration(\''+escapeHtml(r.id)+'\',\'REJECT\')">Reject</button></div></article>';}).join("")+'</div>';
}
function parReviewRegistration(id,decision){
  if(!window.confirm(decision==="APPROVE"?"Approve this request and create the account?":"Reject this registration request?"))return;
  parPost({action:"registration-review",id:id,decision:decision}).then(function(r){
    if(!r.ok){toast(r.error||"Could not review request.","error");return;}
    PAR.requests=null;
    if(r.status==="APPROVED")parSecretModal("Account approved",r.name,[["Portal",r.accountType],["Username",r.username],["Temporary password",r.temporaryPassword]],r.accountType==="PARENT"?"Give these credentials to the verified parent. They must change the password at first sign-in.":"Give these credentials to the staff member. Assign their classes and subjects before they begin work.");
    else {toast("Request rejected.","success");renderApp();}
  });
}

/* ---------------- parent list ---------------- */
function parLoad(){
  if (PAR.list || PAR.loading) return;
  PAR.loading = true;
  parGet("parents", { search: PAR.search }).then(function(res){
    PAR.loading = false; PAR.list = res.ok ? res : { error: res.error || "Could not load.", code: res.code };
    if (state.view === "parents") renderApp();
  });
}
function renderParList(){
  assertPermission(parCanManage(), "Only an Administrator can manage parent accounts.");
  parLoad();
  var bar = '<div class="card fees-toolbar"><div class="grow"><label class="field-label">Search</label><input type="search" class="field-input field-input-sm" placeholder="Parent, phone or child" value="'+escapeHtml(PAR.search)+'" onkeydown="if(event.key===\'Enter\')parSearch(this.value)" onchange="parSearch(this.value)"/></div>'+
    '<div><button class="btn btn-primary" onclick="parOpenCreate()">'+ICONS("plus")+' Add parent</button></div></div>';
  var l = PAR.list;
  if (!l) return bar + '<div class="empty-state"><p>Loading&hellip;</p></div>';
  if (l.error) return bar + (l.code === "NOT_MIGRATED" ? '<div class="empty-state"><h3>Parent accounts are not switched on yet</h3><p>The database update (migration 0004) has not been applied.</p></div>' : '<div class="empty-state"><p>'+escapeHtml(l.error)+'</p></div>');
  if (!l.parents.length) return bar + '<div class="empty-state"><h3>No parent accounts yet</h3><p>Press <b>Add parent</b>, choose the child, and give the parent the username and temporary password shown.</p></div>';
  return bar + feesTable(["Parent","Sign-in","Children","Status",""], l.parents.map(function(p){
    return ['<strong>'+escapeHtml(p.name)+'</strong>', escapeHtml(p.username || p.phone || p.email || ""), escapeHtml(p.children.map(function(c){ return c.name; }).join(", ") || "-"),
      '<span class="status-badge '+(p.active?'status-active':'status-inactive')+'">'+(p.active?'Active':'Off')+'</span>', '<button class="btn btn-sm btn-secondary" onclick="parOpen(\''+escapeHtml(p.id)+'\')">Open</button>'];
  }));
}
function parSearch(v){ PAR.search = v; PAR.list = null; renderApp(); }

/* ---------------- child picker (shared) ---------------- */
function parPickerHtml(){
  return '<select class="field-input field-input-sm" id="pp-class" onchange="parRenderPicker()">'+feesClassOptions(PAR.pickClass, "All classes")+'</select>'+
    '<input class="field-input field-input-sm" id="pp-q" placeholder="Search name or admission no." style="margin-top:8px" oninput="parRenderPicker()"/>'+
    '<div id="pp-list" class="fees-picker"></div><p class="muted" id="pp-count"></p>';
}
function parRenderPicker(){
  var host = el("pp-list"); if (!host) return;
  var cls = el("pp-class").value, q = (el("pp-q").value || "").toLowerCase();
  PAR.pickClass = cls;
  var list = state.students.filter(function(s){ return (s.status==="Active"||s.status==="Repeated") && (!cls || s.classArmId===cls) && (!q || (s.name+" "+s.admissionNo).toLowerCase().indexOf(q) > -1); }).slice(0, 300);
  host.innerHTML = list.map(function(s){ return '<label class="fees-pick"><input type="checkbox" value="'+escapeHtml(s.id)+'" '+(PAR.pick.indexOf(s.id)>-1?'checked':'')+' onchange="parTogglePick(this)"/> '+escapeHtml(s.name)+' <span class="muted">'+escapeHtml(classArmName(s.classArmId))+' &middot; '+escapeHtml(s.admissionNo)+'</span></label>'; }).join("") || '<p class="muted">No students.</p>';
  el("pp-count").textContent = PAR.pick.length + " selected";
}
function parTogglePick(cb){ var i = PAR.pick.indexOf(cb.value); if (cb.checked && i < 0) PAR.pick.push(cb.value); if (!cb.checked && i > -1) PAR.pick.splice(i,1); el("pp-count").textContent = PAR.pick.length + " selected"; }

/* ---------------- create ---------------- */
function parOpenCreate(){
  assertPermission(parCanManage(), "Only an Administrator can create parent accounts.");
  PAR.pick = []; PAR.pickClass = "";
  openModal('<div class="modal-header"><h3>Add parent / guardian</h3><button class="icon-btn" onclick="closeModal()">'+ICONS("x")+'</button></div>'+
    '<div class="modal-body"><div class="form-grid"><div><label class="field-label">Full name *</label><input class="field-input" id="pc-name" maxlength="100"/></div>'+
    '<div><label class="field-label">Relationship</label><select class="field-input" id="pc-rel">'+feesOptions([["Mother","Mother"],["Father","Father"],["Guardian","Guardian"],["Other","Other"]],"Guardian")+'</select></div>'+
    '<div><label class="field-label">Phone number</label><input class="field-input" id="pc-phone" inputmode="tel" placeholder="e.g. 08031234567"/></div>'+
    '<div><label class="field-label">Email (optional)</label><input class="field-input" id="pc-email" type="email"/></div></div>'+
    '<label class="form-check"><input type="checkbox" id="pc-sms"/> Parent has agreed to receive school SMS messages on this number</label>'+
    '<p class="muted">The phone number becomes the parent\'s username (or the email, if there is no phone).</p>'+
    '<label class="field-label">Children *</label>'+parPickerHtml()+'<p class="muted" id="pc-msg" style="color:#8E2A3B"></p></div>'+
    '<div class="modal-footer"><button class="btn btn-ghost" onclick="closeModal()">Cancel</button><button class="btn btn-primary" id="pc-go" onclick="parDoCreate()">Create account</button></div>', { wide:true });
  parRenderPicker();
}
function parDoCreate(){
  var name = el("pc-name").value.trim(), phone = el("pc-phone").value.trim(), email = el("pc-email").value.trim(), msg = el("pc-msg");
  if (!name){ msg.textContent = "Enter the parent's name."; return; }
  if (!phone && !email){ msg.textContent = "Enter a phone number or an email address."; return; }
  if (!PAR.pick.length){ msg.textContent = "Choose at least one child."; return; }
  el("pc-go").disabled = true;
  parPost({ action:"parent-create", name: name, phone: phone, email: email, smsOptIn: !!(el("pc-sms") && el("pc-sms").checked), relationship: el("pc-rel").value, studentIds: PAR.pick }).then(function(res){
    if (!res.ok){ el("pc-go").disabled = false; msg.textContent = res.error || "Could not create the account."; return; }
    PAR.list = null;
    parSecretModal("Account created", res.account.name, [["Username", res.username], ["Temporary password", res.temporaryPassword]],
      "Give these to the parent now. They must choose a new password the first time they sign in at " + parPortalUrl() + ". This password is shown only once and cannot be looked up later.");
  });
}
/* shows a one-time secret in a large, easy-to-read box */
function parSecretModal(title, who, rows, note){
  openModal('<div class="modal-header"><h3>'+escapeHtml(title)+'</h3><button class="icon-btn" onclick="closeModal();renderApp()">'+ICONS("x")+'</button></div>'+
    '<div class="modal-body"><p><b>'+escapeHtml(who)+'</b></p>'+rows.map(function(r){ return '<div class="par-secret"><span>'+escapeHtml(r[0])+'</span><code>'+escapeHtml(r[1])+'</code></div>'; }).join("")+'<p class="muted" style="margin-top:14px">'+escapeHtml(note)+'</p></div>'+
    '<div class="modal-footer"><button class="btn btn-primary" onclick="closeModal();renderApp()">Done</button></div>');
}

/* ---------------- open / manage one parent ---------------- */
function parFind(id){ return PAR.list && PAR.list.parents ? PAR.list.parents.filter(function(p){ return p.id === id; })[0] : null; }
function parOpen(id){
  var p = parFind(id); if (!p) return;
  PAR.openId = id;
  openModal('<div class="modal-header"><h3>'+escapeHtml(p.name)+'</h3><button class="icon-btn" onclick="closeModal()">'+ICONS("x")+'</button></div>'+
    '<div class="modal-body"><p class="muted">'+escapeHtml(p.username||"")+(p.phone?' &middot; '+escapeHtml(p.phone):'')+(p.email?' &middot; '+escapeHtml(p.email):'')+' &middot; <span class="status-badge '+(p.active?'status-active':'status-inactive')+'">'+(p.active?'Active':'Off')+'</span></p>'+
    '<p class="muted">SMS notifications: <b>'+(p.smsOptIn?'Opted in':'Not opted in')+'</b></p><button class="btn btn-sm btn-secondary" onclick="parSetSmsConsent(\''+escapeHtml(p.id)+'\','+(!p.smsOptIn)+')">'+(p.smsOptIn?'Disable SMS':'Enable SMS with parent consent')+'</button>'+
    '<h4 class="fees-h">Children</h4>'+(p.children.length ? p.children.map(function(c){ return '<div class="par-child"><span>'+escapeHtml(c.name)+' <span class="muted">'+escapeHtml(c.relationship||"")+'</span></span><button class="btn btn-sm btn-ghost" style="color:#8E2A3B" onclick="parUnlink(\''+escapeHtml(p.id)+'\',\''+escapeHtml(c.studentId)+'\')">Remove</button></div>'; }).join("") : '<p class="muted">No children linked.</p>')+
    '<h4 class="fees-h">Link another child</h4>'+parPickerHtmlSingle()+
    '<p class="muted" id="po-msg" style="color:#8E2A3B"></p></div>'+
    '<div class="modal-footer fees-actions"><button class="btn btn-secondary" onclick="parReset(\''+escapeHtml(p.id)+'\')">Forgot password: get a reset code</button>'+
    '<button class="btn btn-ghost" onclick="parSetActive(\''+escapeHtml(p.id)+'\','+(p.active?'false':'true')+')">'+(p.active?'Deactivate account':'Activate account')+'</button><button class="btn btn-ghost" onclick="closeModal()">Close</button></div>', { wide:true });
  PAR.pick = []; parRenderPicker();
}
function parPickerHtmlSingle(){ return parPickerHtml() + '<button class="btn btn-sm btn-secondary" id="po-link" onclick="parDoLink()" style="margin-top:8px">Link selected child</button>'; }
function parDoLink(){
  var id = PAR.openId, msg = el("po-msg");
  if (PAR.pick.length !== 1){ msg.textContent = "Select exactly one child to link."; return; }
  el("po-link").disabled = true;
  parPost({ action:"parent-link", accountId: id, studentId: PAR.pick[0] }).then(function(res){
    if (res.ok){ toast("Child linked.", "success"); PAR.list = null; closeModal(); renderApp(); }
    else { el("po-link").disabled = false; msg.textContent = res.error || "Could not link the child."; }
  });
}
function parUnlink(accountId, studentId){
  parPost({ action:"parent-unlink", accountId: accountId, studentId: studentId }).then(function(res){
    if (res.ok){ toast("Child removed from this parent. They can no longer see that child.", "success"); PAR.list = null; closeModal(); renderApp(); } else feesFail(res);
  });
}
function parSetSmsConsent(accountId, smsOptIn){
  if(!window.confirm(smsOptIn?"Confirm that this parent has agreed to receive SMS messages?":"Disable SMS messages for this parent?"))return;
  parPost({action:"parent-sms-consent",accountId:accountId,smsOptIn:!!smsOptIn}).then(function(r){if(r.ok){PAR.list=null;closeModal();renderApp();toast(smsOptIn?"SMS consent enabled.":"SMS consent disabled.");}else feesFail(r);});
}
function parSetActive(accountId, active){
  parPost({ action:"parent-active", accountId: accountId, active: active }).then(function(res){
    if (res.ok){ toast(active ? "Account activated." : "Account deactivated. The parent is signed out everywhere.", "success"); PAR.list = null; closeModal(); renderApp(); } else feesFail(res);
  });
}
function parReset(accountId){
  var p = parFind(accountId);
  parPost({ action:"parent-reset-code", accountId: accountId }).then(function(res){
    if (!res.ok){ feesFail(res); return; }
    parSecretModal("One-time reset code", p ? p.name : "", [["Username", res.username || ""], ["Reset code", res.code]],
      "Give this code to the parent. On the sign-in page they choose 'I forgot my password', enter their username, this code and a new password. It works once and expires in " + res.expiresInHours + " hours. It is shown only now.");
  });
}

/* ---------------- announcements ---------------- */
function renderParAnnounce(){
  assertPermission(parCanAnnounce(), "You cannot send announcements.");
  var u = state.currentUser, whole = ["SUPER_ADMIN","ADMIN","PRINCIPAL"].indexOf(u.role) > -1;
  var arms = u.role === "TEACHER" ? state.classArms.filter(function(c){ return myFormClassArmIds(u.id).indexOf(c.id) > -1; }) : state.classArms.filter(function(c){ return c.active !== false; });
  var audiences = (whole ? [["PARENTS","All parents"]] : []).concat([["CLASS", whole ? "Parents of one class" : "Parents of my class"]]);
  return '<div class="card"><h3>New announcement</h3><div class="form-grid"><div><label class="field-label">Send to *</label><select class="field-input" id="an-aud" onchange="parAudChanged()">'+feesOptions(audiences, audiences[0][0])+'</select></div>'+
    '<div id="an-class-wrap" style="display:'+(audiences[0][0]==="CLASS"?'block':'none')+'"><label class="field-label">Class *</label><select class="field-input" id="an-class">'+feesOptions(arms.map(function(c){ return [c.id,c.name]; }), arms.length?arms[0].id:"")+'</select></div></div>'+
    '<label class="field-label">Title *</label><input class="field-input" id="an-title" maxlength="120" placeholder="e.g. Resumption date"/>'+
    '<label class="field-label">Message *</label><textarea class="field-input" id="an-body" rows="5" maxlength="2000" placeholder="Write your message to parents"></textarea>'+
    '<p class="muted" id="an-msg" style="color:#8E2A3B"></p><button class="btn btn-primary" id="an-go" onclick="parSendAnnouncement()">Send announcement</button>'+
    (whole ? '<label class="form-check"><input type="checkbox" id="an-sms"/> Also send SMS to parents who have opted in (Termii charges may apply)</label>' : '')+
    '<p class="muted" style="margin-top:10px">Parents receive an in-portal alert. SMS goes only to parents who have opted in and have a valid phone number.</p></div>';
}
function parAudChanged(){ el("an-class-wrap").style.display = el("an-aud").value === "CLASS" ? "block" : "none"; }
function parSendAnnouncement(){
  var aud = el("an-aud").value, title = el("an-title").value.trim(), body = el("an-body").value.trim(), msg = el("an-msg");
  if (!title || !body){ msg.textContent = "Write a title and a message."; return; }
  if (aud === "CLASS" && !el("an-class").value){ msg.textContent = "Choose a class."; return; }
  el("an-go").disabled = true;
  parPost({ action:"announcement-post", audience: aud, classArmId: aud === "CLASS" ? el("an-class").value : undefined, title: title, body: body, sendSms: !!(el("an-sms")&&el("an-sms").checked) }).then(function(res){
    el("an-go").disabled = false;
    if (res.ok){ el("an-title").value = ""; el("an-body").value = ""; if(el("an-sms"))el("an-sms").checked=false; msg.textContent = ""; var sm=res.sms?(" SMS: "+res.sms.sent+" sent, "+res.sms.failed+" failed."):""; toast("Sent. " + res.notified + " parent account(s) were alerted."+sm, res.sms&&res.sms.failed?"warn":"success"); }
    else msg.textContent = res.error || "Could not send the announcement.";
  });
}
/* ==========================================================================
   33 - TERM ARCHIVES
   Immutable historical term snapshots; records stay out of the active state.
   ========================================================================== */
var _termArchiveRows = [];
var _termArchivesLoaded = false;

function renderTermArchivesPanel(){
  var currentSessionIndex = (state.sessions || []).findIndex(function(x){return x.id===state.currentSessionId;});
  var currentTerm = byId(state.terms, state.currentTermId);
  var options = (state.terms || []).filter(function(t){
    var sessionIndex = (state.sessions || []).findIndex(function(x){return x.id===t.sessionId;});
    return sessionIndex < currentSessionIndex ||
      (t.sessionId===state.currentSessionId && currentTerm && t.order < currentTerm.order);
  }).map(function(t){
    var s = byId(state.sessions, t.sessionId);
    return '<option value="'+escapeHtml(t.sessionId+'::'+t.id)+'">'+escapeHtml((s?s.name:"")+' — '+t.name)+'</option>';
  }).join("");
  setTimeout(loadTermArchives, 0);
  return '<div class="card archive-panel" id="term-archives-panel">'+
    '<div class="card-header"><div><h3>Completed Term Archives</h3><p class="muted small">Store a verified, read-only copy before removing old term data from the active workspace.</p></div></div>'+
    '<div class="inline-add inline-add-wrap">'+
      '<select class="field-input" id="archive-term-select"><option value="">Choose a completed term</option>'+options+'</select>'+
      '<button class="btn btn-primary btn-sm" id="archive-term-btn" onclick="archiveSelectedTerm()">Create Archive</button>'+
    '</div>'+
    '<div id="term-archive-list"><div class="empty-inline">Loading archive history…</div></div>'+
  '</div>';
}

function loadTermArchives(){
  var host = el("term-archive-list");
  if (!host || _termArchivesLoaded) return;
  _termArchivesLoaded = true;
  apiCall("/term-archives", { method:"GET" }).then(function(r){
    if (!r.ok){ host.innerHTML = '<div class="empty-inline">Archive history is not available yet. '+escapeHtml(r.error||"")+'</div>'; return; }
    _termArchiveRows = r.archives || [];
    renderTermArchiveList();
  });
}
function renderTermArchiveList(){
  var host = el("term-archive-list"); if (!host) return;
  if (!_termArchiveRows.length){ host.innerHTML = '<div class="empty-inline">No terms have been archived yet.</div>'; return; }
  host.innerHTML = '<div class="table-wrap"><table class="data-table"><thead><tr><th>Session</th><th>Term</th><th>Archived</th><th>Records</th><th>Status</th></tr></thead><tbody>'+
    _termArchiveRows.map(function(a){
      var c = a.record_counts || {};
      var count = Number(c.scores||0)+Number(c.attendanceRegisters||0)+Number(c.invoices||0);
      return '<tr><td>'+escapeHtml(a.session_name)+'</td><td>'+escapeHtml(a.term_name)+'</td>'+
        '<td>'+escapeHtml(new Date(a.archived_at).toLocaleDateString())+'</td>'+
        '<td>'+count+' key records</td><td>'+(a.restored?'<span class="status-badge status-active">Restored · editable</span>':'<span class="status-badge status-inactive">Read-only</span>')+
        ' <button class="btn btn-sm btn-secondary" onclick="viewArchivedClassResults(\''+a.id+'\')">View results</button>'+
        (a.restored?'':' <button class="btn btn-sm btn-primary" onclick="restoreTermArchive(\''+a.id+'\')">Restore / Reopen</button>')+
        ' <button class="btn btn-sm btn-secondary" onclick="printArchivedClass(\''+a.id+'\')">Print PDF</button></td></tr>';
    }).join("")+'</tbody></table></div>';
}

function restoreTermArchive(archiveId){
  if (!window.confirm("Restore this completed term to the active school records? Its scores and related academic records will become editable again. The original archive snapshot will remain preserved.")) return;
  apiCall("/term-archives", {method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"restore",archiveId:archiveId})}).then(function(r){
    if (!r.ok){ toast(r.error || "The term could not be restored.", "error"); return; }
    toast("Term restored. Its results are editable again.");
    apiGetState(-1).then(function(sync){
      if (sync && sync.ok && sync.state) state = Object.assign({}, state, sync.state);
      _termArchivesLoaded = false;
      renderApp();
    });
  });
}

function archiveSelectedTerm(){
  var select = el("archive-term-select");
  if (!select || !select.value){ toast("Choose a completed term first.", "error"); return; }
  var parts = select.value.split("::");
  var sessionId = parts[0], termId = parts[1];
  var term = byId(state.terms, termId);
  if (!term || term.sessionId !== sessionId){ toast("That term could not be found.", "error"); return; }
  if (!window.confirm("Create a permanent read-only archive for "+sessionName(sessionId)+" — "+term.name+"? This will remove its academic records from the active workspace. Student profiles and financial history will be preserved.")) return;
  var button = el("archive-term-btn"); if (button){ button.disabled = true; button.textContent = "Archiving…"; }
  apiCall("/term-archives", { method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({sessionId:sessionId,termId:termId}) }).then(function(r){
    if (!r.ok){ toast(r.error || "Archive failed.", "error"); return; }
    toast("Term archived safely. Historical data is now read-only.");
    apiGetState(-1).then(function(sync){
      if (sync && sync.ok && sync.state){ state = Object.assign({}, state, sync.state); }
      _termArchivesLoaded = false;
      renderApp();
    });
  }).finally(function(){ if (button){ button.disabled = false; button.textContent = "Create Archive"; } });
}



/* Read-only historical report cards, generated from the checksum-verified
   archive snapshot without writing any historical data back to school_state. */
function viewArchivedClassResults(archiveId){
  var win=window.open("about:blank","_blank");
  if(!win){toast("Allow pop-ups to view archived results.","warn");return;}
  win.document.write("<!doctype html><html><head><title>Loading archived results</title></head><body style='font-family:system-ui;padding:24px'>Loading verified archived results…</body></html>");
  apiCall("/term-archives?id="+encodeURIComponent(archiveId)+"&summary=1",{method:"GET"}).then(function(summary){
    if(!summary.ok)throw new Error(summary.error||"Could not open this archive.");
    var classes=summary.classes||[];
    if(!classes.length)throw new Error("No scored classes were found in this archive.");
    var picked=window.prompt("Enter the exact class name to view:\\n"+classes.map(function(c){return c.name;}).join("\\n"),classes[0].name);
    if(!picked){win.close();return;}
    var ca=classes.find(function(c){return c.name.toLowerCase()===picked.trim().toLowerCase();});
    if(!ca)throw new Error("Class name not found in this archive.");
    return apiCall("/term-archives?id="+encodeURIComponent(archiveId)+"&classArmId="+encodeURIComponent(ca.id),{method:"GET"}).then(function(r){
      if(!r.ok||!r.snapshot)throw new Error(r.error||"Could not load archived class records.");
      var snap=r.snapshot,refs=snap.referenceData||{},academic=snap.academic||{},oldState=state;
      try{
        state=Object.assign({},oldState,refs,academic,{
          sessions:(oldState.sessions||[]).concat([snap.session]).filter(function(x,i,a){return a.findIndex(function(y){return y.id===x.id;})===i;}),
          terms:(oldState.terms||[]).concat([snap.term]).filter(function(x,i,a){return a.findIndex(function(y){return y.id===x.id;})===i;}),
          currentSessionId:snap.session.id,currentTermId:snap.term.id
        });
        var students=(refs.students||[]).filter(function(stu){return stu.classArmId===ca.id||(academic.scores||[]).some(function(sc){return sc.studentId===stu.id;});});
        if(!students.length)throw new Error("No students were found in this archived class.");
        var html=students.map(function(stu){return generateReportCardHtml(stu.id,ca.id,snap.session.id,snap.term.id);}).join("");
        win.document.open();
        win.document.write("<!doctype html><html><head><meta charset='utf-8'><meta name='viewport' content='width=device-width,initial-scale=1'><title>"+escapeHtml(ca.name)+" — "+escapeHtml(snap.term.name)+" archived results</title><link rel='stylesheet' href='/styles.css'><style>body{background:#fff;padding:18px}.archive-view-toolbar{position:sticky;top:0;z-index:20;padding:12px;background:#071630;color:#fff;border-radius:10px;margin-bottom:16px;display:flex;justify-content:space-between;gap:12px;align-items:center}.archive-view-toolbar button{padding:9px 14px;border:0;border-radius:8px;background:#D5B05C;color:#071630;font-weight:800}@media print{.archive-view-toolbar{display:none}body{padding:0}}</style></head><body><div class='archive-view-toolbar'><span>"+escapeHtml(snap.session.name)+" · "+escapeHtml(snap.term.name)+" · "+escapeHtml(ca.name)+" · Read-only</span><button onclick='window.print()'>Print / Save PDF</button></div>"+html+"</body></html>");
        win.document.close();
      }finally{state=oldState;}
    });
  }).catch(function(e){try{win.close();}catch(_){}toast(e.message||"Could not display archived results.","error");});
}

function printArchivedClass(archiveId){
  apiCall("/term-archives?id="+encodeURIComponent(archiveId)+"&summary=1", {method:"GET"}).then(function(summary){
    if (!summary.ok){ toast(summary.error || "Could not open this archive.", "error"); return; }
    var classes = summary.classes || [];
    if (!classes.length){ toast("No scored classes were found in this archive.", "error"); return; }
    var picked = window.prompt("Enter the exact class name to print:\\n"+classes.map(function(c){return c.name;}).join("\\n"), classes[0].name);
    if (!picked) return;
    var ca = classes.find(function(c){return c.name.toLowerCase()===picked.trim().toLowerCase();});
    if (!ca){ toast("Class name not found in this archive.", "error"); return; }
    toast("Loading only "+ca.name+" archive records…");
    return apiCall("/term-archives?id="+encodeURIComponent(archiveId)+"&classArmId="+encodeURIComponent(ca.id), {method:"GET"}).then(function(r){
      if (!r.ok || !r.snapshot){ toast(r.error || "Could not load this class archive.", "error"); return; }
      var snap = r.snapshot;
      var refs = snap.referenceData || {};
      var academic = snap.academic || {};
      var oldState = state;
      var merged = Object.assign({}, oldState, refs, academic, {
        sessions: (oldState.sessions || []).concat([snap.session]).filter(function(x,i,a){return a.findIndex(function(y){return y.id===x.id;})===i;}),
        terms: (oldState.terms || []).concat([snap.term]).filter(function(x,i,a){return a.findIndex(function(y){return y.id===x.id;})===i;}),
        currentSessionId: snap.session.id,
        currentTermId: snap.term.id
      });
      try {
        state = merged;
        var students = refs.students || [];
        var studentName = window.prompt("Enter a student name for one report card, or leave blank to print the whole class:", "");
        if (studentName === null) return;
        if (studentName.trim()) students = students.filter(function(stu){return String(stu.name||"").toLowerCase()===studentName.trim().toLowerCase();});
        if (!students.length){ toast("No matching student was found in this class.", "error"); return; }
        var html = students.map(function(stu){return generateReportCardHtml(stu.id, ca.id, snap.session.id, snap.term.id);}).join("");
        var printArea = el("print-area");
        printArea.innerHTML = html;
        fitInPrintArea(printArea);
        toast("Use Print and choose Save as PDF.");
        setTimeout(function(){ window.print(); }, 250);
      } catch(e) {
        console.error("archive report rendering failed", e);
        toast("Could not prepare the archived report cards.", "error");
      } finally {
        state = oldState;
      }
    });
  });
}
/* Slice 6 — timetable staff view. Server is authoritative for all access and validation. */
var _ttData = null, _ttLoading = false, _ttEditingId = null, _ttError = "";
var _ttViewMode="form", _ttClassFilter="";
function timetableFormClassIds(){
  var user=state.currentUser||{};
  return Array.from(new Set((state.formTeacherAssignments||[]).filter(function(a){return a&&a.active&&a.teacherId===user.id&&a.classArmId&&(!a.sessionId||a.sessionId===state.currentSessionId);}).map(function(a){return a.classArmId;})));
}
function timetableVisibleSlots(){
  var user=state.currentUser||{}, slots=(_ttData&&_ttData.slots)||[];
  if(user.role==="TEACHER"){
    var formIds=timetableFormClassIds();
    if(_ttViewMode==="subject") return slots.filter(function(s){return s.teacherId===user.id;});
    if(formIds.length) return slots.filter(function(s){return formIds.indexOf(s.classArmId)>-1;});
    return slots.filter(function(s){return s.teacherId===user.id;});
  }
  if(_ttClassFilter) return slots.filter(function(s){return s.classArmId===_ttClassFilter;});
  return slots;
}
function setTimetableViewMode(mode){_ttViewMode=mode;renderApp();}
function setTimetableClassFilter(id){_ttClassFilter=id||"";renderApp();}
function renderTimetableView(){
  if (!_ttData && !_ttLoading && !_ttError) loadTimetable();
  if (_ttLoading) return '<div class="page-header"><h2>Timetable</h2><p>Published teaching schedule</p></div><div class="card" role="status" aria-busy="true"><div class="card-header"><h3>Loading timetable</h3></div><div class="lb-skeleton-list"><span class="lb-skeleton lb-skeleton-line"></span><span class="lb-skeleton lb-skeleton-line"></span><span class="lb-skeleton lb-skeleton-line"></span><span class="lb-skeleton lb-skeleton-line"></span></div><span class="sr-only">Loading published timetable</span></div>';
  if (_ttError) return '<div class="page-header"><h2>Timetable</h2><p>Published teaching schedule</p></div><div class="empty-state lb-error-state" role="alert"><h3>Unable to load the timetable</h3><p>'+escapeHtml(_ttError)+'</p><button class="btn btn-secondary" type="button" onclick="retryTimetableLoad()">Try again</button></div>';
  var v=_ttData&&_ttData.version, allSlots=(_ttData&&_ttData.slots)||[], slots=timetableVisibleSlots();
  var days=["","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"];
  var rows=slots.map(function(s){
    var cl=byId(state.classArms,s.classArmId)||{},sub=byId(state.subjects,s.subjectId)||{},teacher=byId(state.users,s.teacherId)||{};
    return '<tr><td>'+escapeHtml(days[s.dayOfWeek]||"")+'</td><td>'+s.periodNo+'</td><td>'+escapeHtml(s.startsAt)+'–'+escapeHtml(s.endsAt)+'</td><td>'+escapeHtml(cl.name||"")+'</td><td>'+escapeHtml(sub.name||"")+'</td><td>'+escapeHtml(teacher.name||"")+'</td><td>'+escapeHtml(s.room||"")+'</td></tr>';
  }).join("");
  var user=state.currentUser||{}, formIds=user.role==="TEACHER"?timetableFormClassIds():[];
  var manager=user&&["SUPER_ADMIN","ADMIN"].indexOf(user.role)>-1;
  var canEdit=manager||(user.role==="TEACHER"&&formIds.length>0);
  var subjectCount=user.role==="TEACHER"?allSlots.filter(function(s){return s.teacherId===user.id;}).length:0;
  var controls="";
  if(user.role==="TEACHER"){
    if(formIds.length&&subjectCount) controls='<div class="tt-view-switch"><button type="button" class="btn '+(_ttViewMode==="form"?"btn-primary":"btn-secondary")+'" onclick="setTimetableViewMode(\'form\')">My class timetable</button><button type="button" class="btn '+(_ttViewMode==="subject"?"btn-primary":"btn-secondary")+'" onclick="setTimetableViewMode(\'subject\')">My subject timetable</button></div>';
    else controls='<p class="muted small">'+(formIds.length?"Showing the class timetable assigned to you.":"Showing your subject teaching periods.")+'</p>';
  }else if(allSlots.length){
    controls='<label class="tt-class-filter">Filter by class<select class="field-input" onchange="setTimetableClassFilter(this.value)"><option value="">All classes — whole-school timetable</option>'+timetableOptions(state.classArms).replace(/value="([^"]+)"/g,function(m,id){return 'value="'+id+'"'+(id===_ttClassFilter?' selected':'');})+'</select></label>';
  }
  return '<div class="page-header"><h2>Timetable</h2><p>'+(manager?"Whole-school published timetable. Filter by class when needed.":user.role==="TEACHER"?"Your timetable is filtered to your Form Teacher class or assigned teaching periods.":"Published teaching schedule.")+'</p></div>'+
    controls+(v&&slots.length?'<button class="btn btn-secondary" type="button" onclick="printTimetable()">Print / Save as PDF</button>':'')+
    '<div class="card"><div class="card-header"><h3>'+(v?escapeHtml(v.title||"Published timetable"):"Published timetable")+'</h3><span class="status-badge '+(v?'status-active':'status-inactive')+'">'+(v?'Published':'Not published')+'</span></div>'+
    (rows?'<div class="table-wrap"><table class="data-table"><thead><tr><th>Day</th><th>Period</th><th>Time</th><th>Class</th><th>Subject</th><th>Teacher</th><th>Room</th></tr></thead><tbody>'+rows+'</tbody></table></div>':'<div class="empty-state"><h3>'+(allSlots.length?"No periods match this timetable view":"No published timetable yet")+'</h3><p>'+(allSlots.length?"Choose another timetable view or class filter.":"Your school timetable will appear here after an administrator publishes it.")+'</p></div>')+'</div>'+
    (canEdit?renderTimetableManager():'');
}
function loadTimetable(){
  _ttLoading=true;_ttError="";
  fetch("/.netlify/functions/timetable",{credentials:"same-origin"}).then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(j.error||"Could not load timetable.");return j;});})
  .then(function(j){_ttData=j;}).catch(function(e){console.warn("Timetable request failed:",e);_ttData=null;_ttError="Check your connection and try again. If the problem continues, contact your school administrator.";})
  .finally(function(){_ttLoading=false;if(state&&state.view==="timetable")renderApp();});
}
function retryTimetableLoad(){
  _ttData=null;_ttError="";_ttLoading=false;
  loadTimetable();
  if(state&&state.view==="timetable")renderApp();
}

function beginPublishedTimetableEdit(){
  if(!window.confirm("Create a new draft from the current published timetable, or a blank draft if none exists? The published version remains unchanged until the reviewed draft is published."))return;
  fetch("/.netlify/functions/timetable",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"edit-published"})})
    .then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(j.error||"Could not start a timetable revision.");return j;});})
    .then(function(j){
      _ttEditingId=j.versionId;
      return fetch("/.netlify/functions/timetable?action=draft&id="+encodeURIComponent(j.versionId),{credentials:"same-origin"})
        .then(function(r){return r.json().then(function(d){if(!r.ok)throw new Error(d.error||"Could not load the new draft.");return d;});});
    })
    .then(function(d){
      _ttBuilderSavedSlots=d.slots||[];
      var picker=document.getElementById("tt-builder-class"),user=state.currentUser||{};
      if(picker&&user.role==="TEACHER"){var ids=timetableFormClassIds();picker.value=ids[0]||"";}
      else if(picker&&state.classArms&&state.classArms.length)picker.value=state.classArms[0].id;
      if(picker)renderTimetableClassBuilder();
      var title=document.getElementById("tt-title");if(title)title.value=d.draft.title||"School timetable";
      var heading=document.getElementById("tt-editor-heading");if(heading)heading.textContent="Edit timetable revision";
      toast("A draft is ready. Edit your assigned class periods, then publish the reviewed whole-school timetable.");
      loadTimetableDrafts();
    })
    .catch(function(e){toast(e.message||"Could not start timetable editing.","error");});
}

function loadTimetableDrafts(){
  fetch("/.netlify/functions/timetable?action=drafts",{credentials:"same-origin"}).then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(j.error||"Could not load drafts.");return j;});})
  .then(function(j){var el=document.getElementById("tt-drafts");if(!el)return;el.innerHTML=(j.drafts||[]).map(function(d){return '<div class="list-row"><strong>'+escapeHtml(d.title)+'</strong><span>'+d.slots+' periods</span><button class="btn btn-secondary btn-sm" onclick="editTimetableDraft(&quot;'+escapeHtml(d.id)+'&quot;)">Edit</button> <button class="btn btn-primary btn-sm" onclick="publishTimetableDraft(&quot;'+escapeHtml(d.id)+'&quot;)">Publish</button></div>';}).join("")||'<p class="muted">No draft timetables.</p>';})
  .catch(function(e){toast(e.message||"Could not load drafts.","error");});
}
function loadTimetableVersions(){
  fetch("/.netlify/functions/timetable?action=versions",{credentials:"same-origin"}).then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(j.error||"Could not load versions.");return j;});})
  .then(function(j){var el=document.getElementById("tt-versions");if(!el)return;var list=j.versions||[],canRestore=(state.currentUser||{}).role!=="TEACHER";
    el.innerHTML=list.length?list.map(function(v){return '<div class="list-row"><strong>'+escapeHtml(v.title||"School timetable")+'</strong><span>'+escapeHtml(v.status)+' · '+v.slots+' periods'+(v.published_at?' · published '+escapeHtml(String(v.published_at).slice(0,10)):'')+'</span>'+(canRestore?'<button class="btn btn-secondary btn-sm" onclick="restoreTimetableVersion(&quot;'+escapeHtml(v.id)+'&quot;)">Restore as new draft</button>':'<span class="muted small">History only</span>')+'</div>';}).join(""):'<p class="muted">No published versions yet.</p>';})
  .catch(function(e){toast(e.message||"Could not load versions.","error");});
}
function restoreTimetableVersion(id){
  if(!window.confirm("Copy this version into a new draft? The published timetable is not changed until you publish the draft."))return;
  fetch("/.netlify/functions/timetable",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"restore-version",versionId:id})})
  .then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(j.error||"Restore failed.");return j;});})
  .then(function(){toast("Restored as a new draft. Review it, then publish when ready.");loadTimetableDrafts();})
  .catch(function(e){toast(e.message||"Could not restore this version.","error");});
}
function publishTimetableDraft(id){
  if(!window.confirm("Publish this timetable? Published versions cannot be edited."))return;
  fetch("/.netlify/functions/timetable",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"publish",versionId:id})})
  .then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(j.error||"Publish failed.");return j;});})
  .then(function(){toast("Timetable published.");_ttData=null;loadTimetable();})
  .catch(function(e){toast(e.message||"Could not publish timetable.","error");});
}


/* Manager-only timetable draft editor. The server revalidates every selected
   class, subject, teacher assignment and clash before storing the draft. */
function timetableEditableClassArms(){
  var user=state.currentUser||{};
  if(user.role==="TEACHER"){
    var ids=timetableFormClassIds();
    return (state.classArms||[]).filter(function(c){return ids.indexOf(c.id)>-1;});
  }
  return state.classArms||[];
}
function renderTimetableManager(){
  setTimeout(function(){if(document.getElementById("tt-builder-grid"))renderTimetableClassBuilder();},0);
  return '<div class="tt-manager-stack">'+
    '<div class="card tt-guided-builder"><div class="card-header"><div><h3>Build timetable class by class</h3><p class="muted small">Choose one class, fill its weekly periods, save it, then move to the next class. Your saved classes stay together in one draft.</p></div></div>'+
    '<div class="form-actions"><button type="button" class="btn btn-primary" onclick="beginPublishedTimetableEdit()">Edit published timetable</button></div>'+
    '<label>Class<select id="tt-builder-class" class="field-input" onchange="renderTimetableClassBuilder()"><option value="">Choose a class</option>'+timetableOptions(timetableEditableClassArms())+'</select></label>'+
    '<div class="tt-builder-summary" id="tt-builder-summary" aria-live="polite">Choose a class to begin.</div>'+
    '<div id="tt-builder-grid"></div>'+
    '<div class="form-actions"><button type="button" class="btn btn-primary" onclick="saveTimetableClass()">Save this class to draft</button><button type="button" class="btn btn-secondary" onclick="loadTimetableDrafts()">Refresh saved drafts</button></div>'+
    '<p class="muted small">Monday–Thursday have 8 periods; Friday has 6. Start and end times can be adjusted for your school day. Unassigned periods may be left blank.</p></div>'+
    '<div class="card"><div class="card-header"><h3>Timetable drafts</h3><button class="btn btn-ghost btn-sm" onclick="loadTimetableDrafts()">Refresh drafts</button></div><div id="tt-drafts"><p class="muted">Save at least one class to create a draft.</p></div></div>'+
    '<div class="card"><div class="card-header"><h3>Previous timetable versions</h3><button class="btn btn-ghost btn-sm" onclick="loadTimetableVersions()">Load versions</button></div><div id="tt-versions"><p class="muted">Published versions stay unchanged. Restoring one copies it into a new draft for review.</p></div></div>'+
    '<details class="card tt-advanced-editor" ontoggle="if(this.open)loadAdvancedTimetableEditor()"><summary>Advanced manual timetable editor</summary><div class="card-header"><h3 id="tt-editor-heading">Manual period editor</h3><span class="muted">For individual period adjustments</span></div>'+
    '<label>Timetable title<input id="tt-title" class="form-control" maxlength="100" value="School timetable"></label><div id="tt-editor-rows"></div>'+
    '<div class="form-actions"><button class="btn btn-secondary" onclick="addTimetableEditorRow()">Add period</button><button class="btn btn-primary" onclick="saveTimetableDraft()">Save complete draft</button></div></details></div>';
}
var _ttBuilderSavedSlots=[], _ttBuilderSaving=false, _ttAdvancedLoadedForId="";
function loadAdvancedTimetableEditor(){
  var root=document.getElementById("tt-editor-rows");if(!root||root.children.length)return;
  _ttBuilderSavedSlots.forEach(function(slot){addTimetableEditorRow(slot);});
  if(!_ttBuilderSavedSlots.length)addTimetableEditorRow();
  _ttAdvancedLoadedForId=_ttEditingId||"new";
}

var TT_BUILDER_DAYS=[{day:1,name:"Monday",periods:8},{day:2,name:"Tuesday",periods:8},{day:3,name:"Wednesday",periods:8},{day:4,name:"Thursday",periods:8},{day:5,name:"Friday",periods:6}];
function timetableBuilderDefaultTime(period){
  var start=8*60+(period-1)*40,end=start+40;
  function fmt(n){return String(Math.floor(n/60)).padStart(2,"0")+":"+String(n%60).padStart(2,"0");}
  return {start:fmt(start),end:fmt(end)};
}
function timetableBuilderSubjectOptions(classId,selected){
  var assigned=(state.teacherAssignments||[]).filter(function(a){return a&&a.active&&a.classArmId===classId&&a.subjectId&&(!a.sessionId||a.sessionId===state.currentSessionId)&&(!a.termId||a.termId===state.currentTermId);});
  var ids=Array.from(new Set(assigned.map(function(a){return a.subjectId;})));
  var subjects=(state.subjects||[]).filter(function(s){return ids.indexOf(s.id)>-1;});
  if(!assigned.length) subjects=state.subjects||[];
  return '<option value="">Free period / choose subject</option>'+subjects.map(function(s){return '<option value="'+escapeHtml(s.id)+'"'+(s.id===selected?' selected':'')+'>'+escapeHtml(s.name||s.id)+'</option>';}).join("");
}
function timetableBuilderTeacherOptions(classId,subjectId,selected){
  var assigned=(state.teacherAssignments||[]).filter(function(a){return a&&a.active&&a.classArmId===classId&&a.subjectId===subjectId&&a.teacherId&&(!a.sessionId||a.sessionId===state.currentSessionId)&&(!a.termId||a.termId===state.currentTermId);});
  var ids=Array.from(new Set(assigned.map(function(a){return a.teacherId;})));
  var teachers=(state.users||[]).filter(function(u){return u.active&&u.role==="TEACHER"&&ids.indexOf(u.id)>-1;});
  if(!assigned.length&&!(state.teacherAssignments||[]).length) teachers=(state.users||[]).filter(function(u){return u.active&&u.role==="TEACHER";});
  return '<option value="">Choose teacher</option>'+teachers.map(function(t){return '<option value="'+escapeHtml(t.id)+'"'+(t.id===selected?' selected':'')+'>'+escapeHtml(t.name||t.username||t.id)+'</option>';}).join("");
}
function renderTimetableClassBuilder(){
  var classSelect=document.getElementById("tt-builder-class"),root=document.getElementById("tt-builder-grid");
  if(!classSelect||!root)return;
  var classId=classSelect.value;
  if(!classId){root.innerHTML='<p class="empty-inline">Choose a class to display its 38 weekly period slots.</p>';return;}
  var existing=_ttBuilderSavedSlots.filter(function(s){return s.classArmId===classId;});
  var lookup={};existing.forEach(function(s){lookup[s.dayOfWeek+":"+s.periodNo]=s;});
  var html='<div class="tt-builder-days">';
  TT_BUILDER_DAYS.forEach(function(day){
    html+='<section class="tt-builder-day"><h4>'+day.name+' <span>'+day.periods+' periods</span></h4><div class="table-wrap tt-builder-scroll" tabindex="0" role="region" aria-label="Scrollable '+day.name+' timetable periods"><table class="data-table tt-builder-table"><thead><tr><th>Period</th><th>Time</th><th>Subject</th><th>Teacher</th><th>Room (optional)</th></tr></thead><tbody>';
    for(var p=1;p<=day.periods;p++){
      var key=day.day+":"+p,s=lookup[key]||{},time=timetableBuilderDefaultTime(p);
      html+='<tr data-ttb-row="'+key+'"><td><strong>'+p+'</strong></td><td><div class="tt-time-pair"><input aria-label="'+day.name+' period '+p+' start" type="time" data-ttb="start" value="'+escapeHtml(s.startsAt||time.start)+'"><input aria-label="'+day.name+' period '+p+' end" type="time" data-ttb="end" value="'+escapeHtml(s.endsAt||time.end)+'"></div></td>'+
        '<td><select data-ttb="subject" onchange="timetableBuilderSubjectChanged(this)">'+timetableBuilderSubjectOptions(classId,s.subjectId)+'</select></td>'+
        '<td><select data-ttb="teacher">'+timetableBuilderTeacherOptions(classId,s.subjectId,s.teacherId)+'</select></td>'+
        '<td><input type="text" maxlength="40" data-ttb="room" placeholder="Optional" value="'+escapeHtml(s.room||"")+'"><button type="button" class="btn btn-ghost btn-sm" onclick="clearTimetableBuilderPeriod(this)">Clear period</button></td></tr>';
    }
    html+='</tbody></table></div></section>';
  });
  html+='</div>';
  root.innerHTML=html;
  var summary=document.getElementById("tt-builder-summary");
  if(summary)summary.textContent=existing.length+" periods already saved for this class. Fill or adjust the periods, then save this class.";
}
function clearTimetableBuilderPeriod(button){
  var row=button&&button.closest?button.closest("[data-ttb-row]"):null;
  if(!row)return;
  ["subject","teacher","room"].forEach(function(key){var field=row.querySelector('[data-ttb="'+key+'"]');if(field)field.value="";});
  row.classList.remove("tt-row-invalid");
}
function timetableBuilderSubjectChanged(select){
  var row=select.closest("tr"),classSelect=document.getElementById("tt-builder-class");
  if(!row||!classSelect)return;
  var teacher=row.querySelector('[data-ttb="teacher"]'),previous=teacher?teacher.value:"";
  if(teacher)teacher.innerHTML=timetableBuilderTeacherOptions(classSelect.value,select.value,previous);
}
function saveTimetableClass(){
  if(_ttBuilderSaving)return;
  var classSelect=document.getElementById("tt-builder-class"),root=document.getElementById("tt-builder-grid");
  var classId=classSelect&&classSelect.value;
  if(!classId||!root){toast("Choose a class first.","warn");return;}
  var slots=[],invalid=false;
  Array.prototype.forEach.call(root.querySelectorAll("[data-ttb-row]"),function(row){
    var key=row.getAttribute("data-ttb-row").split(":"),day=Number(key[0]),period=Number(key[1]);
    function val(k){var x=row.querySelector('[data-ttb="'+k+'"]');return x?x.value.trim():"";}
    var subjectId=val("subject"),teacherId=val("teacher");
    if(!subjectId&&!teacherId)return;
    var start=val("start"),end=val("end"),errors=[];
    if(!subjectId)errors.push("Choose a subject.");
    if(!teacherId)errors.push("Choose a teacher.");
    if(!start||!end||end<=start)errors.push("Check the period time.");
    row.classList.toggle("tt-row-invalid",errors.length>0);
    if(errors.length){invalid=true;return;}
    slots.push({dayOfWeek:day,periodNo:period,startsAt:start,endsAt:end,classArmId:classId,subjectId:subjectId,teacherId:teacherId,room:val("room")});
  });
  if(invalid){toast("Complete the subject, teacher and valid times for each period you started.","warn");return;}
  var allSlots=_ttBuilderSavedSlots.filter(function(s){return s.classArmId!==classId;}).concat(slots);
  if(!slots.length&&!allSlots.length){toast("The draft must contain at least one timetable period.","warn");return;}
  if(allSlots.length>1000){toast("The draft exceeds the supported timetable size.","error");return;}
  _ttBuilderSaving=true;
  var buttons=document.querySelectorAll(".tt-guided-builder button");
  Array.prototype.forEach.call(buttons,function(b){if(b.textContent.indexOf("Save this class")===0){b.disabled=true;b.textContent="Saving class…";}});
  fetch("/.netlify/functions/timetable",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"save-draft",versionId:_ttEditingId||undefined,title:(document.getElementById("tt-title")||{}).value||"School timetable",slots:allSlots})})
  .then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(j.error||"Could not save class timetable.");return j;});})
  .then(function(j){_ttEditingId=j.versionId;_ttBuilderSavedSlots=allSlots;var summary=document.getElementById("tt-builder-summary");if(summary)summary.textContent="Saved "+slots.length+" periods for "+(byId(state.classArms,classId)||{}).name+". "+allSlots.length+" periods now in this draft.";toast("Class timetable saved to draft.");loadTimetableDrafts();})
  .catch(function(e){toast(e.message||"Could not save class timetable.","error");})
  .finally(function(){_ttBuilderSaving=false;Array.prototype.forEach.call(buttons,function(b){if(b.textContent==="Saving class…"){b.disabled=false;b.textContent="Save this class to draft";}});});
}
function timetableOptions(items, label){
  return (items||[]).map(function(x){return '<option value="'+escapeHtml(x.id)+'">'+escapeHtml(x.name||x.fullName||x.username||x.id)+'</option>';}).join('');
}
var _ttDragRow=null;
function renumberTimetableGroup(day,classId){var root=document.getElementById("tt-editor-rows");if(!root)return;var n=1;Array.prototype.forEach.call(root.querySelectorAll(".tt-editor-row"),function(row){var d=row.querySelector('[data-tt="day"]').value,c=row.querySelector('[data-tt="class"]').value;if(d===day&&c===classId)row.querySelector('[data-tt="period"]').value=n++;});}
function ttMoveDraggedRow(target,clientY){
  if(!_ttDragRow||!target||target===_ttDragRow)return;
  var oldDay=_ttDragRow.querySelector('[data-tt="day"]').value,oldClass=_ttDragRow.querySelector('[data-tt="class"]').value;
  var newDay=target.querySelector('[data-tt="day"]').value,newClass=target.querySelector('[data-tt="class"]').value;
  var rect=target.getBoundingClientRect(),after=clientY>rect.top+rect.height/2;
  _ttDragRow.querySelector('[data-tt="day"]').value=newDay;
  _ttDragRow.querySelector('[data-tt="class"]').value=newClass;
  target.parentNode.insertBefore(_ttDragRow,after?target.nextSibling:target);
  renumberTimetableGroup(oldDay,oldClass);
  if(oldDay!==newDay||oldClass!==newClass)renumberTimetableGroup(newDay,newClass);
}
function ttPointerMove(e){
  if(!_ttDragRow)return;
  if(e.cancelable)e.preventDefault();
  var hit=document.elementFromPoint(e.clientX,e.clientY);
  var target=hit&&hit.closest?hit.closest(".tt-editor-row"):null;
  if(target)ttMoveDraggedRow(target,e.clientY);
}
function ttPointerEnd(){
  if(_ttDragRow){_ttDragRow.classList.remove("tt-dragging");_ttDragRow=null;}
  if(document.body)document.body.style.userSelect="";
}
var _ttPointerDragBound=false;
function addTimetableEditorRow(initial){
  var root=document.getElementById("tt-editor-rows");if(!root)return;
  var nextPeriod=1;
  Array.prototype.forEach.call(root.querySelectorAll('[data-tt="period"]'),function(field){var n=Number(field.value);if(Number.isFinite(n)&&n>=nextPeriod)nextPeriod=n+1;});
  var row=document.createElement("div");row.className="tt-editor-row card";row.draggable=true;row.setAttribute("aria-label","Timetable period. Drag the handle to reorder or move between day and class slots.");
  row.addEventListener("dragstart",function(e){_ttDragRow=row;row.classList.add("tt-dragging");if(e.dataTransfer){e.dataTransfer.effectAllowed="move";e.dataTransfer.setData("text/plain","timetable-period");}});
  row.addEventListener("dragend",function(){row.classList.remove("tt-dragging");_ttDragRow=null;});
  row.addEventListener("dragover",function(e){if(_ttDragRow&&_ttDragRow!==row)e.preventDefault();});
  row.addEventListener("drop",function(e){if(!_ttDragRow||_ttDragRow===row)return;e.preventDefault();ttMoveDraggedRow(row,e.clientY);});
  row.innerHTML='<div class="tt-drag-handle" title="Drag to reorder" aria-hidden="true">⠿ Drag to reorder</div><div class="form-grid">'+
    '<label>Day<select data-tt="day"><option value="1">Monday</option><option value="2">Tuesday</option><option value="3">Wednesday</option><option value="4">Thursday</option><option value="5">Friday</option><option value="6">Saturday</option><option value="7">Sunday</option></select></label>'+
    '<label>Period<input data-tt="period" type="number" min="1" max="20" value="'+(initial?escapeHtml(initial.periodNo):nextPeriod)+'"></label>'+
    '<label>Start<input data-tt="start" type="time" value="08:00"></label>'+
    '<label>End<input data-tt="end" type="time" value="08:40"></label>'+
    '<label>Class <span class="tt-required" aria-hidden="true">*</span><select data-tt="class" required><option value="">Select class</option>'+timetableOptions(timetableEditableClassArms())+'</select></label>'+
    '<label>Subject <span class="tt-required" aria-hidden="true">*</span><select data-tt="subject" required><option value="">Select subject</option>'+timetableOptions(state.subjects)+'</select></label>'+
    '<label>Teacher <span class="tt-required" aria-hidden="true">*</span><select data-tt="teacher" required><option value="">Select teacher</option>'+timetableOptions((state.users||[]).filter(function(u){return u.active&&u.role==="TEACHER";}))+'</select></label>'+
    '<label>Room <span class="muted">(Optional)</span><input data-tt="room" maxlength="40" placeholder="Optional"></label></div>'+
    '<div class="tt-row-error" role="alert" aria-live="polite"></div>'+
    '<button type="button" class="btn btn-ghost btn-sm" onclick="this.parentNode.remove()">Remove period</button>';
  var handle=row.querySelector(".tt-drag-handle");
  if(handle){
    handle.addEventListener("pointerdown",function(e){
      if(e.pointerType==="mouse"&&e.button!==0)return;
      e.preventDefault();_ttDragRow=row;row.classList.add("tt-dragging");document.body.style.userSelect="none";
      if(!_ttPointerDragBound){document.addEventListener("pointermove",ttPointerMove,{passive:false});document.addEventListener("pointerup",ttPointerEnd);document.addEventListener("pointercancel",ttPointerEnd);_ttPointerDragBound=true;}
    });
  }
  root.appendChild(row);
  if(initial){
    var values={day:initial.dayOfWeek,period:initial.periodNo,start:initial.startsAt,end:initial.endsAt,class:initial.classArmId,subject:initial.subjectId,teacher:initial.teacherId,room:initial.room||""};
    Object.keys(values).forEach(function(k){var field=row.querySelector('[data-tt="'+k+'"]');if(field)field.value=values[k];});
  }
}
function editTimetableDraft(id){
  fetch("/.netlify/functions/timetable?action=draft&id="+encodeURIComponent(id),{credentials:"same-origin"})
    .then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(j.error||"Could not load draft.");return j;});})
    .then(function(j){
      _ttEditingId=id;
      _ttBuilderSavedSlots=j.slots||[];
      var builderClass=document.getElementById("tt-builder-class");
      if(builderClass&&builderClass.value)renderTimetableClassBuilder();
      var root=document.getElementById("tt-editor-rows");if(root)root.innerHTML="";
      var title=document.getElementById("tt-title");if(title)title.value=j.draft.title||"School timetable";
      var heading=document.getElementById("tt-editor-heading");if(heading)heading.textContent="Edit timetable draft";
      toast("Draft loaded. Choose a class to continue the guided builder.");
    }).catch(function(e){toast(e.message||"Could not load draft.","error");});
}
function saveTimetableDraft(){
  var root=document.getElementById("tt-editor-rows"), rows=root?Array.prototype.slice.call(root.querySelectorAll(".tt-editor-row")):[];
  if(!rows.length){toast("Add at least one timetable period.","warn");return;}
  var slots=[], invalid=false;
  rows.forEach(function(row,index){
    function val(k){var x=row.querySelector('[data-tt="'+k+'"]');return x?x.value:"";}
    var slot={dayOfWeek:Number(val("day")),periodNo:Number(val("period")),startsAt:val("start"),endsAt:val("end"),classArmId:val("class"),subjectId:val("subject"),teacherId:val("teacher"),room:val("room")};
    var errors=[];
    if(!Number.isInteger(slot.periodNo)||slot.periodNo<1||slot.periodNo>20)errors.push("Period number must be between 1 and 20.");
    if(!slot.classArmId)errors.push("Select a class.");
    if(!slot.subjectId)errors.push("Select a subject.");
    if(!slot.teacherId)errors.push("Select a teacher.");
    if(!slot.startsAt||!slot.endsAt)errors.push("Enter both start and end times.");
    else if(slot.endsAt<=slot.startsAt)errors.push("End time must be later than start time.");
    var errorBox=row.querySelector(".tt-row-error");
    if(errorBox){errorBox.textContent=errors.join(" ");errorBox.style.display=errors.length?"block":"none";}
    row.classList.toggle("tt-row-invalid",errors.length>0);
    if(errors.length)invalid=true;
    slots.push(slot);
  });
  for(var i=0;i<slots.length;i++){
    for(var j=i+1;j<slots.length;j++){
      var a=slots[i],b=slots[j];
      if(a.dayOfWeek!==b.dayOfWeek||!(a.startsAt<b.endsAt&&b.startsAt<a.endsAt))continue;
      var clashes=[];
      if(a.classArmId&&a.classArmId===b.classArmId)clashes.push("the same class");
      if(a.teacherId&&a.teacherId===b.teacherId)clashes.push("the same teacher");
      if(a.room&&b.room&&a.room.trim().toLowerCase()===b.room.trim().toLowerCase())clashes.push("room "+a.room);
      if(clashes.length){
        invalid=true;
        [i,j].forEach(function(index){
          var box=rows[index].querySelector(".tt-row-error");
          var msg="This time overlaps another period for "+clashes.join(", ")+".";
          if(box){box.textContent+=(box.textContent?" ":"")+msg;box.style.display="block";}
          rows[index].classList.add("tt-row-invalid");
        });
      }
    }
  }
  if(invalid){var first=root.querySelector(".tt-row-invalid");if(first)first.scrollIntoView({behavior:"smooth",block:"center"});toast("Please correct the highlighted timetable periods before saving.","warn");return;}

  fetch("/.netlify/functions/timetable",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"save-draft",versionId:_ttEditingId||undefined,title:(document.getElementById("tt-title")||{}).value||"School timetable",slots:slots})})
  .then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(j.error||"Could not save timetable draft.");return j;});})
  .then(function(j){toast("Draft saved with "+j.slots+" periods.");_ttEditingId=j.versionId;_ttBuilderSavedSlots=slots;_ttAdvancedLoadedForId="";root.innerHTML="";var heading=document.getElementById("tt-editor-heading");if(heading)heading.textContent="Manual period editor";loadTimetableDrafts();})
  .catch(function(e){toast(e.message||"Could not save timetable draft.","error");});
}

/* Print only the currently authorized, server-filtered timetable view. */
function printTimetable(){
  var data=_ttData||{}, slots=timetableVisibleSlots();
  if(!data.version||!slots.length){toast("There is no published timetable to print.","warn");return;}
  var area=document.getElementById("print-area");
  if(!area){toast("The print area is unavailable.","error");return;}
  var days=["","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"];
  var rows=slots.map(function(s){
    var cl=byId(state.classArms,s.classArmId)||{},sub=byId(state.subjects,s.subjectId)||{},teacher=byId(state.users,s.teacherId)||{};
    return "<tr><td>"+escapeHtml(days[s.dayOfWeek]||"")+"</td><td>"+escapeHtml(s.periodNo)+"</td><td>"+escapeHtml(s.startsAt)+"–"+escapeHtml(s.endsAt)+"</td><td>"+escapeHtml(cl.name||"")+"</td><td>"+escapeHtml(sub.name||"")+"</td><td>"+escapeHtml(teacher.name||"")+"</td><td>"+escapeHtml(s.room||"")+"</td></tr>";
  }).join("");
  var previous=area.innerHTML, restored=false;
  function restore(){if(restored)return;restored=true;area.innerHTML=previous;window.removeEventListener("afterprint",restore);}
  area.innerHTML='<section class="timetable-print-sheet"><h1>'+escapeHtml(data.version.title||"Published timetable")+'</h1><p>'+escapeHtml((state.school&&state.school.name)||"")+'</p><table><thead><tr><th>Day</th><th>Period</th><th>Time</th><th>Class</th><th>Subject</th><th>Teacher</th><th>Room</th></tr></thead><tbody>'+rows+'</tbody></table></section>';
  window.addEventListener("afterprint",restore);
  try{window.print();}catch(e){restore();toast("Could not open the print dialog.","error");}
}
/* ==========================================================================
   36 - SLICE 7: SCHOOL DESIGN STUDIO
   Safe, allow-listed school theme customization. No arbitrary CSS, HTML,
   fonts, URLs, or script injection. Changes are saved in the existing
   school profile record and remain additive to the existing app shell.
   ========================================================================== */

var LADYBIRD_DESIGN_DEFAULTS = {
  primary:"#2150BE",
  accent:"#C9A24B",
  page:"#F1F4FA",
  surface:"#FFFFFF",
  card:"#FFFFFF",
  statCard:"#F2F6FD",
  text:"#142033",
  radius:"14px",
  font:"inter"
};
var LADYBIRD_DESIGN_PRESETS = [
  {id:"classic",name:"Classic Navy & Gold",tokens:{primary:"#2150BE",accent:"#C9A24B",page:"#F1F4FA",surface:"#FFFFFF",card:"#FFFFFF",statCard:"#F2F6FD",text:"#142033",radius:"14px",font:"inter"}},
  {id:"emerald",name:"Emerald & Gold",tokens:{primary:"#176B52",accent:"#C9A24B",page:"#F3F7F4",surface:"#FFFFFF",card:"#FFFFFF",statCard:"#EAF5EF",text:"#18342B",radius:"14px",font:"lato"}},
  {id:"royal",name:"Royal Purple",tokens:{primary:"#6041A6",accent:"#D6B35F",page:"#F6F3FA",surface:"#FFFFFF",card:"#FFFFFF",statCard:"#F0EAF9",text:"#282039",radius:"14px",font:"georgia"}},
  {id:"slate",name:"Corporate Slate",tokens:{primary:"#40546B",accent:"#B18B49",page:"#F2F4F6",surface:"#FFFFFF",card:"#FFFFFF",statCard:"#E9EEF4",text:"#1F2933",radius:"10px",font:"segoe"}},
  {id:"teal",name:"Modern Teal",tokens:{primary:"#087E83",accent:"#D0A84C",page:"#F0F7F7",surface:"#FFFFFF",card:"#FFFFFF",statCard:"#E7F4F3",text:"#173638",radius:"18px",font:"nunito"}}
];
var LADYBIRD_DASHBOARD_WIDGETS={TEACHER:[{id:"workspace"},{id:"classes"},{id:"workload"}],ADMIN:[{id:"summary"},{id:"completion"},{id:"grades"}],PROPRIETOR:[{id:"students"},{id:"staff"},{id:"classes"}],ACCOUNTANT:[{id:"students"},{id:"classes"}]};
function normalizeLadybirdDashboardLayouts(input){
 input=input&&typeof input==="object"?input:{};
 var out={};Object.keys(LADYBIRD_DASHBOARD_WIDGETS).forEach(function(role){
  var source=input[role]&&typeof input[role]==="object"?input[role]:{};out[role]={};
  LADYBIRD_DASHBOARD_WIDGETS[role].forEach(function(w){out[role][w.id]=source[w.id]!==false;});
 });return out;
}
function ladybirdDashboardWidgetVisible(role,id){
 var layouts=normalizeLadybirdDashboardLayouts(state.school&&state.school.dashboardLayouts);
 return !layouts[role]||layouts[role][id]!==false;
}
function renderLadybirdDashboardDesigner(){
 var layouts=normalizeLadybirdDashboardLayouts(state.school&&state.school.dashboardLayouts);
 var roleLabels={TEACHER:"Teacher dashboard",ADMIN:"Administrator dashboard",PROPRIETOR:"Proprietor dashboard",ACCOUNTANT:"Accountant dashboard"};
 var widgetLabels={workspace:"My teaching workspace",classes:"Assigned classes",workload:"Teaching workload",summary:"Academic summary",completion:"Class result completion",grades:"Grade distribution",students:"Active students",staff:"Teaching staff"};
 return '<div class="dashboard-layout-intro"><h3>Dashboard layout</h3><p>Choose which existing dashboard sections are visible for each staff role. These settings do not change anyone\'s access permissions.</p></div>'+
 Object.keys(LADYBIRD_DASHBOARD_WIDGETS).map(function(role){
  var checks=LADYBIRD_DASHBOARD_WIDGETS[role].map(function(w){
   var label=widgetLabels[w.id]||w.id;
   var id="dashboard-widget-"+role.toLowerCase()+"-"+w.id;
   return '<label class="checkbox-row" for="'+id+'"><input id="'+id+'" type="checkbox" data-dashboard-role="'+role+'" data-dashboard-widget="'+w.id+'" '+(layouts[role][w.id]?'checked':'')+'/> <span>'+label+'</span></label>';
  }).join("");
  return '<div class="card dashboard-layout-card"><div class="card-header"><div><h4>'+roleLabels[role]+'</h4><p class="muted small">Select the sections displayed on this role\'s dashboard.</p></div></div><div class="dashboard-layout-options">'+checks+'</div></div>';
 }).join("");
}
function saveLadybirdDashboardLayouts(){
 assertPermission(state.currentUser&&(state.currentUser.role==="SUPER_ADMIN"||state.currentUser.role==="ADMIN"),"Only Admin/Super Admin can customize dashboard layouts.");
 var layouts=normalizeLadybirdDashboardLayouts(state.school&&state.school.dashboardLayouts);
 qsa("[data-dashboard-role][data-dashboard-widget]").forEach(function(input){
  var role=input.getAttribute("data-dashboard-role"),widget=input.getAttribute("data-dashboard-widget");
  if(layouts[role]&&Object.prototype.hasOwnProperty.call(layouts[role],widget))layouts[role][widget]=!!input.checked;
 });
 if(!state.school||typeof state.school!=="object")state.school={};
 state.school.dashboardLayouts=layouts;addAudit(state,"Dashboard layouts updated","Role-specific allow-listed widgets");
 scheduleSave();toast("Dashboard layouts saved.");renderApp();
}

var LADYBIRD_DESIGN_KEYS = ["primary","accent","page","surface","card","statCard","text"];
var LADYBIRD_FONT_OPTIONS = [
  {id:"inter",label:"Inter",stack:'"Inter","Segoe UI",Arial,sans-serif'},
  {id:"arial",label:"Arial",stack:'Arial,Helvetica,sans-serif'},
  {id:"segoe",label:"Segoe UI",stack:'"Segoe UI",Tahoma,sans-serif'},
  {id:"roboto",label:"Roboto",stack:'Roboto,"Segoe UI",Arial,sans-serif'},
  {id:"lato",label:"Lato",stack:'Lato,"Segoe UI",Arial,sans-serif'},
  {id:"montserrat",label:"Montserrat",stack:'Montserrat,"Segoe UI",Arial,sans-serif'},
  {id:"poppins",label:"Poppins",stack:'Poppins,"Segoe UI",Arial,sans-serif'},
  {id:"nunito",label:"Nunito",stack:'Nunito,"Segoe UI",Arial,sans-serif'},
  {id:"georgia",label:"Georgia",stack:'Georgia,"Times New Roman",serif'},
  {id:"merriweather",label:"Merriweather",stack:'Merriweather,Georgia,serif'}
];

function ladybirdHex(value, fallback){
  return /^#[0-9a-fA-F]{6}$/.test(String(value||"")) ? String(value).toUpperCase() : fallback;
}
function normalizeLadybirdDesign(input){
  input = input && typeof input==="object" ? input : {};
  var out = {};
  LADYBIRD_DESIGN_KEYS.forEach(function(k){ out[k]=ladybirdHex(input[k],LADYBIRD_DESIGN_DEFAULTS[k]); });
  out.radius = ["10px","14px","18px"].indexOf(input.radius)>-1 ? input.radius : LADYBIRD_DESIGN_DEFAULTS.radius;
  out.font = LADYBIRD_FONT_OPTIONS.some(function(f){return f.id===input.font;}) ? input.font : "inter";
  return out;
}
function applyLadybirdDesign(input){
  var t = normalizeLadybirdDesign(input);
  var root = document.documentElement;
  root.style.setProperty("--royal-600",t.primary);
  root.style.setProperty("--royal-500",t.primary);
  root.style.setProperty("--gold-500",t.accent);
  root.style.setProperty("--bg",t.page);
  root.style.setProperty("--surface",t.surface);
  root.style.setProperty("--card",t.card);
  root.style.setProperty("--stat-card",t.statCard);
  root.style.setProperty("--text",t.text);
  root.style.setProperty("--radius",t.radius);
  root.style.setProperty("--radius-lg",t.radius);
  var font=LADYBIRD_FONT_OPTIONS.filter(function(f){return f.id===t.font;})[0]||LADYBIRD_FONT_OPTIONS[0];
  root.style.setProperty("--app-font",font.stack);
  root.style.setProperty("font-family",font.stack);
}
function currentLadybirdDesign(){
  return normalizeLadybirdDesign(state.school && state.school.designTokens);
}
function renderDesignStudio(){
  assertPermission(state.currentUser && (state.currentUser.role==="SUPER_ADMIN" || state.currentUser.role==="ADMIN"),"Only Admin/Super Admin can customize school design.");
  var t=currentLadybirdDesign();
  var receipt=(typeof normalizeLadybirdReceiptDesign==="function")?normalizeLadybirdReceiptDesign(state.school&&state.school.receiptDesign):{accent:"#14213D",density:"standard",showMotto:true,showContact:true};
  var colors=LADYBIRD_DESIGN_KEYS.map(function(k){
    var labels={primary:"Primary colour",accent:"Accent colour",page:"Page background",surface:"Surface colour",card:"All card backgrounds",statCard:"Statistic card colour",text:"Text colour"};
    return '<label class="design-token-field"><span>'+labels[k]+'</span><input type="color" id="design-'+k+'" value="'+t[k]+'"/></label>';
  }).join("");
  var presets=LADYBIRD_DESIGN_PRESETS.map(function(p){return '<option value="'+p.id+'">'+p.name+'</option>';}).join("");
  return '<div class="card design-studio-card"><div class="card-header"><div><h3>School Design Studio</h3><p class="muted small">Customize the school interface using safe, approved design settings.</p></div><span class="status-badge status-active">Preview</span></div>'+
    '<div class="design-preset-row"><label class="field-label" for="design-preset">Start from a theme</label><select class="field-input" id="design-preset"><option value="">Choose a preset</option>'+presets+'</select><button class="btn btn-secondary btn-sm" onclick="loadLadybirdDesignPreset()">Apply preset</button></div>'+
    '<div class="design-token-grid">'+colors+'</div>'+
    '<div class="form-grid" style="margin-top:12px"><div><label class="field-label" for="design-radius">Corner style</label><select class="field-input" id="design-radius"><option value="10px"'+(t.radius==="10px"?" selected":"")+'>Compact</option><option value="14px"'+(t.radius==="14px"?" selected":"")+'>Standard</option><option value="18px"'+(t.radius==="18px"?" selected":"")+'>Rounded</option></select></div><div><label class="field-label" for="design-font">Font family (10 choices)</label><select class="field-input" id="design-font">'+LADYBIRD_FONT_OPTIONS.map(function(f){return '<option value="'+f.id+'"'+(t.font===f.id?" selected":"")+'>'+f.label+'</option>';}).join("")+'</select></div></div>'+
    '<div class="card design-receipt-settings"><div class="card-header"><div><h4>Receipt appearance</h4><p class="muted small">Control the official payment receipt layout.</p></div></div><div class="form-grid"><div><label class="field-label" for="design-receipt-accent">Receipt accent</label><input class="field-input" type="color" id="design-receipt-accent" value="'+receipt.accent+'"/></div><div><label class="field-label" for="design-receipt-density">Receipt spacing</label><select class="field-input" id="design-receipt-density"><option value="standard"'+(receipt.density==="standard"?" selected":"")+' >Standard</option><option value="compact"'+(receipt.density==="compact"?" selected":"")+' >Compact</option></select></div></div><div class="form-grid"><label><input type="checkbox" id="design-receipt-motto"'+(receipt.showMotto?" checked":"")+'/> Show school motto</label><label><input type="checkbox" id="design-receipt-contact"'+(receipt.showContact?" checked":"")+'/> Show school contact details</label></div></div>'+
    '<div class="design-live-preview" id="design-live-preview"><strong>School preview</strong><span>Dashboard cards and report interfaces use your selected colours.</span><button type="button" class="btn btn-sm" tabindex="-1">Sample action</button></div>'+renderLadybirdDashboardDesigner()+'<button class="btn btn-secondary" onclick="saveLadybirdDashboardLayouts()">Save dashboard layouts</button>'+
    '<div class="card-footer design-actions"><button class="btn btn-secondary" onclick="previewLadybirdDesign()">Preview changes</button><button class="btn btn-primary" onclick="saveLadybirdDesign()">Save school design</button><button class="btn btn-ghost" onclick="resetLadybirdDesign()">Reset defaults</button></div>'+
    '<p class="muted small">Safety: this studio accepts only validated colour values and fixed typography/radius choices. Custom CSS, HTML, remote fonts and scripts are not supported.</p></div>';
}
function readLadybirdDesignForm(){
  var raw={};
  LADYBIRD_DESIGN_KEYS.forEach(function(k){var e=el("design-"+k);raw[k]=e?e.value:LADYBIRD_DESIGN_DEFAULTS[k];});
  raw.radius=el("design-radius")?el("design-radius").value:LADYBIRD_DESIGN_DEFAULTS.radius;
  raw.font=el("design-font")?el("design-font").value:LADYBIRD_DESIGN_DEFAULTS.font;
  return normalizeLadybirdDesign(raw);
}
function readLadybirdReceiptDesignForm(){
  var current=(typeof normalizeLadybirdReceiptDesign==="function")?normalizeLadybirdReceiptDesign(state.school&&state.school.receiptDesign):{accent:"#14213D",density:"standard",showMotto:true,showContact:true};
  return (typeof normalizeLadybirdReceiptDesign==="function")?normalizeLadybirdReceiptDesign({
    accent:el("design-receipt-accent")?el("design-receipt-accent").value:current.accent,
    density:el("design-receipt-density")?el("design-receipt-density").value:current.density,
    showMotto:el("design-receipt-motto")?el("design-receipt-motto").checked:current.showMotto,
    showContact:el("design-receipt-contact")?el("design-receipt-contact").checked:current.showContact
  }):current;
}
function previewLadybirdDesign(){
  var t=readLadybirdDesignForm();
  applyLadybirdDesign(t);
  var p=el("design-live-preview");
  if(p){p.style.background=t.surface;p.style.color=t.text;p.style.borderColor=t.accent;p.querySelector("button").style.background=t.primary;p.querySelector("button").style.color="#FFFFFF";}
  toast("Design preview applied on this device. Save to keep it for the school.");
}
function loadLadybirdDesignPreset(){
  var id=el("design-preset").value;
  var preset=LADYBIRD_DESIGN_PRESETS.filter(function(p){return p.id===id;})[0];
  if(!preset){toast("Choose a design preset first.","error");return;}
  var t=normalizeLadybirdDesign(preset.tokens);
  LADYBIRD_DESIGN_KEYS.forEach(function(k){el("design-"+k).value=t[k];});
  el("design-radius").value=t.radius;el("design-font").value=t.font;
  previewLadybirdDesign();
}
function saveLadybirdDesign(){
  assertPermission(state.currentUser && (state.currentUser.role==="SUPER_ADMIN" || state.currentUser.role==="ADMIN"),"Only Admin/Super Admin can customize school design.");
  var t=readLadybirdDesignForm();
  if(!state.school || typeof state.school!=="object") state.school={};
  state.school.designTokens=t;
  state.school.receiptDesign=readLadybirdReceiptDesignForm();
  applyLadybirdDesign(t);
  addAudit(state,"School design updated","Allow-listed design tokens");
  scheduleSave();
  toast("School design saved.");
}
function resetLadybirdDesign(){
  var t=normalizeLadybirdDesign(LADYBIRD_DESIGN_DEFAULTS);
  LADYBIRD_DESIGN_KEYS.forEach(function(k){var e=el("design-"+k);if(e)e.value=t[k];});
  if(el("design-radius"))el("design-radius").value=t.radius;
  if(el("design-font"))el("design-font").value=t.font;
  if(el("design-receipt-accent"))el("design-receipt-accent").value="#14213D";
  if(el("design-receipt-density"))el("design-receipt-density").value="standard";
  if(el("design-receipt-motto"))el("design-receipt-motto").checked=true;
  if(el("design-receipt-contact"))el("design-receipt-contact").checked=true;
  state.school.receiptDesign={accent:"#14213D",density:"standard",showMotto:true,showContact:true};
  applyLadybirdDesign(t);
  toast("Default design preview restored. Save to make it the school design.");
}
/* Slice 7: versioned Design Studio history and restore UI. Loaded after 36-design-studio.js. */
async function publishCurrentLadybirdDesignVersion(label){
 var config={designTokens:normalizeLadybirdDesign(state.school&&state.school.designTokens),receiptDesign:normalizeLadybirdReceiptDesign(state.school&&state.school.receiptDesign),dashboardLayouts:normalizeLadybirdDashboardLayouts(state.school&&state.school.dashboardLayouts)};
 var response=await fetch("/.netlify/functions/design-studio",{method:"POST",headers:{"Content-Type":"application/json"},credentials:"same-origin",body:JSON.stringify({action:"publish",label:label||"School design",config:config})});
 var data=await response.json().catch(function(){return {};});
 if(!response.ok||!data.ok)throw new Error(data.error||"Could not publish design version.");
 state.school.designTokens=data.config.designTokens;
 state.school.receiptDesign=data.config.receiptDesign;if(data.config.dashboardLayouts)state.school.dashboardLayouts=data.config.dashboardLayouts;
 state.school.designVersion={id:data.id,version:data.version,label:data.label};scheduleSave();return data;
}
async function loadLadybirdDesignHistory(){
 var box=el("design-version-history");if(!box)return;box.textContent="Loading…";
 try{
  var response=await fetch("/.netlify/functions/design-studio?action=history",{credentials:"same-origin"});var data=await response.json();
  if(!response.ok||!data.ok)throw new Error(data.error||"History unavailable.");
  box.textContent="";
  if(!data.versions.length){box.textContent="No published versions yet.";return;}
  data.versions.forEach(function(v){
   var row=document.createElement("div");row.style.cssText="display:flex;justify-content:space-between;align-items:center;gap:12px;padding:8px 0;border-bottom:1px solid var(--border,#ddd)";
   var label=document.createElement("span");label.textContent="Version "+v.version_number+" · "+v.label+(v.published?" · Current":"");
   var button=document.createElement("button");button.type="button";button.className="btn btn-secondary btn-sm";button.textContent="Restore";button.disabled=!!v.published;
   button.addEventListener("click",function(){restoreLadybirdDesignVersion(v.id);});row.appendChild(label);row.appendChild(button);box.appendChild(row);
  });
 }catch(e){box.textContent=e.message||"Could not load history.";}
}
async function restoreLadybirdDesignVersion(versionId){
 if(!confirm("Restore this design as a new published version?"))return;
 try{
  var response=await fetch("/.netlify/functions/design-studio",{method:"POST",headers:{"Content-Type":"application/json"},credentials:"same-origin",body:JSON.stringify({action:"restore",versionId:versionId})});
  var data=await response.json();if(!response.ok||!data.ok)throw new Error(data.error||"Restore failed.");
  state.school.designTokens=data.config.designTokens;
  state.school.receiptDesign=data.config.receiptDesign;if(data.config.dashboardLayouts)state.school.dashboardLayouts=data.config.dashboardLayouts;
  state.school.designVersion={id:data.id,version:data.version,label:data.label};applyLadybirdDesign(data.config.designTokens);scheduleSave();toast("Design restored as version "+data.version+".");renderApp();
 }catch(e){toast(e.message||"Could not restore design.","error");}
}
var _ladybirdRenderDesignStudio=renderDesignStudio;
renderDesignStudio=function(){
 return _ladybirdRenderDesignStudio()+'<div class="card"><div class="card-header"><h4>Published design history</h4><button class="btn btn-secondary btn-sm" type="button" onclick="loadLadybirdDesignHistory()">View versions</button></div><div id="design-version-history" class="stack-list"></div></div>';
};
var _ladybirdSaveDesign=saveLadybirdDesign;
saveLadybirdDesign=async function(){
 _ladybirdSaveDesign();
 try{var v=await publishCurrentLadybirdDesignVersion("School design update");toast("Published design version "+v.version+".");}
 catch(e){toast(e.message||"Design saved, but version history could not be updated.","error");}
};
