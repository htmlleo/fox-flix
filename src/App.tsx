import { useEffect, useMemo, useState, type FormEvent } from 'react'
import type { Session } from '@supabase/supabase-js'
import * as tus from 'tus-js-client'
import { Film, Search, Play, Plus, LogIn, LogOut, ShieldCheck, Clapperboard, Sparkles, Menu, X, Info, LoaderCircle } from 'lucide-react'
import { isSupabaseConfigured, supabase } from './lib/supabase'

type Movie = { id: string; title: string; synopsis: string; genre: string; year: number | null; duration_minutes: number | null; poster_url: string | null; backdrop_url: string | null; featured: boolean; cloudflare_video_id: string | null; preview_video_id?: string | null }
type Member = { id: string; email: string | null; role: string; active: boolean; created_at: string }
const demoMovies: Movie[] = [
 { id:'demo-1', title:'Além do Horizonte', synopsis:'Uma equipe de exploradores recebe um sinal misterioso vindo de uma região desconhecida do espaço. Uma jornada sobre coragem, descoberta e os limites da humanidade.', genre:'Ficção científica', year:2025, duration_minutes:124, poster_url:'https://images.unsplash.com/photo-1446776811953-b23d57bd21aa?w=900', backdrop_url:'https://images.unsplash.com/photo-1462331940025-496dfbfc7564?w=1800', featured:true, cloudflare_video_id:null },
 { id:'demo-2', title:'Código de Silêncio', synopsis:'Um especialista em segurança precisa desvendar uma conspiração antes que uma cidade inteira seja colocada em risco.', genre:'Suspense', year:2024, duration_minutes:108, poster_url:'https://images.unsplash.com/photo-1519608487953-e999c86e7455?w=900', backdrop_url:null, featured:false, cloudflare_video_id:null },
 { id:'demo-3', title:'O Último Verão', synopsis:'Amigos de infância se reencontram e descobrem que algumas histórias merecem um novo começo.', genre:'Drama', year:2023, duration_minutes: 112, poster_url:'https://images.unsplash.com/photo-1470252649378-9c29740c9fa8?w=900', backdrop_url:null, featured:false, cloudflare_video_id:null },
 { id:'demo-4', title:'Território Selvagem', synopsis:'Uma jornada intensa por paisagens indomáveis, onde cada decisão pode mudar tudo.', genre:'Aventura', year:2025, duration_minutes:116, poster_url:'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?w=900', backdrop_url:null, featured:false, cloudflare_video_id:null },
 { id:'demo-5', title:'Noite em Neon', synopsis:'Em uma metrópole que nunca dorme, uma investigação revela segredos escondidos à vista de todos.', genre:'Ação', year:2024, duration_minutes:101, poster_url:'https://images.unsplash.com/photo-1519608487953-e999c86e7455?w=900', backdrop_url:null, featured:false, cloudflare_video_id:null }
]
function withTimeout<T>(promise:Promise<T>,milliseconds=15000):Promise<T>{
 return Promise.race([
  promise,
  new Promise<T>((_,reject)=>setTimeout(()=>reject(new Error('Tempo esgotado. Verifique sua conexão e tente novamente.')),milliseconds)),
 ])
}
function App() {
 const [movies,setMovies] = useState<Movie[]>(demoMovies)
 const [selected,setSelected] = useState<Movie | null>(null)
 const [query,setQuery] = useState('')
 const [genre,setGenre] = useState('Todos')
 const [email,setEmail] = useState('')
 const [password,setPassword] = useState('')
 const [user,setUser] = useState<string | null>(null)
 const [session,setSession] = useState<Session | null>(null)
 const [isAdmin,setIsAdmin] = useState(false)
 const [profileActive,setProfileActive] = useState(false)
 const [authMode,setAuthMode] = useState<'login'|'signup'>('login')
 const [loginOpen,setLoginOpen] = useState(false)
 const [adminOpen,setAdminOpen] = useState(false)
 const [members,setMembers] = useState<Member[]>([])
 const [busy,setBusy] = useState(false)
 const [notice,setNotice] = useState('')
 const [mobileMenu,setMobileMenu] = useState(false)
 const [form,setForm] = useState({title:'',synopsis:'',genre:'Drama',year:String(new Date().getFullYear()),poster_url:''})
 const [videoFile,setVideoFile] = useState<File | null>(null)
 const [playbackUrl,setPlaybackUrl] = useState<string | null>(null)
 const [previewMode,setPreviewMode] = useState(false)
 useEffect(() => {
  if (!supabase) return
  supabase.auth.getSession().then(({data,error}) => {
   if(error){setNotice(`Falha ao restaurar sessão: ${error.message}`);return}
   const restored=data.session
   setSession(restored)
   setUser(restored?.user.email ?? null)
  })
  const { data:listener } = supabase.auth.onAuthStateChange((_event,nextSession) => {
   setSession(nextSession)
   setUser(nextSession?.user.email ?? null)
  })
  return () => listener.subscription.unsubscribe()
 },[])
 useEffect(() => {
  if (!supabase || !session?.user.id) return
  let alive=true
  const load=async () => {
   setIsAdmin(false)
   setProfileActive(false)
   const {data:profile,error}=await supabase!.from('profiles').select('role,active').eq('id',session.user.id).maybeSingle()
   if(error){if(alive)setNotice(`Falha ao carregar perfil: ${error.message}`);return}
   if(alive && profile?.active) setProfileActive(true)
   if(alive && profile?.active && profile.role==='admin') setIsAdmin(true)
   if(alive && profile && !profile.active) setNotice('Sua conta está aguardando aprovação do administrador.')
   if(alive && profile?.active && profile.role==='admin'){
    const {data:memberRows}=await supabase!.from('profiles').select('id,email,role,active,created_at').order('created_at',{ascending:false})
    if(alive && memberRows) setMembers(memberRows as Member[])
   }
   const {data}=await supabase!.from('movies').select('*').eq('published',true).order('created_at',{ascending:false})
   if(alive && data) setMovies(data as Movie[])
  }
  void load()
  return () => {alive=false}
 },[session?.user.id])
 const genres=useMemo(()=>['Todos',...Array.from(new Set(movies.map(m=>m.genre).filter(Boolean)))],[movies])
 const visible=movies.filter(m=>(genre==='Todos'||m.genre===genre)&&m.title.toLowerCase().includes(query.toLowerCase()))
 const featured=movies.find(m=>m.featured) ?? movies[0]
 async function signIn(e:FormEvent){
  e.preventDefault()
  if(!supabase){setNotice('Configure o Supabase para habilitar o acesso.');return}
  setBusy(true)
  setNotice('')
  try{
   const {data,error}=await withTimeout(supabase.auth.signInWithPassword({email,password}))
   if(error){setNotice(`Falha ao entrar: ${error.message}`);return}
   if(!data.session?.user){setNotice('O Supabase não confirmou uma sessão. Tente novamente.');return}
   setSession(data.session)
   setUser(data.session.user.email ?? 'Conta autenticada')
   setLoginOpen(false)
   setNotice('Login realizado com sucesso.')
   window.scrollTo({top:0,behavior:'smooth'})
  }catch(error){
   setNotice(`Falha ao entrar: ${error instanceof Error?error.message:'Erro inesperado'}`)
  }finally{
   setBusy(false)
  }
 }
 async function signUp(e:FormEvent){
  e.preventDefault()
  if(!supabase){setNotice('Configure o Supabase para habilitar o cadastro.');return}
  setBusy(true)
  setNotice('')
  try{
   const {data,error}=await withTimeout(supabase.auth.signUp({email,password}))
   if(error){setNotice(`Falha ao cadastrar: ${error.message}`);return}
   if(!data.user){setNotice('O Supabase não criou o usuário. Tente novamente.');return}
   if(data.user.identities?.length===0){setNotice('Este e-mail já está cadastrado. Use Entrar.');setAuthMode('login');return}
   if(data.session?.user){
    setSession(data.session)
    setUser(data.session.user.email ?? 'Conta autenticada')
    setLoginOpen(false)
    setNotice('Conta criada. Aguarde o administrador aprovar seu acesso.')
    window.scrollTo({top:0,behavior:'smooth'})
    return
   }
   setAuthMode('login')
   setNotice('Conta criada. Confirme o e-mail recebido antes de entrar.')
  }catch(error){
   setNotice(`Falha ao cadastrar: ${error instanceof Error?error.message:'Erro inesperado'}`)
  }finally{
   setBusy(false)
  }
 }
 async function signOut(){await supabase?.auth.signOut();setSession(null);setUser(null);setIsAdmin(false);setMembers([]);setAdminOpen(false);setNotice('Sessão encerrada.')}
 async function updateMember(id:string,active:boolean){if(!supabase)return;const {error}=await supabase.from('profiles').update({active}).eq('id',id);if(error){setNotice(error.message);return}setMembers(current=>current.map(member=>member.id===id?{...member,active}:member));setNotice(active?'Usuário aprovado.':'Usuário bloqueado.')}
 async function addMovie(e:FormEvent){
  e.preventDefault()
  if(!supabase)return
  if(videoFile && videoFile.size>4*1024*1024*1024){setNotice('O arquivo excede o limite de 4 GB.');return}
  setBusy(true)
  let videoId:string|null=null
  try{
   if(videoFile){
    const {data:upload,error:uploadError}=await supabase.functions.invoke('create-stream-upload',{body:{name:form.title,maxDurationSeconds:21600,fileSize:videoFile.size}})
    if(uploadError||!upload?.uploadURL||!upload?.videoId)throw new Error(uploadError?.message??'Não foi possível preparar o upload TUS')
    videoId=upload.videoId
    await new Promise<void>((resolve,reject)=>{
     const uploadClient=new tus.Upload(videoFile,{
      uploadUrl:upload.uploadURL,
      chunkSize:8*1024*1024,
      retryDelays:[0,1000,3000,5000],
      removeFingerprintOnSuccess:true,
      metadata:{name:form.title},
      onError:(error)=>reject(error),
      onProgress:(bytesUploaded,totalBytes)=>setNotice(`Enviando vídeo: ${Math.round(bytesUploaded/totalBytes*100)}%`),
      onSuccess:()=>resolve(),
     })
     uploadClient.findPreviousUploads().then((previousUploads)=>{
      if(previousUploads.length) uploadClient.resumeFromPreviousUpload(previousUploads[0])
      uploadClient.start()
     }).catch(reject)
    })
   }
   const {error}=await supabase.from('movies').insert({title:form.title,synopsis:form.synopsis,genre:form.genre,year:Number(form.year)||null,poster_url:form.poster_url||null,cloudflare_video_id:videoId,published:true})
   if(error)throw error
   setNotice(videoFile?'Filme cadastrado e vídeo enviado para a nuvem.':'Filme cadastrado. Adicione um vídeo para habilitar a reprodução.')
   setForm({title:'',synopsis:'',genre:'Drama',year:String(new Date().getFullYear()),poster_url:''})
   setVideoFile(null)
   const {data}=await supabase.from('movies').select('*').eq('published',true).order('created_at',{ascending:false})
   if(data)setMovies(data as Movie[])
  }catch(error){
   setNotice(error instanceof Error?error.message:'Erro ao cadastrar filme')
  }finally{
   setBusy(false)
  }
 }
 async function play(movie:Movie){
  if(!movie.cloudflare_video_id){setNotice('Este título é uma demonstração. Para reproduzir, cadastre o vídeo pelo painel com o Cloudflare Stream configurado.');return}
  if(!supabase){setNotice('Configure o serviço de autenticação para reproduzir.');return}
  if(movie.preview_video_id && (!session?.user || !profileActive)){
   const {data,error}=await supabase.functions.invoke('create-preview-token',{body:{videoId:movie.preview_video_id}})
   if(error||!data?.token){setNotice(error?.message??'Não foi possível gerar a prévia.');return}
   const playbackBase=data.customerCode?.includes('.')?`https://${data.customerCode}`:`https://customer-${data.customerCode}.cloudflarestream.com`
   setPreviewMode(true)
   setPlaybackUrl(`${playbackBase}/${data.token}/iframe`)
   return
  }
  if(!session?.user){setAuthMode('signup');setLoginOpen(true);setNotice('Cadastre-se para assistir ao vídeo completo.');return}
  if(!profileActive){setNotice('Sua conta está aguardando aprovação do administrador.');return}
  const {data,error}=await supabase.functions.invoke('create-playback-token',{body:{videoId:movie.cloudflare_video_id}})
  if(error||!data?.token){setNotice(error?.message??'Não foi possível gerar o acesso ao vídeo.');return}
  const playbackBase=data.customerCode?.includes('.')?`https://${data.customerCode}`:`https://customer-${data.customerCode}.cloudflarestream.com`
  setPreviewMode(false)
  setPlaybackUrl(`${playbackBase}/${data.token}/iframe`)
 }
 return <div className="app-shell">
  <header className="topbar"><a className="brand" href="#"><span className="brand-mark"><Film size={22}/></span>FOX<span>FLIX</span></a><nav className={mobileMenu?'nav-links open':'nav-links'}><a href="#inicio" onClick={()=>setMobileMenu(false)}>Início</a><a href="#catalogo" onClick={()=>setMobileMenu(false)}>Filmes</a><a href="#sobre" onClick={()=>setMobileMenu(false)}>Sobre</a></nav><div className="top-actions"><label className="search-box"><Search size={17}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Buscar títulos"/></label>{user?<><span className="user-label">{user}</span>{isAdmin&&<button className="icon-btn" title="Painel administrativo" onClick={()=>setAdminOpen(true)}><ShieldCheck size={18}/></button>}<button className="icon-btn" title="Sair" onClick={signOut}><LogOut size={18}/></button></>:<button className="login-btn" onClick={()=>{setAuthMode('login');setLoginOpen(true)}}><LogIn size={16}/> Entrar</button>}<button className="mobile-toggle" onClick={()=>setMobileMenu(!mobileMenu)}>{mobileMenu?<X/>:<Menu/>}</button></div></header>
  <main><section className="hero" id="inicio" style={{backgroundImage:`linear-gradient(90deg,rgba(7,8,12,.98) 0%,rgba(7,8,12,.78) 45%,rgba(7,8,12,.15) 100%),linear-gradient(0deg,#09090b 0%,transparent 38%),url(${featured?.backdrop_url||featured?.poster_url||''})`}}><div className="hero-content"><div className="eyebrow"><Sparkles size={14}/> SEU CINEMA, EM QUALQUER TELA</div><h1>{featured?.title??<>Histórias que<br/> ficam com você</>}</h1><p className="hero-meta">{featured?.year??'FOX FLIX'} <span>•</span> {featured?.genre??'Entretenimento'} <span>•</span> Catálogo exclusivo</p><p className="hero-copy">{featured?.synopsis??'Descubra filmes e histórias selecionadas para você.'}</p><div className="hero-buttons"><button className="primary-btn" onClick={()=>featured&&play(featured)}><Play size={18} fill="currentColor"/> Assistir agora</button><button className="secondary-btn" onClick={()=>featured&&setSelected(featured)}><Info size={18}/> Mais informações</button></div></div><div className="hero-tag"><span className="live-dot"/> FOX FLIX ORIGINALS</div></section>
  <section className="catalog-section" id="catalogo"><div className="section-heading"><div><div className="eyebrow">EXPLORE O CATÁLOGO</div><h2>Filmes para cada momento</h2></div><span className="catalog-count">{visible.length} títulos</span></div><div className="filters">{genres.map(g=><button key={g} className={genre===g?'filter active':'filter'} onClick={()=>setGenre(g)}>{g}</button>)}</div><div className="movie-grid">{visible.map(movie=><article className="movie-card" key={movie.id} onClick={()=>setSelected(movie)}><div className="poster-wrap"><img src={movie.poster_url||'https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?w=900'} alt={movie.title}/><div className="poster-overlay"><button aria-label={'Ver '+movie.title} onClick={e=>{e.stopPropagation();play(movie)}}><Play fill="currentColor" size={21}/></button></div>{movie.featured&&<span className="featured-pill">DESTAQUE</span>}</div><div className="movie-info"><h3>{movie.title}</h3><p>{movie.year??'—'} <span>•</span> {movie.genre}</p></div></article>)}</div>{visible.length===0&&<div className="empty-state">Nenhum título encontrado. Tente outra busca.</div>}</section>
  <section className="private-banner" id="sobre"><div className="private-icon"><ShieldCheck size={25}/></div><div><h2>Um espaço privado para boas histórias.</h2><p>O FOX FLIX foi pensado para compartilhar conteúdo com pessoas autorizadas, com acesso protegido por conta.</p></div><div className="private-label">ACESSO CONTROLADO</div></section></main>
  <footer><a className="brand footer-brand" href="#"><span className="brand-mark"><Film size={19}/></span>FOX<span>FLIX</span></a><p>© {new Date().getFullYear()} FOX FLIX. Conteúdo autorizado e protegido.</p><span>Feito para quem ama cinema.</span></footer>
  {playbackUrl&&<div className="modal-backdrop player-backdrop" onClick={()=>{setPlaybackUrl(null);setPreviewMode(false)}}><div className="player-modal" onClick={e=>e.stopPropagation()}><button className="modal-close" onClick={()=>{setPlaybackUrl(null);setPreviewMode(false)}}><X/></button><iframe src={playbackUrl} title="FOX FLIX player" allow="accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture;" allowFullScreen/>{previewMode&&<button className="primary-btn" style={{position:'absolute',left:'50%',bottom:18,transform:'translateX(-50%)',zIndex:3,whiteSpace:'nowrap'}} onClick={()=>{setPlaybackUrl(null);setPreviewMode(false);setAuthMode('signup');setLoginOpen(true)}}>Cadastrar para assistir completo</button>}</div></div>}
  {notice&&<div className="toast" role="status">{notice}<button onClick={()=>setNotice('')}>×</button></div>}
  {loginOpen&&<div className="modal-backdrop" onClick={()=>setLoginOpen(false)}><div className="modal" onClick={e=>e.stopPropagation()}><button className="modal-close" onClick={()=>setLoginOpen(false)}><X/></button><div className="modal-icon"><LogIn/></div><h2>{authMode==='signup'?'Criar conta no FOX FLIX':'Entrar no FOX FLIX'}</h2><p>{authMode==='signup'?'Cadastre-se e aguarde a aprovação do administrador.':'Use sua conta autorizada para acessar o catálogo.'}</p><form onSubmit={authMode==='signup'?signUp:signIn}><label>E-mail<input type="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="voce@email.com"/></label><label>Senha<input type="password" required minLength={6} value={password} onChange={e=>setPassword(e.target.value)} placeholder="Sua senha"/></label><button className="primary-btn full" disabled={busy}>{busy?<LoaderCircle className="spin"/>:(authMode==='signup'?'Criar conta':'Entrar')}</button></form><button className="secondary-btn full" style={{marginTop:10}} onClick={()=>setAuthMode(authMode==='signup'?'login':'signup')}>{authMode==='signup'?'Já tenho conta':'Quero criar uma conta'}</button>{!isSupabaseConfigured&&<small>O login será habilitado após conectar o Supabase.</small>}</div></div>}
  {selected&&<div className="modal-backdrop" onClick={()=>setSelected(null)}><div className="detail-modal" onClick={e=>e.stopPropagation()}><button className="modal-close" onClick={()=>setSelected(null)}><X/></button><img src={selected.backdrop_url||selected.poster_url||''} alt=""/><div className="detail-body"><div className="eyebrow">FOX FLIX • {selected.genre}</div><h2>{selected.title}</h2><p>{selected.year} · {selected.duration_minutes?selected.duration_minutes+' min':'Duração não informada'}</p><p>{selected.synopsis}</p><button className="primary-btn" onClick={()=>play(selected)}><Play fill="currentColor"/> Assistir</button></div></div></div>}
  {adminOpen&&<div className="modal-backdrop" onClick={()=>setAdminOpen(false)}><div className="modal admin-modal" onClick={e=>e.stopPropagation()}><button className="modal-close" onClick={()=>setAdminOpen(false)}><X/></button><div className="modal-icon"><Clapperboard/></div><h2>Painel administrativo</h2><p>Aprove usuários e cadastre filmes com vídeo no Cloudflare Stream. Upload resumable TUS, até 4 GB.</p><h3>Usuários e aprovações</h3><div style={{display:'grid',gap:8,maxHeight:210,overflow:'auto',marginBottom:22}}>{members.map(member=><div key={member.id} style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:10,padding:'10px 0',borderBottom:'1px solid #30333b'}}><div><strong>{member.email||member.id}</strong><br/><small>{member.role==='admin'?'Administrador':member.active?'Aprovado':'Aguardando aprovação'}</small></div>{member.role!=='admin'&&<button className={member.active?'secondary-btn':'primary-btn'} onClick={()=>updateMember(member.id,!member.active)}>{member.active?'Bloquear':'Aprovar'}</button>}</div>)}</div><h3>Cadastrar filme</h3><form onSubmit={addMovie}><label>Título<input required value={form.title} onChange={e=>setForm({...form,title:e.target.value})}/></label><label>Sinopse<textarea required value={form.synopsis} onChange={e=>setForm({...form,synopsis:e.target.value})}/></label><div className="form-row"><label>Gênero<select value={form.genre} onChange={e=>setForm({...form,genre:e.target.value})}>{['Ação','Aventura','Animação','Comédia','Documentário','Drama','Ficção científica','Romance','Suspense','Terror'].map(g=><option key={g}>{g}</option>)}</select></label><label>Ano<input type="number" value={form.year} onChange={e=>setForm({...form,year:e.target.value})}/></label></div><label>URL do pôster<input type="url" value={form.poster_url} onChange={e=>setForm({...form,poster_url:e.target.value})} placeholder="https://..."/></label><label>Arquivo de vídeo (opcional, até 4 GB)<input type="file" accept="video/*" onChange={e=>setVideoFile(e.target.files?.[0]??null)}/></label><button className="primary-btn full" disabled={busy}><Plus size={17}/>{busy?' Enviando...':' Cadastrar filme'}</button></form></div></div>}
 </div>
}
export default App