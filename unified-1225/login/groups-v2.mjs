// These operations run inside v653's existing communityRequest.
// The client keeps ownership of the session token, expiry checks and fetcher.
const prefix='groups_v2_'
const UUID=/^[\da-f]{8}-[\da-f]{4}-[1-8][\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i
const kinds=new Set(['MESSAGE','NOTICE','POLL','EVENT','GROUP_BUY'])
const get={matches:[],feed:['before','pinsOnly'],events:['after','waitMs'],card:['kind','itemId']}
const post={match:[],accept:['inviteId'],presence:[],read:['kind','throughSeq'],
  pin:['itemId','pinned'],publish:['kind','requestId','payload'],respond:['kind','requestId','payload']}
const plain=v=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&
  (Object.getPrototypeOf(v)===Object.prototype||Object.getPrototypeOf(v)===null)
const check=ok=>{if(!ok)throw Object.assign(Error('소모임 요청 값을 확인해 주세요.'),{status:400,code:'INVALID_GROUP_REQUEST'})}
const uuid=v=>{check(typeof v==='string'&&UUID.test(v));return v.toLowerCase()}

export function groupV2Spec(operation,input={}){
  if(typeof operation!=='string'||!operation.startsWith(prefix))return
  const op=operation.slice(prefix.length)
  const read=Object.hasOwn(get,op)
  check((read||Object.hasOwn(post,op))&&plain(input))
  const fields=read?get[op]:post[op]
  const room=!['match','matches','accept'].includes(op)
  const keys=room?[...fields,'roomId','admissionId']:fields
  check(Object.keys(input).every(k=>keys.includes(k)))
  const params={},headers={}
  if(room){
    params.roomId=uuid(input.roomId)
    headers['x-community-admission']=uuid(input.admissionId)
  }
  for(const k of fields){
    let v=input[k]
    if(v===undefined&&['before','after','waitMs','pinsOnly'].includes(k))continue
    if(k.endsWith('Id'))v=uuid(v)
    else if(k==='kind'){
      check(kinds.has(v))
      if(op==='card')check(v!=='MESSAGE')
      if(op==='read')check(v!=='GROUP_BUY')
      if(op==='respond')check(['EVENT','POLL','GROUP_BUY'].includes(v))
    }
    else if(k==='pinsOnly')check(v===1&&input.before===undefined)
    else if(k==='pinned')check(typeof v==='boolean')
    else if(k==='payload')check(plain(v))
    else check(Number.isSafeInteger(v)&&v>=(['after','waitMs'].includes(k)?0:1)&&(k!=='waitMs'||v<=9000))
    params[k]=v
  }
  const path='/api/community/groups-v2/'+op
  if(!read)return {path,method:'POST',headers,json:params}
  const query=new URLSearchParams(params)
  return {path:path+(query.size?'?'+query:''),method:'GET',headers}
}

// Cursors are scoped to a single admission and discarded when the room closes.
// An event invalidates the existing projection. Only the existing visible-message
// logic is permitted to move the read cursor.
export function watchGroup({client,scope,current,onEvents,onDenied,onReady,visibility=document}){
  const {roomId,admissionId}=scope
  const base={roomId,admissionId}
  let active=true,run=null,cursor,poll,heartbeat,backoff=1000
  const valid=token=>active&&run===token&&!token.signal.aborted&&current()&&visibility.visibilityState!=='hidden'
  function pause(){
    clearTimeout(poll)
    clearTimeout(heartbeat)
    run?.abort()
    run=null
  }
  function stop(){
    active=false
    pause()
    visibility.removeEventListener('visibilitychange',restart)
  }
  function denied(error,token){
    if(!valid(token))return true
    if(![401,403,404,405].includes(error?.status))return false
    stop()
    if([401,403].includes(error.status))onDenied(error)
    return true
  }
  async function beat(token){
    if(!valid(token))return
    try{await client.communityRequest('groups_v2_presence',base,{signal:token.signal})}
    catch(error){if(denied(error,token))return}
    if(valid(token))heartbeat=setTimeout(()=>void beat(token),25000)
  }
  async function next(token){
    if(!valid(token))return
    let wait=180
    try{
      const result=await client.communityRequest('groups_v2_events',{
        ...base,...(cursor===undefined?{waitMs:0}:{after:cursor,waitMs:7000})
      },{signal:token.signal})
      if(!valid(token))return
      if(!Array.isArray(result?.events)||!Number.isSafeInteger(result.cursor)||result.cursor<(cursor??0))throw Error('EVENT_STREAM_INVALID')
      if(cursor===undefined)onReady?.()
      if(result.events.length)await onEvents(result.events)
      if(!valid(token))return
      cursor=result.cursor
      backoff=1000
      if(result.hasMore)wait=20
    }catch(error){
      if(denied(error,token))return
      wait=backoff
      backoff=Math.min(30000,backoff*2)
    }
    if(valid(token))poll=setTimeout(()=>void next(token),wait)
  }
  function restart(){
    pause()
    if(!active||!current()||visibility.visibilityState==='hidden')return
    run=new AbortController()
    void beat(run)
    void next(run)
  }
  visibility.addEventListener('visibilitychange',restart)
  restart()
  return stop
}

// Keep membership requests independent of the old trial and local demo.
export function mountGroupInvitations({client,slot,current,onChanged,onError}){
  const controller=new AbortController()
  const live=()=>!controller.signal.aborted&&current()
  let busy=false
  function render(data){
    if(!live())return
    slot.replaceChildren()
    slot.hidden=true
    if(!Array.isArray(data?.invitations))return
    for(const row of data.invitations){
      if(typeof row?.name!=='string'||!UUID.test(row.inviteId??''))continue
      const button=slot.ownerDocument.createElement('button')
      button.type='button'
      button.className='small-button'
      button.textContent=row.name+' 참여하기'
      button.style.cssText='display:block;width:100%;white-space:normal;overflow-wrap:anywhere;margin:4px 0'
      button.addEventListener('click',async()=>{
        if(!live()||busy)return
        busy=true
        button.disabled=true
        try{
          const updated=await client.communityRequest('groups_v2_accept',{inviteId:row.inviteId},{signal:controller.signal})
          if(live()){render(updated);await onChanged()}
        }catch(error){
          if(live())onError(error)
        }finally{busy=false;button.disabled=false}
      })
      slot.append(button)
      slot.hidden=false
    }
  }
  slot.hidden=true
  void client.communityRequest('groups_v2_matches',{},{signal:controller.signal})
    .then(render).catch(error=>{if(live()&&error?.status===401)onError(error)})
  return ()=>{controller.abort();slot.replaceChildren();slot.hidden=true}
}

// One instance per room admission. The header node and in-flight operations
// belong to this instance and cannot be reused by the next room.
export function mountGroupPins({client,scope,head,current,open,onError,onDenied}){
  const {roomId,admissionId}=scope
  const groupTypes=['CLINICAL_COMMUNITY','REFERRAL_COMMUNITY','ENTERPRISE_COMMUNITY','STAFF_COMMUNITY']
  if(!groupTypes.includes(scope.room?.roomKind)||!current())return null
  const base={roomId,admissionId}
  const life=new AbortController()
  const doc=head.ownerDocument
  const bar=doc.createElement('div')
  const live=()=>!life.signal.aborted&&current()&&scope.roomId===roomId&&scope.admissionId===admissionId&&groupTypes.includes(scope.room?.roomKind)
  const manager=()=>live()&&['OWNER','MODERATOR'].includes(scope.room.role)
  bar.className='group-notice-pin'
  bar.setAttribute('aria-live','polite')
  bar.style.cssText='display:none;flex:none;align-items:center;gap:6px;padding:5px 12px;background:#f1f6ff;border-bottom:1px solid #d6e4ff;min-width:0'
  head.after(bar)
  const controls=new Map()
  let seq=0,busy=false,selected=null
  function button(text,click){
    const b=doc.createElement('button')
    b.type='button'
    b.className='small-button'
    b.textContent=text
    b.addEventListener('click',click)
    return b
  }
  function update(){
    bar.replaceChildren()
    bar.style.display='none'
    if(!live())return
    for(const [b,id] of controls){
      if(!b.isConnected){controls.delete(b);continue}
      b.hidden=!manager()
      b.disabled=!manager()||busy||selected?.id===id
      b.textContent=selected?.id===id?'고정 중':'상단 고정'
    }
    if(!selected)return
    const {id,title}=selected
    const show=button('고정 공지 · '+title,()=>{if(live()&&selected?.id===id)open(id)})
    show.setAttribute('title',title)
    show.style.cssText='min-width:0;flex:1;display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-align:left;color:#1d4ed8;min-height:40px;background:transparent;border:none'
    bar.append(show)
    if(manager()){
      const clear=button('고정 해제',()=>change(id,false))
      clear.disabled=busy
      clear.style.cssText='flex:none;white-space:nowrap;min-height:40px'
      bar.append(clear)
    }
    bar.style.display='flex'
  }
  function report(error,mutation=false){
    if(!live()||error?.name==='AbortError')return
    selected=null
    update()
    if(error?.status===401||(error?.status===403&&!mutation))onDenied(error)
    else onError(error)
  }
  async function refresh(){
    if(!live())return
    const generation=++seq
    try{
      const result=await client.communityRequest('groups_v2_feed',{...base,pinsOnly:1},{signal:life.signal})
      if(!live()||seq!==generation)return
      const pin=result?.pinned
      if(pin!==null&&(!UUID.test(pin?.id??'')||typeof pin?.title!=='string'))throw Error('INVALID_PIN')
      selected=pin?{id:pin.id,title:pin.title.slice(0,120)}:null
      update()
    }catch(error){if(seq===generation)report(error)}
  }
  async function change(itemId,pinned){
    if(!manager()||busy||(!pinned&&selected?.id!==itemId)||!UUID.test(itemId))return
    busy=true
    ++seq
    update()
    try{
      await client.communityRequest('groups_v2_pin',{...base,itemId,pinned},{signal:life.signal})
      if(live())await refresh()
    }catch(error){report(error,true)}
    finally{busy=false;if(live())update()}
  }
  function control(itemId){
    if(!manager()||!UUID.test(itemId))return null
    const pinned=selected?.id===itemId
    const b=button(pinned?'고정 중':'상단 고정',()=>{if(b.isConnected)return change(itemId,true)})
    b.disabled=busy||pinned
    controls.set(b,itemId)
    return b
  }
  function dispose(){
    life.abort()
    for(const b of controls.keys()){b.disabled=true;b.hidden=true}
    controls.clear()
    bar.remove()
  }
  return {dispose,refresh,control,syncRole:update}
}
