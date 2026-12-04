const seed = {
  participants:[
    {name:'Adwoa Serwaa',role:'Mentor',focus:'Product leadership',status:'Active',joined:'Oct 18'},{name:'Kwame Asante',role:'Mentee',focus:'Career growth',status:'Active',joined:'Oct 20'},{name:'Efua Boateng',role:'Mentor',focus:'Entrepreneurship',status:'Active',joined:'Oct 22'},{name:'Daniel Ofori',role:'Mentee',focus:'Business strategy',status:'Active',joined:'Oct 22'},{name:'Akosua Nyarko',role:'Mentee',focus:'Communication',status:'Awaiting match',joined:'Nov 2'},{name:'Benjamin Tetteh',role:'Mentor',focus:'Technology',status:'Active',joined:'Nov 4'}
  ],
  matches:[
    {mentor:'Adwoa Serwaa',mentee:'Kwame Asante',focus:'Career growth',progress:72,health:'On track',last:'Met 3 days ago'},
    {mentor:'Efua Boateng',mentee:'Daniel Ofori',focus:'Business strategy',progress:58,health:'On track',last:'Met today'},
    {mentor:'Benjamin Tetteh',mentee:'Akosua Nyarko',focus:'Communication',progress:36,health:'Needs attention',last:'Last met 16 days ago'}
  ],
  sessions:[
    {day:'05',month:'Dec',title:'Career path mapping',pair:'Adwoa & Kwame',time:'10:00 AM'},
    {day:'06',month:'Dec',title:'Leadership confidence',pair:'Efua & Daniel',time:'2:30 PM'},
    {day:'09',month:'Dec',title:'Portfolio review',pair:'Ben & Akosua',time:'11:00 AM'},
    {day:'10',month:'Dec',title:'Monthly cohort circle',pair:'All participants',time:'4:00 PM'}
  ],
  goals:[
    {title:'Build a 12-month career roadmap',owner:'Kwame Asante',category:'Career growth',progress:75,due:'Due Dec 18'},
    {title:'Improve strategic decision-making',owner:'Daniel Ofori',category:'Leadership',progress:55,due:'Due Jan 8'},
    {title:'Deliver a confident presentation',owner:'Akosua Nyarko',category:'Communication',progress:42,due:'Due Dec 22'},
    {title:'Launch customer discovery sprint',owner:'Nana Yeboah',category:'Entrepreneurship',progress:85,due:'Due Dec 12'},
    {title:'Expand professional network',owner:'Mavis Addo',category:'Career growth',progress:60,due:'Due Jan 15'},
    {title:'Create a personal learning plan',owner:'Kojo Bediako',category:'Development',progress:30,due:'Due Jan 22'}
  ],
  resources:[
    {icon:'book',title:'First session guide',type:'Guide',desc:'A structured agenda for a strong mentor–mentee kickoff.'},
    {icon:'target',title:'Goal-setting canvas',type:'Template',desc:'Turn broad ambitions into milestones and visible progress.'},
    {icon:'users',title:'Active listening toolkit',type:'Toolkit',desc:'Prompts and practices for deeper mentorship conversations.'},
    {icon:'calendar',title:'Session notes template',type:'Template',desc:'Capture decisions, commitments and follow-up actions.'},
    {icon:'check',title:'Monthly check-in questions',type:'Question bank',desc:'Keep conversations focused, honest and developmental.'},
    {icon:'match',title:'Healthy relationship guide',type:'Guide',desc:'Set boundaries, expectations and communication norms.'}
  ]
};

const state = JSON.parse(localStorage.getItem('mentorflow-state') || 'null') || seed;
const save=()=>localStorage.setItem('mentorflow-state',JSON.stringify(state));
const initials=n=>n.split(' ').map(x=>x[0]).slice(0,2).join('').toUpperCase();
const colors=['avatar-mint','avatar-coral','avatar-blue'];
const pageNames={overview:['Programme command centre','Good afternoon, Ama.'],participants:['People & roles','Participants'],matches:['Relationship operations','Mentorship matches'],sessions:['Programme rhythm','Sessions'],goals:['Development progress','Goals & plans'],resources:['Shared knowledge','Resource library'],reports:['Programme intelligence','Reports'],settings:['Programme configuration','Settings']};
const icon=name=>{const safe=['home','users','match','calendar','target','book','chart','settings','bell','plus','export','chevron','more','menu','search','lock','mail','eye','arrow','clock','alert','check','sparkle','logout'].includes(name)?name:'book';return `<svg class="icon" aria-hidden="true"><use href="#i-${safe}"></use></svg>`};

