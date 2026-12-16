/* USAR COL-18 · Conexión de la app con Firebase (usuarios y base de datos).
   Reemplaza al servidor de Google Apps Script: la app sigue llamando las mismas
   funciones (login, guardar, listar, guardarFormato…) y aquí se resuelven con Firebase. */
(function(){
"use strict";
const CFG = window.FIREBASE_CONFIG;
window.ES_FIREBASE = true;
if(!CFG || !window.firebase){ console.error("Falta la configuración de Firebase"); return; }
firebase.initializeApp(CFG);
const auth = firebase.auth(), db = firebase.firestore();
if(window.FB_EMULADOR){
  auth.useEmulator("http://127.0.0.1:9099", {disableWarnings:true});
  db.useEmulator("127.0.0.1", 8080);
}
try{ db.enablePersistence({synchronizeTabs:true}).catch(()=>{}); }catch(e){}

/* ---------- Listas de campos (las mismas del servidor de Google) ---------- */
const VISIBLES = ["cedula", "nombres", "apellidos", "nacimiento", "rh", "celular", "correo", "alergias", "emerNombre", "emerTel", "emerParentesco", "rango", "anios", "profesion", "cursos", "experiencia", "idiomas", "rol", "fotoId", "registrado", "actualizado", "edad", "genero", "direccion", "estSup", "nivelAcad", "areaConoc", "areaOtra", "institucion", "pasaporte", "pasVigente", "pasVence", "visa", "visaPaises", "visaTipo", "visaVence", "licencia", "licCategoria", "licIntl", "idiomasExt", "nivelIngles", "vinculacion", "componente", "eps", "planComp", "planCual", "arl", "pension", "vFA", "vFAf", "vHB", "vHBf", "vDPT", "vDPTf", "vTet", "vTetf", "vInf", "vInff", "covidTuvo", "covidVac", "covidNombre", "covidDosis", "covid1", "covid2", "covid3", "enfermedad", "enfermedadCual", "medicamentos", "dieta", "alergiaAlim", "cCBAPH", "cCSCIB", "cCSCII", "cPRIMAP", "cCRECL", "cBREC", "cTecEC", "cOpMP", "cTecMP", "cEspMP", "cAdmMP", "cConf", "cVehic", "cOfSeg", "cCuerdas", "cPatol", "cK9", "cZanjas", "cINSARAG", "tallaPantalon", "tallaCamisa", "tallaBotas"];
const EDITABLES = ["nombres", "apellidos", "nacimiento", "rh", "celular", "correo", "alergias", "emerNombre", "emerTel", "emerParentesco", "rango", "anios", "profesion", "cursos", "experiencia", "idiomas", "rol", "genero", "direccion", "estSup", "nivelAcad", "areaConoc", "areaOtra", "institucion", "pasaporte", "pasVigente", "pasVence", "visa", "visaPaises", "visaTipo", "visaVence", "licencia", "licCategoria", "licIntl", "idiomasExt", "nivelIngles", "vinculacion", "componente", "eps", "planComp", "planCual", "arl", "pension", "vFA", "vFAf", "vHB", "vHBf", "vDPT", "vDPTf", "vTet", "vTetf", "vInf", "vInff", "covidTuvo", "covidVac", "covidNombre", "covidDosis", "covid1", "covid2", "covid3", "enfermedad", "enfermedadCual", "medicamentos", "dieta", "alergiaAlim", "cCBAPH", "cCSCIB", "cCSCII", "cPRIMAP", "cCRECL", "cBREC", "cTecEC", "cOpMP", "cTecMP", "cEspMP", "cAdmMP", "cConf", "cVehic", "cOfSeg", "cCuerdas", "cPatol", "cK9", "cZanjas", "cINSARAG", "tallaPantalon", "tallaCamisa", "tallaBotas"];
const PRIVADOS = new Set(["direccion", "eps", "planComp", "planCual", "arl", "pension", "vFA", "vFAf", "vHB", "vHBf", "vDPT", "vDPTf", "vTet", "vTetf", "vInf", "vInff", "covidTuvo", "covidVac", "covidNombre", "covidDosis", "covid1", "covid2", "covid3", "enfermedad", "enfermedadCual", "medicamentos", "dieta", "alergiaAlim", "pasVence", "visaVence"]);
const QR_PUB = ["cedula", "nombres", "apellidos", "rh", "alergias", "emerNombre", "emerTel", "emerParentesco", "rango", "rol", "fotoId"];
const ADMIN_LOCAL = new Set();

const DOM = "@usar-col18.app", PRE = "col18#";
const correo = c => c + DOM;
const soloNum = v => String(v == null ? "" : v).replace(/\D/g, "");
const texto = (v, max) => String(v == null ? "" : v).trim().slice(0, max || 2000);
const ahoraBog = (conSeg) => {
  const p = new Intl.DateTimeFormat("en-CA",{timeZone:"America/Bogota",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",second:"2-digit",hour12:false}).formatToParts(new Date());
  const g = t => p.find(x=>x.type===t).value.replace(/^24$/,"00");
  return `${g("year")}-${g("month")}-${g("day")} ${g("hour")}:${g("minute")}${conSeg?":"+g("second"):""}`;
};
const horaBog = () => ahoraBog(true).slice(11);

/* Sesión */
let listoRes; const authListo = new Promise(r => listoRes = r);
auth.onAuthStateChanged(u => { listoRes(u); if(!u){ pararEscuchas(); } });
async function miCed(){
  await authListo;
  const u = auth.currentUser;
  if(!u || !u.email) throw new Error("SESION");
  return u.email.split("@")[0];
}

/* Errores de Firebase → mensajes en español */
function err(e, porDefecto){
  const c = (e && e.code) || "";
  if(c.includes("network-request-failed") || c==="unavailable") return new Error("Sin conexión con el servidor. Revisa tu internet e intenta de nuevo.");
  if(c.includes("too-many-requests")) return new Error("Demasiados intentos seguidos. Espera unos minutos e intenta de nuevo.");
  if(c==="permission-denied") return new Error(porDefecto || "No tienes permiso para esta acción.");
  if(e && e.message && !c) return e;
  return new Error(porDefecto || "Ocurrió un error. Intenta de nuevo.");
}
/* Escribe sin quedarse esperando si no hay señal: Firebase guarda el cambio y lo envía al volver internet */
function escribir(promesa, ms){
  return Promise.race([promesa.then(()=>false), new Promise(r=>setTimeout(()=>r(true), ms||6000))]);
}

/* ---------- Hoja de vida ---------- */
function edad(f){
  const m = String(f||"").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if(!m) return "";
  const h = new Date(), n = new Date(+m[1], +m[2]-1, +m[3]);
  let a = h.getFullYear() - n.getFullYear();
  if(h < new Date(h.getFullYear(), n.getMonth(), n.getDate())) a--;
  return a >= 0 && a < 120 ? String(a) : "";
}
function validar(d){
  const o = {};
  EDITABLES.forEach(c => o[c] = texto(d[c]));
  if(!o.nombres || !o.apellidos) throw new Error("Escribe nombres y apellidos.");
  if(!o.rh) throw new Error("Selecciona tu RH.");
  if(!o.celular) throw new Error("Escribe tu celular.");
  if(!o.emerNombre || !o.emerTel) throw new Error("Completa el contacto de emergencia.");
  if(!o.rol) throw new Error("Selecciona tu rol.");
  o.edad = edad(o.nacimiento);
  return o;
}
/* Separa una hoja de vida en: datos del equipo, datos privados y datos del QR público */
function partes(o){
  const pers = {}, priv = {}, pub = {};
  VISIBLES.forEach(c => { if(o[c] === undefined) return; (PRIVADOS.has(c) ? priv : pers)[c] = String(o[c] == null ? "" : o[c]); });
  QR_PUB.forEach(c => { if(o[c] !== undefined) pub[c] = String(o[c] == null ? "" : o[c]); });
  return {pers, priv, pub};
}
async function guardarPartes(ced, o){
  const {pers, priv, pub} = partes(o);
  pers.cedula = pub.cedula = ced;
  const b = db.batch();
  b.set(db.doc("personal/"+ced), pers, {merge:true});
  b.set(db.doc("privado/"+ced), priv, {merge:true});
  b.set(db.doc("publico/"+ced), pub, {merge:true});
  await escribir(b.commit(), 8000);
}
async function esAdmin(ced){
  try{ return (await db.doc("admins/"+ced).get()).exists; }catch(e){ return false; }
}
async function perfilCompleto(ced){
  const [p, q, a] = await Promise.all([
    db.doc("personal/"+ced).get(),
    db.doc("privado/"+ced).get().catch(()=>null),
    esAdmin(ced)
  ]);
  if(!p.exists) return null;
  const o = Object.assign({}, p.data(), q && q.exists ? q.data() : {});
  const r = {}; VISIBLES.forEach(c => r[c] = o[c] == null ? "" : String(o[c]));
  r.cedula = ced; r.admin = a;
  if(a) ADMIN_LOCAL.add(ced);
  return r;
}
const sinPrivados = o => { const r = {}; VISIBLES.forEach(c => { if(!PRIVADOS.has(c)) r[c] = o[c] == null ? "" : String(o[c]); }); return r; };

/* Personal en vivo (una sola lectura inicial y luego solo los cambios) */
let escPersonal = null, personal = null, personalListo = null;
function escucharPersonal(){
  if(personalListo) return personalListo;
  personalListo = new Promise((ok, no) => {
    /* La primera respuesta puede venir de la copia del celular: se espera la del servidor
       (máximo 5 s; sin señal se usa la copia guardada). */
    let listo = false; const fin = () => { if(!listo && personal){ listo = true; ok(personal); } };
    setTimeout(fin, 5000);
    escPersonal = db.collection("personal").onSnapshot({includeMetadataChanges:true}, s => {
      personal = s.docs.map(d => { const x = d.data(); return {cedula:d.id, nombres:x.nombres||"", apellidos:x.apellidos||"", rol:x.rol||"", rh:x.rh||"", fotoId:x.fotoId||""}; });
      if(!s.metadata.fromCache) fin();
      if(!listo) return;
      if(window.__fbPersonal) try{ window.__fbPersonal(personal); }catch(e){}
    }, e => { personalListo = null; no(err(e)); });
  });
  return personalListo;
}
/* Control de ingreso en vivo */
let escIngreso = null, ingEst = {}, ingHora = "", ingListo = null;
function escucharIngreso(){
  if(ingListo) return ingListo;
  ingListo = new Promise((ok, no) => {
    let listo = false, hay = false; const fin = () => { if(!listo && hay){ listo = true; ok(); } };
    setTimeout(fin, 5000);
    escIngreso = db.collection("ingreso").onSnapshot({includeMetadataChanges:true}, s => {
      const e = {}; s.docs.forEach(d => { const x = d.data(); e[d.id] = {}; if(x.boo) e[d.id].boo = x.boo; if(x.ws) e[d.id].ws = x.ws; });
      ingEst = e; ingHora = s.metadata.fromCache ? (ingHora || "sin conexión") : horaBog(); hay = true;
      if(!s.metadata.fromCache) fin();
      if(!listo) return;
      if(window.__fbIngreso) try{ window.__fbIngreso({estados:ingEst, hora:ingHora}); }catch(x){}
    }, x => { ingListo = null; no(err(x, "Tu rol no tiene acceso al control de ingreso.")); });
  });
  return ingListo;
}
function pararEscuchas(){
  if(escPersonal){ escPersonal(); escPersonal = null; } personal = null; personalListo = null;
  if(escIngreso){ escIngreso(); escIngreso = null; } ingEst = {}; ingListo = null;
}

/* ---------- Fotos ---------- */
function okFotoDato(u){ return /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(String(u||"")) && String(u).length < 650000; }
async function ponerFoto(ced, dataUrl){
  if(!okFotoDato(dataUrl)) throw new Error("La foto no es válida o es muy grande.");
  const id = "f" + Date.now();
  const b = db.batch();
  b.set(db.doc("fotos/"+ced), {d: dataUrl});
  b.set(db.doc("personal/"+ced), {cedula: ced, fotoId: id, actualizado: new Date().toISOString()}, {merge:true});
  b.set(db.doc("publico/"+ced), {cedula: ced, fotoId: id}, {merge:true});
  await escribir(b.commit(), 10000);
  return id;
}

/* ---------- Funciones que llama la app ---------- */
const F = {
  async login(cedula, pass){
    const c = soloNum(cedula);
    try{ await auth.signInWithEmailAndPassword(correo(c), PRE + String(pass||"")); }
    catch(e){
      const k = (e && e.code) || "";
      if(/invalid-credential|wrong-password|user-not-found|invalid-email|invalid-login/.test(k))
        throw new Error("Cédula o contraseña incorrecta. Si es tu primera vez en esta versión, toca «Activar mi cuenta».");
      throw err(e);
    }
    const yo = await perfilCompleto(c);
    if(!yo){ await auth.signOut(); throw new Error("No encontramos tu hoja de vida. Toca «Registrar» para crearla."); }
    return {token: auth.currentUser.uid, yo};
  },
  /* Primera vez en la versión Firebase: la persona ya tiene hoja de vida y crea su contraseña */
  async activarCuenta(cedula, pass){
    const c = soloNum(cedula); pass = String(pass||"");
    if(c.length < 5) throw new Error("Revisa el número de cédula.");
    if(pass.length < 6) throw new Error("La contraseña debe tener al menos 6 caracteres.");
    try{ await auth.createUserWithEmailAndPassword(correo(c), PRE + pass); }
    catch(e){
      if(((e&&e.code)||"").includes("email-already-in-use")) throw new Error("Esa cuenta ya está activa. Entra con tu cédula y tu contraseña. Si la olvidaste, pídele al administrador que la restablezca.");
      throw err(e);
    }
    const yo = await perfilCompleto(c);
    if(!yo){ try{ await auth.currentUser.delete(); }catch(e){ await auth.signOut(); } throw new Error("No encontramos una hoja de vida con esa cédula. Toca «Registrar» para crearla."); }
    return {token: auth.currentUser.uid, yo};
  },
  async registrar(d, pass){
    const c = soloNum(d && d.cedula);
    if(c.length < 5) throw new Error("Revisa el número de cédula.");
    pass = String(pass || "") || c;
    if(pass !== c && pass.length < 6) throw new Error("La contraseña debe tener al menos 6 caracteres.");
    const o = validar(d);
    try{ await auth.createUserWithEmailAndPassword(correo(c), PRE + pass); }
    catch(e){
      if(((e&&e.code)||"").includes("email-already-in-use")) throw new Error("Esa cédula ya está registrada. Usa Login.");
      throw err(e);
    }
    const ya = await perfilCompleto(c);
    if(ya) return {token: auth.currentUser.uid, yo: ya};  // ya estaba (importada desde Google): no se sobrescribe
    o.cedula = c; o.registrado = o.actualizado = new Date().toISOString(); o.fotoId = "";
    await guardarPartes(c, o);
    if(d.foto && okFotoDato(d.foto)) o.fotoId = await ponerFoto(c, d.foto);
    return {token: auth.currentUser.uid, yo: (await perfilCompleto(c)) || Object.assign(o, {admin:false})};
  },
  async miPerfil(){ const c = await miCed(); const r = await perfilCompleto(c); if(!r) throw new Error("SESION"); return r; },
  async guardar(token, d){
    const c = await miCed(), o = validar(d);
    o.actualizado = new Date().toISOString();
    await guardarPartes(c, o);
    return perfilCompleto(c);
  },
  async subirFoto(token, dataUrl){ return ponerFoto(await miCed(), dataUrl); },
  async listar(){ await miCed(); await escucharPersonal(); return personal.slice(); },
  async verHV(cedula){
    const c = soloNum(cedula); await authListo;
    if(auth.currentUser){
      const p = await db.doc("personal/"+c).get();
      return p.exists ? sinPrivados(p.data()) : null;
    }
    const p = await db.doc("publico/"+c).get();
    if(!p.exists) return null;
    const x = p.data(), r = {}; QR_PUB.forEach(k => r[k] = x[k] || ""); return r;
  },
  async foto(cedula){
    try{ const f = await db.doc("fotos/"+soloNum(cedula)).get(); return f.exists ? (f.data().d || "") : ""; }catch(e){ return ""; }
  },
  async cambiarClave(token, actual, nueva){
    await miCed(); nueva = String(nueva||"");
    if(nueva.length < 6) throw new Error("La nueva contraseña debe tener al menos 6 caracteres.");
    const u = auth.currentUser;
    try{ await u.reauthenticateWithCredential(firebase.auth.EmailAuthProvider.credential(u.email, PRE + String(actual||""))); }
    catch(e){ throw new Error("La contraseña actual no es correcta."); }
    try{ await u.updatePassword(PRE + nueva); }catch(e){ throw err(e); }
    return true;
  },
  async restablecerClave(token, cedula){
    throw new Error("En la versión Firebase la contraseña se restablece desde la consola. Sigue los pasos de arriba.");
  },
  async salir(){ pararEscuchas(); await auth.signOut(); },

  /* Formatos INSARAG */
  async guardarFormato(token, tipo, referencia, datos, html, valores){
    const c = await miCed();
    const yo = await perfilCompleto(c);
    const ref = db.collection("formatos").doc();
    const fecha = ahoraBog();
    const doc = {tipo: String(tipo), ref: texto(referencia, 200), autor: yo ? (yo.nombres+" "+yo.apellidos).trim() : c,
      cargo: yo ? yo.rol : "", cedula: c, fecha, creado: firebase.firestore.FieldValue.serverTimestamp(),
      dj: JSON.stringify(datos || []), vj: JSON.stringify(valores || {})};
    let pendiente;
    try{ pendiente = await escribir(ref.set(doc), 8000); }
    catch(e){ throw err(e, "Tu rol no tiene permiso para este formato."); }
    return {id: ref.id, fecha, pdf: "", pendiente};
  },
  /* Firebase recuerda la sesión en el celular por sí solo: solo se comprueba que siga activa */
  async renovarSesion(token){ await miCed(); return true; },
  /* Eliminar un formato: quien lo diligenció o un administrador (lo controlan las reglas) */
  async eliminarFormato(token, tipo, id){
    await miCed();
    id = String(id||""); if(!/^[A-Za-z0-9]{10,40}$/.test(id)) throw new Error("Formato no encontrado.");
    try{ await escribir(db.doc("formatos/"+id).delete(), 8000); }
    catch(e){ throw err(e, "Solo quien diligenció este formato o un administrador puede eliminarlo."); }
    return {ok:true};
  },
  async listarFormatos(token){
    const c = await miCed();
    const yo = await perfilCompleto(c);
    const A = window.ACCESO_FX_FB || {};
    const tipos = Object.keys(A).filter(t => yo && (yo.admin || (A[t]||[]).includes(yo.rol)));
    const out = [];
    await Promise.all(tipos.map(async t => {
      try{
        const s = await db.collection("formatos").where("tipo","==",t).get();
        s.forEach(d => { const x = d.data(); let dd = [], vv = {};
          try{ dd = JSON.parse(x.dj||"[]"); }catch(e){} try{ vv = JSON.parse(x.vj||"{}"); }catch(e){}
          out.push({id:d.id, fecha:x.fecha||"", ref:x.ref||"", autor:x.autor||"", cargo:x.cargo||"", ced:x.cedula||"", tipo:x.tipo, d:dd, v:vv, pdf:""}); });
      }catch(e){}
    }));
    out.sort((a,b) => String(b.fecha).localeCompare(String(a.fecha)));
    return out;
  },

  /* Control de ingreso */
  async registrarIngreso(token, cedula, punto, estado, worksite){
    const yoCed = await miCed(), c = soloNum(cedula);
    if(!["BoO","Worksite"].includes(punto) || !["Dentro","Fuera"].includes(estado)) throw new Error("Datos de registro no válidos.");
    const yo = await perfilCompleto(yoCed);
    const p = await db.doc("personal/"+c).get();
    if(!p.exists) throw new Error("Esa cédula no está registrada en la app.");
    const x = p.data(), f = ahoraBog(true), ws = punto === "Worksite" ? texto(worksite, 30).toUpperCase() : "";
    const por = yo ? (yo.nombres+" "+yo.apellidos).trim() : yoCed;
    const reg = {e: estado, f, ws, por};
    const b = db.batch();
    b.set(db.doc("ingreso/"+c), {nombre:((x.nombres||"")+" "+(x.apellidos||"")).trim(), rol:x.rol||"", [punto==="BoO"?"boo":"ws"]: reg}, {merge:true});
    b.set(db.collection("ingresoLog").doc(), {fecha:f, cedula:c, nombre:((x.nombres||"")+" "+(x.apellidos||"")).trim(), rol:x.rol||"", punto, estado, worksite:ws, por, porCed:yoCed});
    try{ await escribir(b.commit(), 6000); }
    catch(e){ throw err(e, "Tu rol no puede registrar entradas y salidas."); }
    const k = punto === "BoO" ? "boo" : "ws";
    ingEst[c] = Object.assign({}, ingEst[c] || {}, {[k]: reg});
    return {estados: ingEst, hora: horaBog()};
  },
  async estadoIngreso(){ await miCed(); await escucharIngreso(); return {estados: ingEst, hora: ingHora}; },

  /* Administrador */
  async adminVerHV(token, cedula){
    const me = await miCed(); if(!(await esAdmin(me))) throw new Error("Solo un administrador puede hacer esto.");
    const r = await perfilCompleto(soloNum(cedula)); if(!r) throw new Error("No se encontró ese integrante."); return r;
  },
  async adminGuardar(token, cedula, d){
    const me = await miCed(); if(!(await esAdmin(me))) throw new Error("Solo un administrador puede hacer esto.");
    const c = soloNum(cedula);
    if(!(await db.doc("personal/"+c).get()).exists) throw new Error("No se encontró ese integrante.");
    const o = validar(d); o.actualizado = new Date().toISOString();
    try{ await guardarPartes(c, o); }catch(e){ throw err(e); }
    return perfilCompleto(c);
  },
  async adminFoto(token, cedula, dataUrl){
    const me = await miCed(); if(!(await esAdmin(me))) throw new Error("Solo un administrador puede hacer esto.");
    return ponerFoto(soloNum(cedula), dataUrl);
  },
  /* Importar el personal desde la versión de Google (archivo preparado por Claude) */
  async adminImportar(token, lista){
    const me = await miCed(); if(!(await esAdmin(me))) throw new Error("Solo un administrador puede hacer esto.");
    let n = 0, fotos = 0;
    for(let i = 0; i < lista.length; i += 60){
      const b = db.batch();
      lista.slice(i, i+60).forEach(o => {
        const c = soloNum(o.cedula); if(c.length < 3) return;
        const {pers, priv, pub} = partes(o); pers.cedula = pub.cedula = c;
        if(o.foto && okFotoDato(o.foto)){ const id = "f" + Date.now() + n; pers.fotoId = pub.fotoId = id; b.set(db.doc("fotos/"+c), {d:o.foto}); fotos++; }
        else { pers.fotoId = pub.fotoId = ""; }
        b.set(db.doc("personal/"+c), pers, {merge:true});
        b.set(db.doc("privado/"+c), priv, {merge:true});
        b.set(db.doc("publico/"+c), pub, {merge:true});
        n++;
      });
      try{ await b.commit(); }catch(e){ throw err(e); }
    }
    return {personas: n, fotos};
  },
  /* Exportar todo el personal (con datos privados) para abrir en Excel */
  async adminExportar(token){
    const me = await miCed(); if(!(await esAdmin(me))) throw new Error("Solo un administrador puede hacer esto.");
    const [p, q] = await Promise.all([db.collection("personal").get(), db.collection("privado").get()]);
    const priv = {}; q.forEach(d => priv[d.id] = d.data());
    return p.docs.map(d => { const o = Object.assign({}, d.data(), priv[d.id] || {}); const r = {}; VISIBLES.forEach(c => r[c] = o[c] == null ? "" : String(o[c])); r.cedula = d.id; return r; });
  }
};

/* Imitación de google.script.run: la app no necesita saber que el servidor cambió */
function corredor(ok, no){
  return new Proxy({}, { get(_, k){
    if(k === "withSuccessHandler") return f => corredor(f, no);
    if(k === "withFailureHandler") return f => corredor(ok, f);
    if(!Object.prototype.hasOwnProperty.call(F, k)) return undefined;
    return (...a) => { Promise.resolve().then(() => F[k](...a)).then(r => { ok && ok(r === undefined ? null : r); }, e => { console.error(k, e); no && no(e instanceof Error ? e : new Error(String(e))); }); };
  }});
}
window.google = {script: {run: corredor()}};
window.FB = {auth, db};
})();
