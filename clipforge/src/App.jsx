import React,{useEffect,useMemo,useRef,useState} from 'react'
import {Scissors,Clapperboard,FolderOpen,Upload,Music2,Play,Download,Trash2,Plus,ArrowRight,Film,AudioLines,Sparkles,LoaderCircle,RefreshCw,SlidersHorizontal,Clock3,CheckCircle2,AlertCircle,Link as LinkIcon,Subtitles} from 'lucide-react'
import {saveProject,getProjects,deleteProject} from './lib/db'
import {getFFmpeg,fetchFile} from './lib/ffmpeg'
import {formatTime,uid,getDuration,suggestSegments,detectBeats} from './lib/media'

const blank={id:uid(),name:'Untitled project',kind:'clip',createdAt:Date.now(),clips:[],exports:[]}
async function makeCaptionPng(text,w,h){
 const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h
 const ctx=canvas.getContext('2d');ctx.clearRect(0,0,w,h)
 const words=(text||'').toUpperCase().split(/\\s+/);const lines=[];let line=''
 ctx.font=`800 ${Math.round(w*.055)}px Arial`
 for(const word of words){const test=line?line+' '+word:word;if(ctx.measureText(test).width>w*.82&&line){lines.push(line);line=word}else line=test}
 if(line)lines.push(line)
 const shown=lines.slice(0,3),lineH=Math.round(w*.07),y=h*.78-(shown.length-1)*lineH/2
 ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='round';ctx.lineWidth=Math.max(4,w*.012);ctx.strokeStyle='#101010';ctx.fillStyle='#ffffff'
 shown.forEach((t,i)=>{ctx.strokeText(t,w/2,y+i*lineH);ctx.fillText(t,w/2,y+i*lineH)})
 return new Promise(resolve=>canvas.toBlob(resolve,'image/png'))
}
function App(){
 const [mode,setMode]=useState('clip'),[projects,setProjects]=useState([]),[project,setProject]=useState(blank)
 const [video,setVideo]=useState(null),[videoUrl,setVideoUrl]=useState(''),[duration,setDuration]=useState(0),[segments,setSegments]=useState([])
 const [audio,setAudio]=useState(null),[beatList,setBeatList]=useState([]),[studioFiles,setStudioFiles]=useState([])
 const [ratio,setRatio]=useState('9:16'),[captions,setCaptions]=useState(true),[filter,setFilter]=useState('none'),[prompt,setPrompt]=useState('')
 const [busy,setBusy]=useState(false),[progress,setProgress]=useState(0),[status,setStatus]=useState(''),[error,setError]=useState('')
 const [tab,setTab]=useState('workspace'),[speech,setSpeech]=useState(''),[urlInput,setUrlInput]=useState('')
 const inputRef=useRef(),audioRef=useRef(),multiRef=useRef()
 useEffect(()=>{refresh()},[])
 async function refresh(){setProjects(await getProjects())}
 async function persist(p=project){await saveProject(p);await refresh()}
 function resetError(){setError('');setStatus('')}
 async function loadVideo(file){
  resetError(); if(!file)return
  try{const d=await getDuration(file);setVideo(file);setVideoUrl(URL.createObjectURL(file));setDuration(d);setSegments(suggestSegments(d));setProject({...blank,id:uid(),name:file.name.replace(/\.[^.]+$/,''),kind:'clip',clips:[],sourceName:file.name});setTab('workspace')}
  catch(e){setError(e.message)}
 }
 async function importUrl(){
  resetError(); if(!urlInput.trim())return
  try{const res=await fetch(urlInput.trim());if(!res.ok)throw new Error('The video server rejected the request.')
   const blob=await res.blob();if(!blob.type.startsWith('video/'))throw new Error('URL did not return a video file.')
   await loadVideo(new File([blob],'remote-video.mp4',{type:blob.type}))
  }catch(e){setError('Could not import this URL. The host may block browser CORS access. Download the video and upload it instead.')}
 }
 function updateSegment(id,key,value){setSegments(s=>s.map(x=>x.id===id?{...x,[key]:Number(value)}:x))}
 function useSpeech(){
  const SR=window.SpeechRecognition||window.webkitSpeechRecognition
  if(!SR){setError('Speech recognition is not supported in this browser. You can still trim clips manually.');return}
  const rec=new SR();rec.continuous=true;rec.interimResults=false;rec.onresult=e=>{let t='';for(let i=0;i<e.results.length;i++)t+=e.results[i][0].transcript+' ';setSpeech(t)}
  rec.onerror=()=>setError('Speech recognition stopped. Try again or continue without transcription.')
  rec.onend=()=>setStatus('Transcription session ended.');rec.start();setStatus('Listening for speech…')
 }
 async function exportClip(seg){
  if(!video)return;resetError();setBusy(true);setProgress(0);setStatus('Loading video engine…')
  try{
   const ff=await getFFmpeg(setProgress);const ext=(video.name.split('.').pop()||'mp4').toLowerCase().replace('mov','mov')
   await ff.writeFile(`input.${ext}`,await fetchFile(video))
   const [w,h]=ratio==='9:16'?[720,1280]:ratio==='1:1'?[1080,1080]:[1280,720]
   const vf=`scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h},setsar=1${filter==='mono'?',hue=s=0':filter==='warm'?',colorbalance=rs=.08:gs=.02':filter==='contrast'?',eq=contrast=1.18:saturation=1.1':''}`
   let args=['-ss',String(seg.start),'-i',`input.${ext}`,'-t',String(Math.max(1,seg.end-seg.start))]
   if(captions){
    const png=await makeCaptionPng(seg.caption,w,h);await ff.writeFile('caption.png',await fetchFile(png))
    args.push('-loop','1','-i','caption.png','-filter_complex',`[0:v]${vf}[base];[1:v]format=rgba[cap];[base][cap]overlay=0:0:shortest=1[outv]`,'-map','[outv]')
   }else args.push('-vf',vf)
   args.push('-r','30','-c:v','libx264','-preset','ultrafast','-crf','25','-c:a','aac','-b:a','128k','-movflags','+faststart','clip.mp4')
   setStatus('Rendering MP4 in your browser…');await ff.exec(args)
   const data=await ff.readFile('clip.mp4');const blob=new Blob([data.buffer],{type:'video/mp4'});const id=uid()
   const item={id,name:`${project.name}-${formatTime(seg.start).replace(':','-')}.mp4`,blob,createdAt:Date.now(),type:'clip'}
   const updated={...project,clips:[...(project.clips||[]),{...seg,exportId:id}],exports:[...(project.exports||[]),item]}
   await saveProject(updated);setProject(updated);await refresh()
   downloadBlob(blob,item.name);setStatus('Export complete — saved to My Work.')
  }catch(e){setError(`Export failed: ${e.message||e}. Try a shorter or smaller source video.`)}
  finally{setBusy(false)}
 }
 async function makeStudio(){
  if(!studioFiles.length){setError('Add at least one video clip first.');return}
  resetError();setBusy(true);setProgress(0);setStatus('Preparing beat-synced edit…')
  try{
   const ff=await getFFmpeg(setProgress);let inputs=[]
   for(let i=0;i<studioFiles.length;i++){const f=studioFiles[i],ext=(f.name.split('.').pop()||'mp4').toLowerCase();const name=`part${i}.${ext}`;await ff.writeFile(name,await fetchFile(f));inputs.push({name,ext})}
   let beats=beatList.filter(x=>x>0);let durations=[]
   for(let i=0;i<inputs.length;i++){durations.push(beats[i+1]&&beats[i]?Math.max(1,beats[i+1]-beats[i]):4)}
   const [w,h]=ratio==='9:16'?[720,1280]:ratio==='1:1'?[1080,1080]:[1280,720]
   let args=[]
   inputs.forEach(x=>args.push('-i',x.name))
   let filters=inputs.map((x,i)=>`[${i}:v]trim=duration=${durations[i]},setpts=PTS-STARTPTS,scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h},setsar=1${filter==='mono'?',hue=s=0':filter==='warm'?',colorbalance=rs=.08:gs=.02':filter==='contrast'?',eq=contrast=1.18':''}[v${i}]`)
   filters.push(inputs.map((x,i)=>`[v${i}]`).join('')+`concat=n=${inputs.length}:v=1:a=0[outv]`)
   args.push('-filter_complex',filters.join(';'),'-map','[outv]')
   if(audio){await ff.writeFile('music',await fetchFile(audio));args.push('-i','music','-map',`${inputs.length}:a:0`,'-shortest')}
   args.push('-c:v','libx264','-preset','ultrafast','-crf','25','-pix_fmt','yuv420p','-c:a','aac','-movflags','+faststart','studio.mp4')
   setStatus('Rendering your edit…');await ff.exec(args)
   const data=await ff.readFile('studio.mp4'),blob=new Blob([data.buffer],{type:'video/mp4'}),id=uid()
   const item={id,name:`${project.name||'clipforge'}-studio.mp4`,blob,createdAt:Date.now(),type:'studio'}
   const updated={...project,id:project.id||uid(),name:project.name||'Studio edit',kind:'studio',exports:[...(project.exports||[]),item]}
   await saveProject(updated);setProject(updated);await refresh();downloadBlob(blob,item.name);setStatus('Studio export complete — saved to My Work.')
  }catch(e){setError(`Studio export failed: ${e.message||e}. Try fewer/smaller clips.`)}
  finally{setBusy(false)}
 }
 async function chooseAudio(file){if(!file)return;setAudio(file);if(project?.id){const next={...project,sourceAudio:file};setProject(next);await persist(next)}try{setStatus('Detecting audio peaks…');const b=await detectBeats(file);setBeatList(b);setStatus(`${b.length} strong audio peaks detected.`)}catch(e){setError('Could not decode this audio file. Try MP3 or WAV.')}}
 function downloadBlob(blob,name){const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),3000)}
 async function openProject(p){setProject(p);setTab('workspace');setMode(p.kind==='studio'?'studio':'clip');if(p.kind==='clip'&&p.sourceBlob){setVideo(p.sourceBlob);setVideoUrl(URL.createObjectURL(p.sourceBlob));try{setDuration(await getDuration(p.sourceBlob));setSegments(p.clips?.length?p.clips:suggestSegments(await getDuration(p.sourceBlob)))}catch{}}if(p.kind==='studio'&&p.sourceFiles){setStudioFiles(p.sourceFiles);if(p.sourceAudio)setAudio(p.sourceAudio)}setStatus('Project restored from this browser’s local storage.') }
 async function removeProject(p){await deleteProject(p.id);refresh()}
 async function addFiles(list){const selected=Array.from(list||[]);setStudioFiles(selected);const next={...blank,id:uid(),name:'Beat-sync edit',kind:'studio',sourceFiles:selected,sourceAudio:audio||null,exports:[]};setProject(next);await persist(next)}
 const totalExports=projects.reduce((n,p)=>n+(p.exports?.length||0),0)
 return <div className="app-shell">
  <aside className="sidebar"><div className="brand"><div className="brand-mark"><Scissors size={20}/></div><span>clipforge</span><small>LOCAL STUDIO</small></div>
   <div className="nav-label">CREATE</div>
   <button className={`nav-item ${mode==='clip'?'active':''}`} onClick={()=>{setMode('clip');setTab('workspace')}}><Scissors/>Clipping</button>
   <button className={`nav-item ${mode==='studio'?'active':''}`} onClick={()=>{setMode('studio');setTab('workspace')}}><Clapperboard/>Studio</button>
   <div className="nav-label work-label">YOUR SPACE</div>
   <button className={`nav-item ${tab==='work'?'active':''}`} onClick={()=>setTab('work')}><FolderOpen/>My Work <span className="count">{projects.length}</span></button>
   <div className="sidebar-bottom"><div className="local-pill"><span/>100% local workflow</div><p>Your media stays in this browser. No account required.</p><div className="version">CLIPFORGE · V1.0</div></div>
  </aside>
  <main className="main">
   <header className="topbar"><div className="crumb">Workspace <span>/</span> <b>{tab==='work'?'My Work':mode==='clip'?'Clipping':'Studio'}</b></div><div className="top-right"><span className="privacy"><span/> PRIVATE BY DESIGN</span><div className="avatar">CF</div></div></header>
   {tab==='work'?<section className="content"><div className="page-heading"><div><div className="eyebrow">YOUR LOCAL LIBRARY</div><h1>My Work<span className="muted-dot">.</span></h1><p>Projects and exports saved on this device.</p></div><button className="primary" onClick={()=>{setTab('workspace');setMode('clip')}}><Plus size={17}/> New project</button></div>
    {projects.length===0?<div className="empty-state"><FolderOpen size={34}/><h3>Your workspace is empty</h3><p>Create a clip or edit in Studio. Your work will appear here automatically.</p><button className="secondary" onClick={()=>setTab('workspace')}>Start creating <ArrowRight size={16}/></button></div>:
    <div className="work-grid">{projects.map(p=><article className="work-card" key={p.id}><div className="work-thumb"><Film size={28}/><span>{p.kind==='studio'?'STUDIO EDIT':'CLIPPING PROJECT'}</span></div><div className="work-info"><b>{p.name}</b><small>{new Date(p.updatedAt||p.createdAt).toLocaleString()} · {p.exports?.length||0} export(s)</small><div className="work-actions"><button onClick={()=>openProject(p)}>Open project</button><button className="icon-btn danger" title="Delete project" onClick={()=>removeProject(p)}><Trash2 size={15}/></button></div>{(p.exports||[]).map(x=><button className="export-link" key={x.id} onClick={()=>downloadBlob(x.blob,x.name)}><Download size={14}/>{x.name}</button>)}</div></article>)}</div>}
   </section>:<section className="content">
    <div className="page-heading"><div><div className="eyebrow">{mode==='clip'?'LONG-FORM → SHORT-FORM':'MULTI-CLIP EDITOR'}</div><h1>{mode==='clip'?'Find the moment.':'Make the moment.'}<span className="muted-dot">.</span></h1><p>{mode==='clip'?'Turn long videos into scroll-stopping vertical clips.':'Build a rhythm-driven edit from your clips and soundtrack.'}</p></div><div className="heading-tag"><Sparkles size={14}/> FREE · NO SIGN-UP</div></div>
    <div className="mode-tabs"><button className={mode==='clip'?'selected':''} onClick={()=>setMode('clip')}><Scissors size={16}/> Clipping</button><button className={mode==='studio'?'selected':''} onClick={()=>setMode('studio')}><Clapperboard size={16}/> Studio</button></div>
    {mode==='clip'?<><div className="panel upload-panel"><div className="panel-head"><div><span className="step">01</span><b>Bring in your video</b><p>Upload a video from your device to get started.</p></div><span className="supported">MP4 · MOV · WEBM</span></div>
      <input ref={inputRef} type="file" accept="video/mp4,video/quicktime,video/webm" hidden onChange={e=>loadVideo(e.target.files?.[0])}/>
      <div className="dropzone" onClick={()=>inputRef.current?.click()}><div className="upload-icon"><Upload size={22}/></div><b>Drop your video here, or <u>browse files</u></b><span>Local processing · Your video never leaves this browser</span></div>
      <div className="url-row"><span><LinkIcon size={15}/> Or import a direct video URL</span><div><input value={urlInput} onChange={e=>setUrlInput(e.target.value)} placeholder="https://example.com/video.mp4"/><button className="secondary small" onClick={importUrl}>Import</button></div></div>
     </div>
     {video&&<><div className="media-summary"><div className="file-icon"><Film/></div><div><b>{video.name}</b><small>{formatTime(duration)} · {(video.size/1024/1024).toFixed(1)} MB</small></div><button className="icon-btn" onClick={()=>{setVideo(null);setVideoUrl('');setSegments([])}}><RefreshCw size={16}/></button></div>
      <div className="section-row"><div><span className="step">02</span><b>Suggested moments</b><p>Review and fine-tune each segment before exporting.</p></div><button className="text-button" onClick={useSpeech}><AudioLines size={15}/> Transcribe speech</button></div>
      {speech&&<div className="transcript"><Subtitles size={15}/><span>{speech}</span></div>}
      <div className="clip-grid">{segments.map((s,i)=><article className="clip-card" key={s.id}><div className="clip-preview"><video src={videoUrl} controls playsInline/><div className="score"><Sparkles size={12}/>{s.score}<small>/100</small></div><span className="clip-number">CLIP 0{i+1}</span></div><div className="clip-body"><div className="clip-title">{s.caption}</div><div className="time-inputs"><label>IN <input type="number" min="0" max={duration} step=".5" value={s.start.toFixed(1)} onChange={e=>updateSegment(s.id,'start',e.target.value)}/></label><label>OUT <input type="number" min="0" max={duration} step=".5" value={s.end.toFixed(1)} onChange={e=>updateSegment(s.id,'end',e.target.value)}/></label></div><div className="range-wrap"><input aria-label="Clip start" type="range" min="0" max={Math.max(1,duration)} step=".5" value={s.start} onChange={e=>updateSegment(s.id,'start',e.target.value)}/><input aria-label="Clip end" type="range" min="0" max={Math.max(1,duration)} step=".5" value={s.end} onChange={e=>updateSegment(s.id,'end',e.target.value)}/></div><button className="export-btn" disabled={busy||s.end<=s.start} onClick={()=>exportClip(s)}><Download size={15}/> Export clip</button></div></article>)}</div>
      <div className="panel settings-panel"><div className="panel-head"><div><span className="step">03</span><b>Output settings</b><p>Choose the format for your short-form platforms.</p></div></div><Settings ratio={ratio} setRatio={setRatio} captions={captions} setCaptions={setCaptions} filter={filter} setFilter={setFilter}/></div>
     </>}
    </>:<><div className="panel upload-panel"><div className="panel-head"><div><span className="step">01</span><b>Add your video clips</b><p>Select multiple short videos. They will be sequenced on detected audio peaks.</p></div><span className="supported">MULTIPLE FILES</span></div><input ref={multiRef} type="file" multiple accept="video/*" hidden onChange={e=>addFiles(e.target.files)}/><div className="dropzone compact" onClick={()=>multiRef.current?.click()}><div className="upload-icon"><Plus size={22}/></div><b>Add multiple video clips</b><span>{studioFiles.length?`${studioFiles.length} clips selected`:'Choose or drop video files from your device'}</span></div>{studioFiles.map((f,i)=><div className="file-row" key={i}><Film size={15}/>{f.name}<small>{(f.size/1048576).toFixed(1)} MB</small></div>)}</div>
     <div className="panel studio-panel"><div className="panel-head"><div><span className="step">02</span><b>Choose your soundtrack</b><p>Upload music to detect strong audio peaks for cut points.</p></div></div><input ref={audioRef} type="file" accept="audio/*" hidden onChange={e=>chooseAudio(e.target.files?.[0])}/><button className="audio-upload" onClick={()=>audioRef.current?.click()}><Music2 size={19}/><span>{audio?audio.name:'Choose an audio track (MP3, WAV, etc.)'}</span><Upload size={16}/></button>{beatList.length>0&&<div className="beat-status"><AudioLines size={15}/> Detected {beatList.length} audio peaks · {beatList.slice(0,8).map(formatTime).join(' · ')}</div>}<label className="field-label">Describe the edit vibe</label><textarea value={prompt} onChange={e=>setPrompt(e.target.value)} placeholder="e.g. Fast-paced sports montage, cut on the beat drops, warm cinematic look…"/></div>
     <div className="panel settings-panel"><div className="panel-head"><div><span className="step">03</span><b>Customize your edit</b><p>Choose the canvas and visual treatment.</p></div></div><Settings ratio={ratio} setRatio={setRatio} captions={captions} setCaptions={setCaptions} filter={filter} setFilter={setFilter}/><button className="primary full" disabled={busy||!studioFiles.length} onClick={makeStudio}><Sparkles size={16}/> Create beat-sync edit <ArrowRight size={16}/></button></div>
    </>}
    {(busy||status||error)&&<div className={`status-box ${error?'is-error':''}`}>{busy?<LoaderCircle className="spin" size={17}/>:error?<AlertCircle size={17}/>:<CheckCircle2 size={17}/>}<div><b>{error?'Something needs attention':status||'Ready'}</b>{busy&&<div className="progress"><span style={{width:`${progress}%`}}/></div>}{error&&<p>{error}</p>}</div></div>}
    <footer className="footer"><span>CLIPFORGE STUDIO</span><span>Everything runs locally on your device <span className="green-dot">●</span></span></footer>
   </section>}
  </main>
 </div>
}
function Settings({ratio,setRatio,captions,setCaptions,filter,setFilter}){return <div className="settings-grid"><div><label className="field-label">Aspect ratio</label><div className="choice-row">{['9:16','1:1','16:9'].map(x=><button key={x} className={ratio===x?'chosen':''} onClick={()=>setRatio(x)}>{x}</button>)}</div></div><div><label className="field-label">Visual filter</label><select value={filter} onChange={e=>setFilter(e.target.value)}><option value="none">Original</option><option value="contrast">Cinematic contrast</option><option value="warm">Warm</option><option value="mono">Black & white</option></select></div><label className="toggle-row"><span><Subtitles size={16}/> Animated captions <small>Caption rendering is a basic overlay-ready setting.</small></span><input type="checkbox" checked={captions} onChange={e=>setCaptions(e.target.checked)}/></label></div>}
export default App