function renderParticipants(){
  const q=(document.querySelector('#participantSearch')?.value||'').toLowerCase();
  const role=document.querySelector('#roleFilter')?.value||'all';
  const rows=state.participants.filter(p=>(role==='all'||p.role===role)&&Object.values(p).join(' ').toLowerCase().includes(q));
  document.querySelector('#participantRows').innerHTML=rows.map((p,i)=>`<tr><td><div class="person-cell"><div class="avatar ${colors[i%3]}">${initials(p.name)}</div><b>${p.name}</b></div></td><td>${p.role}</td><td>${p.focus}</td><td><span class="status">${p.status}</span></td><td>${p.joined}</td></tr>`).join('')||'<tr><td colspan="5">No participants match your search.</td></tr>';
}
function renderMatches(){document.querySelector('#matchGrid').innerHTML=state.matches.map((m,i)=>`<article class="match-card"><span class="badge ${m.health==='On track'?'badge-green':'badge-coral'}">${m.health}</span><div class="match-people"><div class="avatar ${colors[i%3]}">${initials(m.mentor)}</div><div class="avatar ${colors[(i+1)%3]}">${initials(m.mentee)}</div><span>${m.mentor.split(' ')[0]} + ${m.mentee.split(' ')[0]}</span></div><small>${m.focus}</small><div class="progress"><span style="width:${m.progress}%"></span></div><div class="match-meta"><span>${m.progress}% plan progress</span><span>${m.last}</span></div></article>`).join('')}
function sessionMarkup(s,button=false){return `<div class="session-date"><small>${s.month}</small><b>${s.day}</b></div><p><b>${s.title}</b><small>${s.pair}</small></p><span class="session-time">${s.time}</span>${button?`<button class="button button-secondary">${icon('arrow')}<span>Open</span></button>`:''}`}
function renderSessions(){document.querySelector('#upcomingSessions').innerHTML=state.sessions.slice(0,3).map(s=>`<div class="session-item">${sessionMarkup(s)}</div>`).join('');document.querySelector('#sessionBoard').innerHTML=state.sessions.map(s=>`<article class="panel">${sessionMarkup(s,true)}</article>`).join('')}
function renderGoals(){document.querySelector('#goalGrid').innerHTML=state.goals.map(g=>`<article class="goal-card"><span class="badge badge-green">${g.category}</span><h3>${g.title}</h3><p>${g.owner}</p><div class="progress"><span style="width:${g.progress}%"></span></div><div class="goal-footer"><small>${g.progress}% complete</small><small>${g.due}</small></div></article>`).join('')}
function renderResources(){document.querySelector('#resourceGrid').innerHTML=state.resources.map(r=>`<article class="resource-card"><div class="resource-icon">${icon(r.icon||'book')}</div><span class="eyebrow">${r.type}</span><h3>${r.title}</h3><p>${r.desc}</p><a href="#" class="resource-link">Open resource</a></article>`).join('')}
function renderCalendar(){const days=['Thu','Fri','Sat','Sun','Mon','Tue','Wed'];document.querySelector('#calendarStrip').innerHTML=days.map((d,i)=>`<div class="calendar-day ${i===0?'today':''}"><span>${d}</span><strong>${i+4}</strong></div>`).join('')}
function renderReports(){const vals=[5,8,7,11,9,13,16];document.querySelector('#barChart').innerHTML=vals.map((v,i)=>`<div class="bar-column"><i style="height:${v*9}px"></i><span>W${i+1}</span></div>`).join('');document.querySelector('#outcomeBars').innerHTML=[['Career growth',78],['Leadership',69],['Communication',64],['Entrepreneurship',58]].map(x=>`<div class="outcome-row"><span>${x[0]}</span><div class="progress"><span style="width:${x[1]}%"></span></div><b>${x[1]}%</b></div>`).join('')}
function renderAll(){renderParticipants();renderMatches();renderSessions();renderGoals();renderResources();renderCalendar();renderReports()}

function navigate(page){document.querySelectorAll('.page').forEach(p=>p.classList.toggle('active',p.id===`page-${page}`));document.querySelectorAll('.nav-item[data-page]').forEach(n=>n.classList.toggle('active',n.dataset.page===page));document.querySelector('#pageEyebrow').textContent=pageNames[page][0];document.querySelector('#pageTitle').textContent=pageNames[page][1];document.querySelector('#sidebar').classList.remove('open');history.replaceState(null,'',`#${page}`)}
document.querySelectorAll('[data-page]').forEach(b=>b.addEventListener('click',()=>navigate(b.dataset.page)));
document.querySelectorAll('[data-go]').forEach(b=>b.addEventListener('click',()=>navigate(b.dataset.go)));
document.querySelector('#menuButton').addEventListener('click',()=>document.querySelector('#sidebar').classList.toggle('open'));
document.querySelector('#participantSearch').addEventListener('input',renderParticipants);document.querySelector('#roleFilter').addEventListener('change',renderParticipants);

