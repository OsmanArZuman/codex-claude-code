import { createServer } from 'node:http'
import { isIP, SocketAddress } from 'node:net'
import { closeSync, mkdirSync, openSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { dirname, extname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { DatabaseSync } from 'node:sqlite'
import { fail, schema } from './core.mjs'
import { authenticated, handleAccounts } from './accounts.mjs'
import { socialSchema, handleSocial } from './social.mjs'
import { messageSchema, handleMessages } from './messages.mjs'
import { clanSchema, handleClans } from './clans.mjs'
import { discoverProfiles, handleModeration } from './moderation.mjs'

const project = fileURLToPath(new URL('../',import.meta.url))
const staticTypes = new Map(Object.entries({
  '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.css':'text/css; charset=utf-8',
  '.txt':'text/plain; charset=utf-8', '.vtt':'text/vtt; charset=utf-8', '.mp4':'video/mp4', '.pdf':'application/pdf',
  '.png':'image/png', '.webp':'image/webp', '.woff2':'font/woff2', '.webmanifest':'application/manifest+json',
}))
const local = new Set(['localhost','127.0.0.1','[::1]'])
const csp = "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; media-src 'self' blob:; connect-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"

function publicFiles(dir, files=new Map(), prefix='') {
  for (const entry of readdirSync(dir,{withFileTypes:true})) {
    const relative = prefix + '/' + entry.name
    if (entry.isDirectory()) publicFiles(join(dir,entry.name),files,relative)
    else if (entry.isFile() && staticTypes.has(extname(entry.name))) files.set(relative, readFileSync(join(dir,entry.name)))
  }
  return files
}

function serveStatic(res, req, url, files) {
  if (!['GET','HEAD'].includes(req.method)) fail(405,'Bu işlem desteklenmiyor.')
  const path = url.pathname === '/' ? '/index.html' : url.pathname
  const payload = files.get(path)
  if (!payload) fail(404,'Sayfa bulunamadı.')
  const headers = { 'Content-Type': staticTypes.get(extname(path)), 'Cache-Control': 'no-cache' }
  let stream = payload
  let status = 200
  if (/\.(mp4|pdf)$/.test(path)) {
    headers['Accept-Ranges']='bytes'
    const range = req.headers.range
    if (range !== undefined) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(range)
      const start = match?.[1] ? Number(match[1]) : Math.max(0, payload.length - Number(match?.[2]))
      const end = match?.[1] && match[2] ? Math.min(payload.length-1, Number(match[2])) : payload.length-1
      if (!match || (!match[1]&&!match[2]) || start> end || start>=payload.length) {
        res.writeHead(416, {...headers,'Content-Range':'bytes */'+payload.length}).end()
        return
      }
      status=206
      stream=payload.subarray(start,end+1)
      headers['Content-Range']='bytes '+start+'-'+end+'/'+payload.length
    }
  }
  headers['Content-Length']=stream.length
  res.writeHead(status,headers).end(req.method==='HEAD' ? undefined : stream)
}

async function jsonBody(req) {
  if (!/^application\/json(?:\s*;[^\r\n]*)?$/i.test(req.headers['content-type'] ?? '')) fail(415,'JSON isteği gerekli.')
  if (Number(req.headers['content-length']) > 40_000) fail(413,'İstek çok büyük.')
  const chunks=[]
  let size=0
  for await (const chunk of req) {
    size+=chunk.byteLength
    if (size>40_000) fail(413,'İstek çok büyük.')
    chunks.push(chunk)
  }
  if (!size) return {}
  let parsed
  try { parsed=JSON.parse(Buffer.concat(chunks).toString('utf8')) }
  catch { fail(400,'JSON içeriği geçersiz.') }
  if (parsed===null || typeof parsed!=='object' || Array.isArray(parsed)) fail(400,'JSON nesnesi gerekli.')
  return parsed
}

function limiter() {
  const buckets = new Map()
  return (key,max,seconds) => {
    const now=Date.now()/1000
    let bucket=buckets.get(key)
    if (!bucket || bucket.until<=now) {
      if (buckets.size>=10_000) {
        for (const [id,item] of buckets) if (item.until<=now) buckets.delete(id)
        if (buckets.size>=10_000) fail(429,'Sunucu yoğun. Tekrar dene.')
      }
      bucket={count:0,until:now+seconds}
      buckets.set(key,bucket)
    }
    if (++bucket.count>max) fail(429,'Çok fazla istek gönderildi. Biraz sonra tekrar dene.')
  }
}

function normalizeIp(value) {
  if (typeof value !== 'string' || value.includes('%')) return null
  const version = isIP(value)
  if (!version) return null
  const address = new SocketAddress({ address: value, family: `ipv${version}` }).address
  return address.startsWith('::ffff:') && isIP(address.slice(7)) === 4 ? address.slice(7) : address
}

function requestIp(req, trustedProxy) {
  const peer = normalizeIp(req.socket.remoteAddress)
  if (!trustedProxy || peer !== trustedProxy) return peer ?? 'local'

  // This header must be overwritten by the explicitly trusted proxy.
  const forwarded = req.headersDistinct['x-real-ip']
  const client = forwarded?.length === 1 ? normalizeIp(forwarded[0]) : null
  if (!client) fail(400, 'İstemci adresi doğrulanamadı.')
  return client
}

export function openDatabase(path) {
  if (path!==':memory:') {
    mkdirSync(dirname(resolve(path)),{recursive:true,mode:0o700})
    try { closeSync(openSync(path,'wx',0o600)) }
    catch (error) { if (error.code !== 'EEXIST') throw error }
  }
  const db=new DatabaseSync(path)
  try {
    db.exec('PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON')
    db.exec(schema)
    for (const sql of [socialSchema,messageSchema,clanSchema]) db.exec(sql)
    return db
  } catch (error) {
    db.close()
    throw error
  }
}

export async function startServer({
  databasePath=join(project,'.academy/community.sqlite'), staticDir=join(project,'dist'),
  host='127.0.0.1',port=4178,publicOrigin,registration='closed',registrationCode='',allowInsecureLocal=true,trustedProxy,
}={}) {
  if (!['open','closed','invite'].includes(registration)) throw new Error('Kayıt modu geçersiz.')
  if (registration==='invite' && registrationCode.length<16) throw new Error('Davet kodu en az 16 karakter olmalı.')
  if (publicOrigin) {
    const origin = new URL(publicOrigin)
    if (origin.protocol!=='https:' || origin.origin !== publicOrigin) throw new Error('Yayın kökeni tam bir HTTPS origin olmalı.')
    if (registration==='open') throw new Error('Herkese açık kayıt bu sürümün HTTPS dağıtımında kapalı.')
  } else if (!allowInsecureLocal || !local.has(host)) throw new Error('Yerel test dışında HTTPS yayın kökeni gerekli.')
  const proxyIp = normalizeIp(trustedProxy)
  if (trustedProxy !== undefined && (!publicOrigin || !proxyIp)) {
    throw new Error('Güvenilen vekil sunucu için HTTPS yayın kökeni ve tek bir IP adresi gerekli.')
  }

  if (!statSync(join(staticDir,'index.html'),{throwIfNoEntry:false})?.isFile()) throw new Error('Önce npm run build çalıştır.')
  const files=publicFiles(staticDir)
  const db=openDatabase(databasePath)
  const rate=limiter()
  const json=(res,status,result) => {
    res.setHeader('Content-Type','application/json; charset=utf-8')
    res.setHeader('Cache-Control','no-store')
    res.writeHead(status).end(JSON.stringify(result))
  }
  const server=createServer({requestTimeout:15_000,headersTimeout:10_000,maxHeaderSize:16_384},async(req,res)=>{
    res.setHeader('X-Content-Type-Options','nosniff')
    res.setHeader('Referrer-Policy','no-referrer')
    res.setHeader('Content-Security-Policy',csp)
    res.setHeader('X-Frame-Options','DENY')
    res.setHeader('Permissions-Policy','camera=(), microphone=(), geolocation=()')
    if (publicOrigin) res.setHeader('Strict-Transport-Security','max-age=31536000')
    let isApi=false
    try {
      // Only explicitly configured hosts can mint or receive sessions.
      const localPort=server.address().port
      const requestHost=req.headers.host
      const expected=publicOrigin ? new URL(publicOrigin).host : requestHost
      if (!requestHost || requestHost!==expected ||
          (!publicOrigin && ![...local].some(name=>requestHost===name+':'+localPort))) fail(400,'Sunucu adresi geçersiz.')
      const origin=publicOrigin ?? 'http://'+requestHost
      const url=new URL(req.url,origin)
      if (url.origin!==origin) fail(400,'İstek adresi geçersiz.')
      isApi=url.pathname.startsWith('/api/')
      const ip=requestIp(req,proxyIp)
      if (!isApi) return serveStatic(res,req,url,files)
      const method=req.method
      if (!['GET','POST','PUT','PATCH','DELETE'].includes(method)) fail(405,'Bu yöntem desteklenmiyor.')
      const parts=url.pathname.slice(5).split('/').filter(Boolean).map(part=>decodeURIComponent(part))
      if (!parts.every(part=>/^[a-zA-Z0-9_-]{1,80}$/.test(part))) fail(400,'İstek yolu geçersiz.')
      if (parts.join('/')==='health' && method==='GET') return json(res,200,{ok:true})
      rate('api:'+ip,400,60)
      if (method!=='GET') {
        if (req.headers.origin!==origin) fail(403,'İstek kaynağı doğrulanamadı.')
        rate('write:'+ip,100,60)
      }
      const body=method==='GET' ? {} : await jsonBody(req)
      const ctx={db,req,res,method,parts,query:url.searchParams,body,secure:Boolean(publicOrigin),registration,registrationCode}
      const user=authenticated(ctx)
      ctx.user=user
      ctx.limit=(key,max,window,identifier='')=>{
        rate(key+':ip:'+ip,max,window)
        if (identifier || user) rate(key+':id:'+(identifier || user.id),max,window)
      }
      const result=await handleAccounts(ctx)
      if (result!==undefined) return json(res,200,result)
      if (!user) fail(401,'Topluluğu kullanmak için giriş yap.')
      for (const handle of [handleModeration,handleSocial,handleMessages,handleClans,discoverProfiles]) {
        const response=handle(ctx)
        if (response!==undefined) return json(res,200,response)
      }
      fail(404,'İşlem bulunamadı.')
    } catch (error) {
      const status=(error instanceof URIError ? 400 : Number(error.statusCode)) || 500
      if (status===500) console.error('academy request error', error.code ?? error.name)
      if (res.destroyed || res.headersSent) return
      const message=status>=500 ? 'Sunucu işlemi tamamlayamadı.' : error instanceof URIError ? 'İstek yolu geçersiz.' : error.message
      if (isApi) return json(res,status,{error:message})
      res.writeHead(status,{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store'}).end(message)
    }
  })
  server.on('close',()=>db.close())
  await new Promise((ready,reject)=>{
    server.once('error',reject)
    server.listen(port,host,()=>{ server.off('error',reject); ready() })
  }).catch(error=>{ db.close(); throw error })
  return server
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href===import.meta.url) {
  const server=await startServer({
    databasePath:process.env.ACADEMY_DB,
    host:process.env.ACADEMY_HOST,
    port:process.env.PORT ? Number(process.env.PORT) : undefined,
    publicOrigin:process.env.ACADEMY_ORIGIN,
    trustedProxy:process.env.ACADEMY_TRUSTED_PROXY,
    registration:process.env.ACADEMY_REGISTRATION,
    registrationCode:process.env.ACADEMY_REGISTRATION_CODE,
  })
  console.log('Agent Academy listening on port '+server.address().port)
  for (const signal of ['SIGTERM','SIGINT']) process.once(signal,()=>server.close())
}