const modal=document.querySelector('#modalBackdrop');
function openModal(type='participant'){modal.hidden=false;document.querySelector('#itemType').value=type;document.querySelector('[name=name]').focus()}
function closeModal(){modal.hidden=true;document.querySelector('#quickAddForm').reset()}
document.querySelector('#quickAddButton').addEventListener('click',()=>openModal());
document.querySelectorAll('[data-action]').forEach(b=>b.addEventListener('click',()=>openModal(b.dataset.action)));
document.querySelector('#modalClose').addEventListener('click',closeModal);modal.addEventListener('click',e=>{if(e.target===modal)closeModal()});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeModal()});
function toast(msg){const t=document.querySelector('#toast');t.textContent=msg;t.classList.add('show');setTimeout(()=>t.classList.remove('show'),2600)}
document.querySelector('#quickAddForm').addEventListener('submit',e=>{e.preventDefault();const fd=new FormData(e.target),type=fd.get('type'),name=fd.get('name'),details=fd.get('details')||'Added through quick add';if(type==='participant')state.participants.unshift({name,role:'Mentee',focus:details,status:'Awaiting match',joined:'Today'});if(type==='session')state.sessions.unshift({day:(fd.get('date')||'00').slice(-2),month:'New',title:name,pair:fd.get('owner')||'To be assigned',time:'TBD'});if(type==='goal')state.goals.unshift({title:name,owner:fd.get('owner')||'Unassigned',category:'Development',progress:0,due:fd.get('date')?`Due ${fd.get('date')}`:'No due date'});if(type==='match')state.matches.unshift({mentor:fd.get('owner')||'New mentor',mentee:name,focus:details,progress:0,health:'On track',last:'New match'});if(type==='resource')state.resources.unshift({icon:'book',title:name,type:'Resource',desc:details});save();renderAll();closeModal();toast(`${name} was added successfully`)});
document.querySelectorAll('.resource-link').forEach(a=>a.addEventListener('click',e=>{e.preventDefault();toast('Resource preview opened')}));
document.querySelector('.save-settings').addEventListener('click',()=>toast('Programme settings saved'));
function exportSummary(){const summary=`MentorFlow Programme Summary\n\n48 active participants\n21 active matches\n73 sessions completed\n67% average goal progress\n\nGenerated ${new Date().toLocaleDateString()}`;const blob=new Blob([summary],{type:'text/plain'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='mentorflow-programme-summary.txt';a.click();URL.revokeObjectURL(a.href);toast('Programme summary downloaded')}
document.querySelector('#exportButton').addEventListener('click',exportSummary);document.querySelector('#downloadButton').addEventListener('click',exportSummary);

const loginScreen=document.querySelector('#loginScreen');
const appShell=document.querySelector('#appShell');
function showDashboard(){loginScreen.hidden=true;appShell.hidden=false;sessionStorage.setItem('mentorflow-authenticated','true');navigate(location.hash.slice(1) in pageNames?location.hash.slice(1):'overview')}
function showLogin(){appShell.hidden=true;loginScreen.hidden=false;sessionStorage.removeItem('mentorflow-authenticated');history.replaceState(null,'',location.pathname)}
document.querySelector('#loginForm').addEventListener('submit',e=>{e.preventDefault();const button=e.currentTarget.querySelector('.login-submit');button.disabled=true;button.querySelector('span').textContent='Signing in…';setTimeout(()=>{button.disabled=false;button.querySelector('span').textContent='Sign in';showDashboard();toast('Welcome back, Ama')},450)});
document.querySelector('#workspaceLogin').addEventListener('click',showDashboard);
document.querySelector('#togglePassword').addEventListener('click',()=>{const field=document.querySelector('#loginPassword');field.type=field.type==='password'?'text':'password'});
document.querySelector('#forgotPassword').addEventListener('click',()=>toast('Password recovery will be sent by your administrator'));
document.querySelector('#requestAccess').addEventListener('click',()=>toast('Please contact your programme administrator for access'));
document.querySelector('#logoutButton').addEventListener('click',showLogin);

renderAll();
if(sessionStorage.getItem('mentorflow-authenticated')==='true')showDashboard();else showLogin();
