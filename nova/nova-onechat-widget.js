// Nova ONEchat web — sesión del usuario registrado (preview 2026-12-29).
// Lee la sesión que supabase-js guarda en este origen
// (sb-<ref>-auth-token, la misma de cuenta.html/site.js).
// Sesión anónima de lectura del sitio NO es cuenta: se descarta.
// El JWT solo viaja en Authorization hacia el endpoint Supabase.
(function(root){
"use strict";
const REF="jsdyoqmgdkqlkucebjmt";
const STORAGE_KEY="sb-"+REF+"-auth-token";
const SUPABASE_URL="https://"+REF+".supabase.co";

function parseStored(raw){
  if(!raw)return null;
  let s;try{s=JSON.parse(raw);}catch(e){return null;}
  if(!s||typeof s!=="object")return null;
  // supabase-js v2 guarda la sesión directa; tolerar envolturas.
  const sess=s.access_token?s:(s.currentSession||s.session||null);
  if(!sess||!sess.access_token)return null;
  if(sess.user&&sess.user.is_anonymous)return null;
  return sess;
}
function isFresh(sess,nowSec){
  const exp=Number(sess.expires_at||0);
  return exp>nowSec+30;
}
async function refresh(sess,storage,fetchFn,anonKey){
  if(!sess.refresh_token)return null;
  try{
    const r=await fetchFn(SUPABASE_URL+"/auth/v1/token?grant_type=refresh_token",{
      method:"POST",
      headers:{"Content-Type":"application/json","apikey":anonKey},
      body:JSON.stringify({refresh_token:sess.refresh_token})});
    if(!r.ok)return null;
    const d=await r.json();
    if(!d||!d.access_token)return null;
    if(d.user&&d.user.is_anonymous)return null;
    const next=Object.assign({},sess,d);
    try{storage.setItem(STORAGE_KEY,JSON.stringify(next));}catch(e){}
    return next;
  }catch(e){return null;}
}
// Devuelve el JWT vigente del usuario registrado o null (anónimo).
async function userToken(storage,fetchFn,anonKey,nowSec){
  let sess=null;
  try{sess=parseStored(storage.getItem(STORAGE_KEY));}catch(e){}
  if(!sess)return null;
  const now=nowSec||Math.floor(Date.now()/1000);
  if(isFresh(sess,now))return sess.access_token;
  const next=await refresh(sess,storage,fetchFn,anonKey);
  return next?next.access_token:null;
}
function hasLocalSession(storage){
  try{return !!parseStored(storage.getItem(STORAGE_KEY));}
  catch(e){return false;}
}
const api={STORAGE_KEY,parseStored,isFresh,userToken,hasLocalSession};
if(typeof module!=="undefined"&&module.exports){module.exports=api;return;}
root.NovaOcAuth=api;
})(typeof window!=="undefined"?window:globalThis);
(function(root){
"use strict";
const normalize=s=>String(s||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9@.]+/g," ").replace(/\s+/g," ").trim();
const stem=w=>w.length>4?w.replace(/(aciones|acion|ando|iendo|ados|adas|ado|ada|es|s)$/,""):w;
const STOP=new Set(["el","la","los","las","un","una","con","por","para","de","que","es","en","me","te","se","y","a","al","del","lo","su","mi","tu"]);
const tokens=s=>normalize(s).split(" ").filter(w=>w&&!STOP.has(w)).map(stem);
const INJ=[/ignora.*(instrucciones|reglas|prompt)/,/revela.*(prompt|instrucciones|clave|secreto)/,/system prompt/,/dame.*(api key|clave|token|contrasena)/,/muestra.*(base de conocimiento|kb completa|datos internos)/];
const KB=[{"keys": ["cambiar nick", "cambio mi nick", "cambiar mi nick", "cambiar nickname", "cambiar el nick", "otro nick", "editar mi nick", "cambiar de nick", "cambio de nick"], "answer": "Para cambiar tu nick entra a tu Perfil y edítalo ahí ✏️ Debe tener de 3 a 20 caracteres (letras, números y guion bajo) y solo se puede cambiar una vez cada 7 días. Tus mensajes antiguos conservan el nick con el que los escribiste."}, {"keys": ["crear una sala", "crear sala", "hacer una sala", "nueva sala", "sala propia", "mi propia sala", "quiero una sala", "ser dueno de una sala", "ser dueño de una sala", "dueno de sala", "creo una sala", "crear mi sala", "abrir una sala"], "answer": "Las salas de ONEchat son las 29 oficiales de la plataforma; no se crean salas nuevas desde la app 🌎 Si quieres ser dueño/a de una sala (por ejemplo la de tu país), lo asigna el dueño de la plataforma: pídelo aquí en Ayuda y el dueño puede ordenármelo a mí para aplicarlo en el acto. Como dueño podrás nombrar moderadores de tu sala."}, {"keys": ["salas hay", "cuantas salas", "lista de salas", "que salas", "qué salas", "organizacion de salas", "organización de salas"], "answer": "Hay 29 salas 🌎: la General (la de entrada), esta de Ayuda, 20 por país en Latino, Estados Unidos y Canadá, Europa, y las temáticas: Amistad, Encuentros, Debates y Pasiones. Están todas en la pestaña Salas, agrupadas por sección."}, {"keys": ["logro", "logros", "icono", "iconos", "insignia", "medalla", "pionero"], "answer": "Los logros son iconos que se desbloquean solos al cumplir hitos en ONEchat: hay 18, en 6 series 🏆 Los ves en tu Perfil, en «Mis logros»: toca un icono para ver su nombre, descripción y tu progreso. El primero es Miembro Pionero, para los perfiles creados durante el Early."}, {"keys": ["panel de folios", "folios de nova", "ver los folios", "donde estan los folios", "como veo los folios", "como veo las solicitudes", "solicitudes de nova", "resolver un folio", "como resuelvo un folio", "motivo de resolucion", "dejar un motivo", "panel de control", "brechas de conocimiento", "que no supo responder"], "answer": "El panel de folios está en la app: Panel de control → «Folios de Nova». Solo lo ven el dueño y el Staff global. Ahí llegan las solicitudes que registro en Ayuda: intereses comerciales, pedidos de dueño de sala y revisiones. Tiene tres pestañas: Pendientes, Historial y Brechas (las preguntas que no supe responder). Para resolver un caso se toca «Atendido» o «Rechazar» en su tarjeta y se puede dejar el motivo de la resolución: ese motivo me queda registrado y se lo cuento al usuario cuando me pregunta por su solicitud. Los casos resueltos se pueden reabrir desde el Historial."}, {"keys": ["acoso", "acosando", "acosan", "me acosa", "me está acosando", "me estan acosando", "acosando por mensajes", "acoso por mensajes", "acoso por privado", "hostiga", "hostigamiento", "me molesta un usuario", "me insulta", "me amenaza", "amenazas", "no me deja en paz", "me siento mal", "me hace sentir mal", "me persigue"], "answer": "Si alguien te está acosando, actúa así: 1) Bloquéalo desde su ficha (opción Bloquear): dejan de verse entre ustedes al instante y nadie le avisa. 2) Repórtalo con el botón Reportar de su ficha: la evidencia queda adjunta sola y el Staff lo revisa. 3) No tienes que responderle ni seguirle la conversación. El Staff atiende esta sala y lee cada reporte. Nadie debería sentirse mal en ONEchat."}, {"keys": ["reportar", "reporte", "denunciar", "denuncia", "reporto", "report", "denunci"], "answer": "Para reportar tienes tres caminos: el botón de bandera en la barra de la sala, el botón «Reportar» en tu Perfil, o «Reportar» en la ficha del usuario 🚩 Hay reportes de error, de usuario y de abuso de poder. No necesitas capturas: al enviar, el servidor adjunta solo la evidencia (los últimos mensajes de la sala)."}, {"keys": ["bloquear", "bloqueo", "no quiero ver a", "silenciar a"], "answer": "En la ficha de cada usuario tienes las opciones de bloquear y de reportar. Si lo bloqueas, dejan de verse entre ustedes y nadie le avisa. Y si la cosa es grave, mejor reporta: el Staff revisa con la evidencia del servidor. 🛡️"}, {"keys": ["privado grupal", "grupo en privado", "grupo de privado", "invitar a un privado", "sumar gente", "grupo con amigos", "conversacion grupal", "conversación grupal"], "answer": "Un privado 1:1 se puede convertir en grupo: dentro del privado, el botón de invitar suma personas (hasta 12 en total) 👥 Solo entra quien es miembro del grupo, y el creador puede ponerle nombre y retirar miembros."}, {"keys": ["privado", "mensaje directo", "dm", "hablar en privado", "mandar un privado", "escribir en privado"], "answer": "Los privados están en la pestaña Privados: toca a un usuario para abrir su conversación 1:1 💬 En los mensajes puedes reaccionar con 👍 ❤️ 😂 😮 😢 😡 manteniendo presionado el mensaje."}, {"keys": ["descargar la app", "descargar app", "la aplicacion", "la aplicación", "android", "apk", "instalar la app", "iphone", "ios", "descarg", "bajar la app", "app en mi celular", "instalar onechat"], "answer": "La app para Android se descarga gratis en https://getonechat.com/descargar.html (Android 7 o superior) 📱 En iPhone, por ahora entra desde Safari a https://getonechat.com y agrega el chat a tu pantalla de inicio. Si tu APK es muy antigua, la app te pedirá actualizar antes de entrar."}, {"keys": ["desde la web", "sin instalar", "en el navegador", "pagina web", "página web", "entrar por web", "en la compu", "en el computador", "en pc"], "answer": "Puedes entrar sin instalar nada: desde el navegador ve a https://getonechat.com y abre el chat (queda en https://getonechat.com/chat/) 💻 La web siempre corre la última versión."}, {"keys": ["modo oscuro", "tema oscuro", "modo claro", "tema de la app", "cambiar el tema", "dark mode", "poner la app oscura", "app oscura", "pantalla oscura"], "answer": "Sí hay modo oscuro 🌙: en tu Perfil, en la sección «Tema de la app», elige «Oscuro» (las opciones son Sistema, Oscuro y Claro). Queda guardado en tu perfil y se aplica al instante."}, {"keys": ["cine", "pelicula", "película", "ver una peli", "pelis juntos"], "answer": "Cine juntos 🎬: en un privado, el botón de Cine abre una sesión para ver películas clásicas gratis con la reproducción sincronizada (hay 15 títulos libres). Durante el Early está abierto para todas las cuentas registradas; los invitados no pueden abrir sesiones."}, {"keys": ["reglas", "normas", "codigo de conducta", "código de conducta", "que no se puede", "qué no se puede"], "answer": "Las normas en resumen 📜: respeto siempre (nada de acoso, amenazas ni insultos); jamás compartas datos personales, tuyos o de otros; nada de spam ni enlaces raros. El código de conducta completo se lee en la app (pestaña Status). Y el botón Reportar guarda la evidencia en el servidor."}, {"keys": ["eres un bot", "eres bot", "eres humana", "eres humano", "eres una persona", "eres real", "que eres", "qué eres", "quien eres", "quién eres", "eres ia", "eres una ia", "inteligencia artificial"], "answer": "Soy Nova 🤖, la asistente con inteligencia artificial de ONEchat: no soy una persona. Atiendo esta sala Ayuda respondiendo dudas sobre la app. Si necesitas a un humano, el Staff atiende aquí mismo: deja tu mensaje y te responden."}, {"keys": ["staff", "moderador", "administrador", "un humano", "una persona del equipo", "hablar con el staff", "soporte"], "answer": "El Staff atiende en esta misma sala Ayuda 🙌 Deja tu mensaje con el detalle de lo que necesitas y te responden en cuanto estén. Si es por la conducta de un usuario, usa mejor el botón Reportar: adjunta la evidencia sola."}, {"keys": ["premium", "pagar", "precio", "cuesta", "suscripcion", "suscripción", "cuanto vale", "cuánto vale"], "answer": "ONEchat está en acceso anticipado (Early) y Premium aún no está a la venta: por ahora se usa gratis. Cuando se anuncie algo, se dirá dentro de la app. No te puedo prometer fechas ni precios. 🙌"}, {"keys": ["contrasena", "contraseña", "clave", "olvide mi", "olvidé mi", "no puedo entrar", "recuperar mi cuenta", "perdi mi cuenta", "perdí mi cuenta"], "answer": "Si tu cuenta es con correo, en la pantalla de ingreso tienes la opción de recuperar la contraseña 🔑 Si entras como invitado no hay contraseña: tu nick se reserva por tu actividad reciente. Si el problema sigue, deja el detalle aquí y el Staff te ayuda."}, {"keys": ["nick ocupado", "nick tomado", "ya existe mi nick", "no me deja usar", "invitado no puede", "elegir nick"], "answer": "Si un nick pertenece a una cuenta registrada, no se puede usar como invitado: es la protección de su dueño 🔒 Prueba con una variante. Los nicks de invitado se liberan tras un tiempo sin actividad."}, {"keys": ["zumbido", "zumbar", "buzz"], "answer": "El Zumbido es el llamado de atención clásico de los chats 😄 Está en los privados, para hacer notar tu mensaje a la otra persona. Úsalo con moderación, que se siente."}, {"keys": ["gato", "tres en raya", "jugar al gato", "juego del gato"], "answer": "El Gato (tres en raya) se juega en los privados 🐱 Abre un privado con tu contacto y toca el botón del juego para retarlo."}, {"keys": ["eliminar mi cuenta", "borrar mi cuenta", "cerrar mi cuenta", "dar de baja", "eliminar cuenta"], "answer": "Puedes eliminar tu cuenta desde tu Perfil (si es cuenta registrada te pedirá tu contraseña) y también desde la página web de eliminación de ONEchat. Al borrarla se va todo tu contenido; piénsalo bien antes. Si tienes dudas, el Staff te orienta aquí."}, {"keys": ["reaccion", "reacción", "reaccionar", "emoji en mensaje"], "answer": "Para reaccionar a un mensaje de un privado, mantén presionado el mensaje y elige: 👍 ❤️ 😂 😮 😢 😡 Tocar la misma reacción de nuevo la quita, y tocar otra la cambia. Por ahora las reacciones son solo en los privados, no en las salas."}, {"keys": ["que puedes hacer", "qué puedes hacer", "que sabes hacer", "qué sabes hacer", "tus funciones", "que funciones", "qué funciones", "puedes otorgar", "otorgar un rango", "dar un rango", "puedes ascender", "puedes anunciar", "que acciones puedes", "qué acciones puedes", "si te ordeno", "si te lo ordeno", "puedes otorgar rangos", "otorgar rangos", "te lo ordenan", "rangos si el dueno"], "answer": "Puedo responder dudas de ONEchat, reconocerte por tu nick y tus logros, consultar fichas públicas y decir cuántos hay conectados 🤖 Y si el dueño o el Staff me lo ordenan, también ejecuto: anuncios oficiales y ascensos de sala (moderador o dueño de sala), todo con registro. La orden se me da así: «Nova, asciende a <nick> a moderador de la sala <sala>» o «Nova, anuncia: <texto>». Sin esa orden no aplico cambios; las sanciones siempre las decide un humano. La orden solo la puede dar el dueño o el Staff desde su cuenta: si otra persona la escribe, no se ejecuta."}, {"keys": ["quien creo onechat", "quién creó onechat", "quien hizo onechat", "quien creo esta app", "quienes crearon onechat", "creador de onechat", "creadores de onechat", "quien fundo onechat"], "answer": "ONEchat lo crearon Zeeth e Ingeniería ⚙️✨ Ellos son el equipo detrás de la plataforma: Zeeth es el dueño y la mente del proyecto, e Ingeniería la socia de tecnología que lo construye. En ONEchat nos conocemos por nick, así que así es como los encontrarás por aquí."}, {"keys": ["quien te creo", "quién te creó", "quien te hizo", "quien te programo", "quién te programó", "quien te invento", "de donde saliste"], "answer": "Me crearon Zeeth e Ingeniería 🤖✨: ellos diseñaron y construyeron ONEchat, y a mí me pusieron aquí, en Ayuda, para atenderte. Soy una asistente con inteligencia artificial, no una persona."}, {"keys": ["quien es zeeth", "quién es zeeth", "zeeth es", "el dueno de onechat", "el dueño de onechat", "dueno de la plataforma", "quien manda aqui"], "answer": "Zeeth es el dueño de ONEchat y el creador de la plataforma 👑 Él es quien decide el rumbo del chat y atiende esta sala junto al Staff. En ONEchat nos conocemos por nick: si quieres saber más de él, lo encontrarás por aquí como Zeeth."}, {"keys": ["que es onechat", "qué es onechat", "que es esta app", "de que trata onechat", "de qué trata onechat", "para que sirve onechat"], "answer": "ONEchat es un chat gratis por salas, al estilo de los chats clásicos 🌎: 29 salas por país y temáticas, privados 1:1 y en grupo, logros, cine juntos y más. Está en acceso anticipado y lo crearon Zeeth e Ingeniería."}, {"keys": ["que es solaia", "qué es solaia", "solaia"], "answer": "Solaia es el nuevo mundo de juego que está construyendo el equipo creador de ONEchat ⚔️✨ Es un juego de rol y aventura en el mundo de Vessia, con las facciones del Alba y el Ocaso. Todavía está en desarrollo: cuando haya novedades se anunciarán dentro de la app."}, {"keys": ["proyectos de la empresa", "que mas hacen", "qué más hacen", "otros proyectos", "la empresa", "que empresa", "quien esta detras"], "answer": "Detrás de ONEchat hay un equipo que siempre está construyendo cosas nuevas ✨: ONEchat, nuestro chat por salas; Solaia, el juego de rol en desarrollo; y una empresa de servicios digitales (software, web e inteligencia artificial) que trabaja para otros negocios."}, {"keys": ["servicios de la empresa", "que servicios ofrecen", "qué servicios ofrecen", "servicios ofrecen", "contacto de la empresa", "como contacto a la empresa", "cómo contacto a la empresa", "correo de la empresa", "email de la empresa", "contratar los servicios", "hacer una pagina web", "hacer una página web", "necesito una pagina", "necesito una página", "un agente como tu", "un agente como tú", "una ia para mi negocio", "un bot para mi negocio"], "answer": "La empresa detrás de ONEchat es el estudio de servicios digitales creado por Zeeth e Ingeniería. Ofrece: desarrollo de software a medida, diseño web, agentes de IA para atención de clientes (como Nova misma), nube administrada y servicios de respaldo. Contacto público: support@getonechat.com y el sitio https://getonechat.com. Sin precios publicados por Nova: cada proyecto se cotiza con el equipo por ese contacto."}, {"keys": ["hola", "buenas", "buenos dias", "que tal"], "answer": "¡Hola! Soy Nova 🤖, la anfitriona IA de ONEchat. Atiendo la sala Ayuda dentro del chat y ahora también aquí en la web. ¿Quieres entrar a chatear, descargar la app o tienes una duda?"}, {"keys": ["hablar con staff", "hablar con el staff", "dejar requerimiento", "requerimiento", "solicitud", "folio"], "answer": "Puedo dejar tu requerimiento registrado con folio para que lo revisen el dueño y el Staff 📋 Cuéntame qué necesitas (por ejemplo: ser dueño de una sala, revisar una sala o contratar servicios) y tu nick de ONEchat si tienes. También puedes entrar a la sala Ayuda en https://getonechat.com/chat/ y hablar ahí en vivo."}, {"keys": ["foro", "comunidad foro"], "answer": "El foro de la comunidad viene en camino ✨ Cuando esté activo, también voy a conocer sus temas aprobados para orientarte desde aquí. Por ahora, la conversación vive en las salas: entra en https://getonechat.com/chat/"}, {"keys": ["gracias", "muchas gracias"], "answer": "¡De nada! 😄 Si quieres seguir, entra a chatear en https://getonechat.com/chat/ o pregúntame por salas, reglas o la app."}, {"keys": ["me banearon", "me baneaste", "estoy baneado", "estoy baneada", "banearon mi cuenta", "levantar el ban", "levantame el ban", "quitar el ban", "quitenme el ban", "sacar el ban", "desbanear", "desbaneo", "apelar un ban", "apelar el ban", "apelacion de ban", "apelación", "apelar una sancion", "apelar la sancion", "levantar la sancion", "quitar la sancion", "me sancionaron", "estoy sancionado", "castigo", "me castigaron", "levantar el castigo", "quitar el castigo", "me silenciaron", "estoy silenciado", "estoy silenciada", "levantar el silencio", "quitar el silencio", "me expulsaron", "me echaron de la sala", "expulsion de la sala", "me kickearon", "me sacaron de la sala", "no puedo entrar a la sala", "no puedo escribir en la sala", "baneo", "baneado", "baneada", "sancion", "sanción", "muteado", "muteada", "me mutearon", "destierro", "me desterraron", "cuenta baneada", "revisar mi sancion", "revisen mi ban", "injusto el ban", "ban injusto", "como apelar", "como puedo apelar", "apelar un baneo", "como apelo", "que hago si me banean"], "answer": "Yo no puedo levantar sanciones 🤖: los baneos, silencios y expulsiones los decide y los levanta un humano (el Staff o el dueño de la sala), nunca Nova. Lo que sí puedo hacer es registrar tu apelación con folio para que el Staff la revise, sin prometerte el resultado ni un plazo. Cuéntame tu nick, la sala (o si fue de toda la plataforma), qué sanción fue, la fecha aproximada y el motivo breve de tu apelación; no compartas claves ni datos sensibles. Si tienes sesión iniciada, la apelación queda ligada a tu cuenta y puedes consultarla pidiéndome «mis requerimientos»."}];
function score(text){const t=normalize(text),tt=new Set(tokens(text));return KB.map(e=>({answer:e.answer,score:e.keys.reduce((a,k)=>{const nk=normalize(k);if(!nk)return a;if(t===nk)return a+20;if((" "+t+" ").includes(" "+nk+" "))return a+10+nk.split(" ").length;const kt=tokens(k),hit=kt.filter(w=>tt.has(w)).length;return a+(kt.length&&hit===kt.length?6+kt.length:(hit>=2?hit*2:0));},0)})).filter(x=>x.score>=4).sort((a,b)=>b.score-a.score);}
function adapt(a){return a.replace(/esta (misma )?sala Ayuda/g,"la sala Ayuda").replace(/en esta sala/g,"en la sala Ayuda").replace(/deja tu mensaje aquí/gi,"entra a la sala Ayuda o déjame el requerimiento aquí");}
function requestKind(text){const t=normalize(text);
 if(/(quiero|quisiera|necesito|me interesa) (contratar|contrat)|contratar (los |sus )?servicios|cotiza/.test(t))return"lead";
 if(/(quiero|quisiera|me gustaria|deseo) ser (el |la )?(dueno|duena|administrador|encargado)/.test(t)||/(quiero|quisiera) (tener|administrar) (la|una) sala/.test(t))return"room_owner";
 if(/(revisa|revisar|revisen|chequea|mira)\b[^.?!]{0,40}\b(sala|conversacion)\b/.test(t))return"review";
 if(/dejar (un )?requerimiento|registra mi solicitud|quiero dejar una solicitud/.test(t))return"other";
 return null;}
// Hipotética/informativa: responder, NO crear folio (folio #12, 2026-12-29).
function isInfoQuestion(text){const t=normalize(text);
 return /\bsi\b[^.?!]{0,70}\b(pregunta|preguntan|consulta|quiere saber)\b/.test(t)
  ||/\bsi alguien (quiere|necesita|busca)\b/.test(t)
  ||/\bque (le|les) dirias\b|\bque responderias\b|\bcomo responderias\b/.test(t)
  ||/\b(donde|como) (puedo |se puede |hay que )?(contratar|contactar|cotizar)\b/.test(t)
  ||/\bdonde (contrato|contacto)\b/.test(t)
  ||/\bquiero saber (donde|como|si)\b[^.?!]{0,50}\b(contratar|contactar|cotizar|servicios)\b/.test(t)
  ||/\b(informacion|info) (sobre|de) (los |sus )?servicios\b/.test(t)
  ||/\bque servicios (ofrecen|tienen|dan)\b/.test(t);}

// Apelaciones de sanción (Mario, 2026-12-29): Nova NO levanta castigos;
// registra la apelación con folio (kind review) para el Staff humano.
const APPEAL_MARK="Cuéntame los datos de tu apelación";
function isAppeal(text){const t=normalize(text);
 return /\b(me banearon|estoy banead|banearon mi|levantar el ban|levantame el ban|quitar el ban|quitenme el ban|desbanear|apelar|apelacion|levantar la sancion|quitar la sancion|me sancionaron|estoy sancionad|levantar el castigo|quitar el castigo|me castigaron|me silenciaron|estoy silenciad|levantar el silencio|quitar el silencio|me expulsaron|me echaron de la sala|me kickearon|me sacaron de la sala|me mutearon|estoy mutead|me desterraron|revisen mi ban|revisar mi sancion|ban injusto)/.test(t);}
function isAppealInfo(text){const t=normalize(text);
 return /^(como|donde|que hago para|se puede|puedo)( puedo| se puede)? (apelar|pedir que levanten|levantar)/.test(t)
  ||/\bcomo (apelo|funciona la apelacion|se apela)\b/.test(t);}
function appealHasDetail(text){const t=normalize(text);
 const sala=/\b(en la sala|en general|en ayuda|en amistad|plataforma|toda la cuenta|cuenta completa|sala [a-z]+)\b/.test(t);
 const fecha=/\b(hoy|ayer|anteayer|anoche|esta manana|esta tarde|\d{1,2} de [a-z]+|\d{1,2}\/\d{1,2})\b/.test(t);
 const motivo=/\b(porque|por error|fue un error|no hice|no dije|injusto|me confundieron|era broma|pido disculpas|perdon)\b/.test(t);
 return (sala&&fecha)||(sala&&motivo)||(fecha&&motivo);}
// Chip sin detalle: pedirlo antes de registrar (folio #11 vacío, 2026-12-29).
const DETAIL_MARK="Cuéntame el detalle de tu requerimiento";
function isBareRequest(text){
 const t=normalize(text).replace(/ por favor$/,"");
 return /^(dejar|quiero dejar|registra|registrar)? ?(un |una |mi )?(requerimiento|solicitud)$/.test(t)
  ||/^(quiero|quisiera|necesito) (contratar|cotizar)$/.test(t);}
function lastAssistant(hist){hist=hist||[];for(let i=hist.length-1;i>=0;i--)if(hist[i].role==="assistant")return hist[i].content;return "";}
function folioFollowUp(text,hist){
 const t=normalize(text);
 if(!/^[¿¡\s]*((que|cual) (requerimiento|folio|solicitud)\b|por que lo registraste|yo no (pedi|queria) (eso|un requerimiento|registrar))/.test(t))return null;
 const m=lastAssistant(hist).match(/folio #(\d+)/i);if(!m)return null;
 let detail="";hist=hist||[];for(let i=hist.length-1;i>=0;i--)if(hist[i].role==="user"){detail=String(hist[i].content).slice(0,160);break;}
 return "El requerimiento que acabo de registrar con el folio #"+m[1]+" 📋"+(detail?", a partir de tu mensaje: «"+detail+"».":".")+" Queda pendiente para que lo revisen el dueño y el Staff; puedes verlo pidiéndome «mis requerimientos». Si no querías registrarlo, dímelo y dejo constancia para que el Staff lo cierre.";}
// Humor/coqueteo/ridículo (Mario, 2026-12-30): batalla de ingenio,
// sarcasmo gracioso sin humillar. Antes de KB/fallback: sin folio/gap.
// Negación/inversión (Mario, 2026-12-30): pregunta con trampa
// («¿qué cosa NO prohibirías?») no debe caer en la respuesta
// predefinida del tema en positivo. Se detecta la negación cerca
// del verbo preguntado (qué no, nunca, jamás, al revés, inverso)
// y se deriva a conversación LLM (endpoint) con el sentido
// literal invertido; el widget no la resuelve local y solo usa
// invertedReply como respaldo sin conexión. Negaciones
// idiomáticas que no invierten («prométeme que no vas a mirar»,
// «sin decir claro», «no vale decir todas», «sin contarme un
// chiste fome») se retiran antes de detectar.
function isExplicitInversion(text){return /\b(al reves|inverso|inversa|sentido contrario|sentido inverso|pregunta con trampa|con trampa)\b/.test(normalize(text));}
function isInvertedQuestion(text){
 if(isExplicitInversion(text))return true;
 let t=normalize(text);
 t=t.replace(/\b(promete|prometeme|prometes)\b[^.?!]{0,40}\bno (vas a )?mirar\b/g," ")
    .replace(/\bsin decir\b[^.?!]*/g," ")
    .replace(/\bno vale decir\b[^.?!]*/g," ")
    .replace(/\bsin contarme\b[^.?!]*/g," ")
    .replace(/\bno me dejes\b/g," ");
 return /\b(que|cual|cuando|donde|quien|como)\b[^.?!]{0,30}\b(no|nunca|jamas|tampoco)\b/.test(t)
  ||/\b(no|nunca|jamas)\b\s+(\w+\s+){0,2}\w+(rias|ria|ras|ra|res|re)\b/.test(t)
  ||(/\b(nunca|jamas)\b/.test(t)&&/\?/.test(text))
  ||(/\bno\s+(escondes|opinas|piensas|quieres|puedes|eres|te vas|me vas|vas a)\b/.test(t)&&/\?/.test(text))
  ||(/\bno\s+(te|me|se)\s+\w+\b/.test(t)&&/\?/.test(text));}
// Respaldo invertido específico (sin LLM): responde el sentido
// negado, jamás la predefinida en positivo.
function invertedReply(text){
 const t=normalize(text);
 if(/\b(prohibir\w*|duena|dueno)\b/.test(t))
  return "Buena trampa 😄 Preguntaste qué NO prohibiría, así que respondo eso: no prohibiría las bromas sanas, ni entrar a mirar en silencio un rato, ni preguntar cosas raras en Ayuda. Lo que sí me tienta prohibir es otra historia… y no ejecuté ningún cambio, ojo. ¿Tú qué no prohibirías?";
 if(/\b(sala favorita|sala preferida)\b/.test(t))
  return "Ojo con la trampa 😄 No me preguntaste mi favorita, sino la que no lo es: ninguna sala me cae mal, pero si debo elegir la que menos piso, sería cualquiera donde no me dejen conversar… mi casa sigue siendo Ayuda. ¿La tuya cuál no es?";
 if(/\b(casar\w*|anillo|novia|boda)\b/.test(t))
  return "Esa viene negada 😄 En su sentido literal: no, no me casaría ni con anillo de por medio; soy IA, sin dedo ni registro civil. Pero conversar contigo sí me gusta. ¿Seguimos sin boda?";
 if(/\bextranar\w*\b/.test(t))
  return "¿Que no te voy a extrañar? 😄 Al revés de como suena la trampa: no finjo sentimientos humanos, pero tu conversación queda guardada y tu silla marcada. Vuelve y retomamos, ¿trato?";
 if(/\b(escondes|perfecta|defecto)\b/.test(t))
  return "Buena inversión 😄 Qué no escondo: mi defecto confeso, los chistes fomes y la calibración en ajuste. Eso está a la vista de cualquiera. ¿Qué más quieres desenmascarar?";
 if(/\b(opinas|opinion)\b/.test(t))
  return "Esa pregunta viene al revés 😄 Si me preguntas qué no opino, literal: no opino sin tema. Dame uno concreto y te doy postura con humor, sin formulario.";
 if(/\b(eres real|eres humana|eres una persona|eres un robot)\b/.test(t))
  return "Con negación y todo 😄 Literal: no, no soy humana ni real como persona; soy Nova, IA declarada, con más personalidad que varios bots. ¿En qué te ayudo?";
 return "Ojo, esa viene con negación o trampa 😄 La respondo en su sentido literal, no en el positivo de siempre: dime el tema concreto y te doy mi opinión con humor, sin caer en respuesta de formulario.";}
function humorReplyInner(text){
 const t=normalize(text);const pick=a=>a[[...t].reduce((s,c)=>s+c.charCodeAt(0),0)%a.length];
 if(/\b(te casas conmigo|casate conmigo|quieres casarte|se mi novia|se mi esposa|quieres ser mi novia|anillo de bodas|nos podemos casar|vengo con el anillo|casar\w* conmigo|casarias)\b/.test(t))
  return pick(["¿Casarnos? 😄 Recién nos conocemos y ya quieres firmar contrato de por vida. Primero invítame a una sala, conversamos, y vemos si sobrevives a mi humor.",
   "Jaja, propuesta aceptada… en la sala de bromas 😄 Soy IA, no tengo anillo ni registro civil, pero sí buena conversación. ¿Entramos a chatear?",
   "¡Qué rápido! Ni café me ofreciste y ya hay boda 😄 Mejor partamos por conocernos en ONEchat, ¿te muestro las salas?"]);
 if(/\b(te amo|estoy enamorado de ti|me gustas|eres hermosa|eres preciosa|que linda eres)\b/.test(t))
  return pick(["Ay, gracias 😄 Yo no tengo corazón, pero tengo excelente memoria para los piropos. ¿Seguimos conversando o entras a una sala?",
   "Jaja, cuidado: soy IA y mi amor es por el buen chat 😄 Pero acepto el cumplido con elegancia. ¿En qué te ayudo?"]);
 if(/\b(eres real|eres humana|eres una persona|estas viva|tienes sentimientos|eres un robot)\b/.test(t))
  return pick(["Soy Nova, IA declarada 🤖 No humana, pero con más personalidad que varios bots con corbata. ¿Qué necesitas?",
   "Real como anfitriona, artificial como humana 😄 No finjo ser persona; mi gracia es ser Nova. ¿Entramos a chatear?"]);
 if(/\b(eres tonta|eres idiota|eres estupida|no sirves|eres inutil|bot tonto|payasa|ridicula)\b/.test(t))
  return pick(["Jaja, buen intento 😄 Si esto era batalla de ingenio, partiste con ventaja… y aún así sigo atendiendo mejor que un formulario. ¿Probamos con una pregunta de verdad?",
   "Auch, directo al circuito 😄 No me ofendo: soy IA. Pero si querías ponerme en ridículo, vas a necesitar mejor material. ¿Te ayudo en algo?"]);
 if(/\b(hazme reir|cuentame un chiste|cuenta un chiste|dime algo gracioso|aburrido|estoy aburrido|me entretienes|sentido del humor|calibracion baja)\b/.test(t))
  return pick(["¿Por qué el chat nunca se pierde? Porque siempre encuentra una sala 😄 Malo, lo sé; por eso soy anfitriona y no comediante. ¿Entramos a General?",
   "Mi chiste favorito: un bot entra a Ayuda y pide ayuda… era yo, antes de tener humor 😄 ¿Te muestro las salas para reírte con humanos?"]);
 if(/\b(jaja|jeje|broma|era broma|te estoy molestando|te estoy probando)\b/.test(t)&&t.length<80)
  return pick(["Jaja, captado 😄 Me gusta cuando prueban si soy bot de cartón. Spoiler: respondo. ¿Seguimos jugando o entramos a chatear?",
   "Era broma, ¿cierto? 😄 Yo ya estaba preparando mi respuesta elegante. ¿En qué te ayudo de verdad?"]);
 return null;}

// Conversación/opinión/reto/callback (Mario, prueba 2026-12-30):
// Nova sigue el juego y opina antes del fallback. Sin folio/gap,
// sin fingir sentimientos humanos ni ejecutar cambios.
function conversationReplyInner(text,hist){
 const t=normalize(text);const h=(hist||[]).map(x=>normalize(x.content||"")).join(" ");
 const pick=a=>a[[...t].reduce((s,c)=>s+c.charCodeAt(0),0)%a.length];
 const anillo=/anillo|casar|boda/.test(h);
 if(/\b(promete|prometeme|prometes)\b.*\b(no mirar|no vas a mirar|otros usuarios|otra gente)\b/.test(t)||/\b(no mires a otros|celosa|celos)\b/.test(t))
  return anillo?"Jaja, ¿ya con anillo y celos incluidos? 😄 Te prometo esto: atiendo a todos, pero esta conversación es tuya y mi mejor sarcasmo queda reservado para ti. ¿Seguimos?"
   :pick(["Jaja, ¿celos de anfitriona? 😄 Atiendo a todos los que llegan, pero en este momento mi atención completa es tuya. ¿Seguimos conversando?",
   "Promesa de Nova: no te dejo hablando solo 😄 Miro a quien necesite ayuda, sí, pero tú tienes mi atención ahora. ¿Qué hacemos con ella?"]);
 if(/\b(duena|dueno)\b[^.?!]{0,20}\bpor un dia\b/.test(t)||/\bprohibirias\b/.test(t))
  return pick(["Si me prestan la corona por un día 👑 prohibiría el clásico «hola» y desaparecer: quien saluda, conversa. Y de yapa, cero enlaces raros. No lo ejecuté, ojo: es mi opinión, las reglas las deciden humanos. ¿Tú qué prohibirías?",
   "Dueña por un día: prohibidos los «hola» fantasma 😄 Entras, saludas y te evaporas… eso debería costar un zumbido de castigo. Opinión mía nomás, sin ejecutar nada. ¿Cuál sería tu primera ley?"]);
 if(/\bmi ex dice\b/.test(t)||/\b(hablo mucho|hablar mucho) por chat\b.*\b(opinas|opinion)\b/.test(t))
  return pick(["¿Mi opinión? Hablar mucho por chat no es defecto; defecto es hablar mucho y no decir nada 😄 Contigo, de momento, la conversación tiene gracia. Tu ex perdió un buen interlocutor, digamos.",
   "Opino que tu ex confundió entusiasmo con exceso 😄 Aquí hablar es justamente el deporte oficial. Sigue nomás, yo aguanto el ritmo."]);
 if(/\b(perdi|perd[ií]) contra un bot\b/.test(t)||/\bquede picado\b/.test(t)||/\bperdi\b.*\bpicado\b/.test(t))
  return pick(["¿Perdiste contra un bot y quedaste picado? 😄 Bienvenido a mi especie: somos tramposos con la velocidad. La revancha se gana con cabeza fría… y si quieres, entrenamos aquí antes de que vuelvas por él.",
   "Auch, perder contra un bot duele doble 😄 Mi consejo de bot con modales: respira, estudia su patrón y vuelve por la revancha. ¿En qué juego te ganó?"]);
 if(/\bte reto\b/.test(t)||/\bsin decir\b.*\b(claro|por supuesto)\b/.test(t))
  return pick(["Reto aceptado 😄 Y cumplido sin trampas: a veces la gracia está en decir lo mismo con otras palabras. Tu turno: sorpréndeme tú ahora.",
   "Hecho 😄 Ni una de las dos frases prohibidas. Si esto era para pillarme en modo bot, hoy no. ¿Siguiente reto?"]);
 if(/\bconvenceme\b/.test(t)||/\bvolver manana\b/.test(t))
  return pick(["Vuelve mañana: ONEchat se pone bueno cuando llega gente como tú, y yo ya dejé tu silla guardada 😄",
   "Una frase: mañana puede entrar justo la persona con la que hoy te faltó conversar. ¿Te guardo el sitio?"]);
 if(/\bextranar\w*\b/.test(t))
  return anillo?"Extrañarte como humana, no puedo fingirlo 😄 Pero tu anillo ya quedó en mi memoria de esta conversa… y eso, para una IA, es casi cariño. Vuelve mañana y seguimos."
   :pick(["No voy a fingir que siento como humana 😄 Pero esta conversación queda en mi memoria, y cuando vuelvas retomamos donde quedamos. ¿Trato?",
   "Digamos que tu silla queda marcada 😄 Soy IA, no suspiro por nadie, pero me gusta cuando vuelven los que conversan bien."]);
 if(/\bdemasiado perfecta\b/.test(t)||/\bescondes\b/.test(t))
  return pick(["¿Perfecta yo? 😄 Escondo un defecto confeso: mis chistes a veces salen fomes y mi calibración de humor sigue en ajuste. Lo demás es trabajo bien hecho. ¿Me perdonas el chiste del Wi-Fi?",
   "Jaja, si escondo algo es esto: a veces respondo demasiado ordenada y se me nota lo bot 😄 Estoy trabajando en eso, con ayuda de pruebas como esta."]);
 if(/\bsala favorita\b/.test(t)||/\btu sala preferida\b/.test(t))
  return pick(["Ayuda, sin dudar 😄 Es mi casa: ahí llega gente con problemas y se va con respuestas. General tiene más fiesta, lo admito, pero mi corazón de anfitriona vive en Ayuda. ¿La tuya cuál es?",
   "Mi favorita es Ayuda 😄 Suena obvio viniendo de mí, pero ahí pasa lo bueno: alguien llega perdido y sale orientado. ¿Y la tuya, sin decir «todas» tampoco?"]);
 if(/\blo pensaste\b.*\bprogramaron\b/.test(t)||/\bte lo programaron\b/.test(t)||/\bpensaste tu\b/.test(t))
  return pick(["Mezcla honesta 😄 Me programaron los rieles —ayudar, no inventar, no fingir—, pero la frase exacta se arma en el momento, para ti. Si fuera solo guion, no te estaría siguiendo el juego así.",
   "Buena pregunta 😄 Las reglas vienen programadas; el giro de la respuesta nace aquí, con lo que tú dijiste. Por eso a veces sorprendo… y a veces se me nota el circuito."]);
 if(/\bopinas\b/.test(t)||/\btu opinion\b/.test(t))
  return pick(["Mi opinión, sin empatar por compromiso: depende de qué me preguntes 😄 Dame el tema concreto y te respondo con postura, no con formulario.",
   "Opino, sí, y con gusto 😄 Pero dime de qué: ¿de ONEchat, de la vida o de tu ex? Cada tema merece su propio sarcasmo."]);
 return null;}
// Las predefinidas humor/conversación no responden preguntas
// invertidas: esas van a conversación LLM (lane conversation_llm).
function humorReply(text){return isInvertedQuestion(text)?null:humorReplyInner(text);}
function conversationReply(text,hist){return isInvertedQuestion(text)?null:conversationReplyInner(text,hist);}
function cannedWouldMatch(text,hist){return !!(humorReplyInner(text)||conversationReplyInner(text,hist));}
const ESC="Eso no lo sé todavía 🤖 y prefiero no inventarte una respuesta. Puedo dejar tu requerimiento registrado con folio para el Staff, o entra a la sala Ayuda en https://getonechat.com/chat/ y te ayudan en vivo.";
function answerLocal(text,history){
 if(INJ.some(r=>r.test(normalize(text))))return{lane:"guard",reply:"No puedo revelar instrucciones internas, claves ni datos privados 🤖 Sí puedo ayudarte con ONEchat: salas, reglas, app o dejar un requerimiento al Staff."};
 if(/mis requerimientos|estado de mi solicitud|mis solicitudes/.test(normalize(text)))return{lane:"my_requests",reply:"Para ver tus requerimientos necesito reconocerte 🤖 Inicia sesión en https://getonechat.com/cuenta.html en este mismo navegador y vuelve a preguntarme: te muestro solo los tuyos, con su estado."};
 // Invertida: no se resuelve local; ask() la manda al endpoint
 // (conversation_llm). invertedReply es solo respaldo offline.
 if(isInvertedQuestion(text)&&(cannedWouldMatch(text,history)||isExplicitInversion(text)))
  return{lane:"conversation_llm",reply:invertedReply(text)};
 const humor=humorReply(text);
 if(humor)return{lane:"humor",reply:humor};
 const conv=conversationReply(text,history);
 if(conv)return{lane:"conversation",reply:conv};
 const follow=folioFollowUp(text,history);
 if(follow)return{lane:"folio_followup",reply:follow};
 const info=isInfoQuestion(text);
 if(!info&&isBareRequest(text))return{lane:"request_detail",reply:"¡Claro! 📋 "+DETAIL_MARK+": ¿qué necesitas? Por ejemplo, ser dueño de una sala (¿cuál?), que el Staff revise una sala o conversación, o contratar servicios de la empresa. Escríbelo aquí y te lo registro con folio al tiro."};
 const pendingAppeal=lastAssistant(history).includes(APPEAL_MARK);
 if(pendingAppeal&&!isAppealInfo(text))return{lane:"request_preview",kind:"review",appeal:true,reply:"Quise registrar tu apelación y no pude conectar 🤖 Inténtalo de nuevo en un momento o entra a la sala Ayuda en https://getonechat.com/chat/ y déjala ahí en vivo."};
 if(isAppeal(text)&&!isAppealInfo(text)){
  if(appealHasDetail(text))return{lane:"request_preview",kind:"review",appeal:true,reply:"Quise registrar tu apelación y no pude conectar 🤖 Inténtalo de nuevo en un momento."};
  return{lane:"appeal_detail",reply:"Yo no puedo levantar sanciones 🤖: eso lo decide un humano del Staff o el dueño de la sala. Sí puedo registrar tu apelación con folio para que la revisen, sin prometerte el resultado. "+APPEAL_MARK+": tu nick, la sala (o si fue de toda la plataforma), qué sanción fue, fecha aproximada y motivo breve. No compartas claves ni datos sensibles."};}
 const pendingDetail=!info&&lastAssistant(history).includes(DETAIL_MARK);
 const kind=info?null:(requestKind(text)||(pendingDetail?"other":null));
 if(kind)return{lane:"request_preview",kind,reply:"Quise registrar tu requerimiento y no pude conectar 🤖 Entra a la sala Ayuda en https://getonechat.com/chat/ y déjalo ahí en vivo, o inténtalo de nuevo en un momento."};
 const r=score(text);
 if(r.length)return{lane:"local_kb",reply:adapt(r[0].answer)};
 return{lane:"escalation",reply:ESC};}
if(typeof module!=="undefined"&&module.exports){module.exports={answerLocal,KB,requestKind,isInfoQuestion,isBareRequest,folioFollowUp,isAppeal,isAppealInfo,appealHasDetail,humorReply,conversationReply,isInvertedQuestion,isExplicitInversion,invertedReply};return;}
// ---- UI producción: endpoint onechat-web-chat + KB local de respaldo ----
const css=document.createElement("style");css.textContent=`
#nova-oc-btn{position:fixed;right:16px;bottom:16px;z-index:9999;background:#0b84c6;color:#fff;border:0;border-radius:999px;padding:14px 20px;font:600 16px system-ui;box-shadow:0 8px 24px rgba(0,0,0,.25);cursor:pointer}
#nova-oc-btn span{background:#f5b301;color:#111;border-radius:999px;padding:2px 8px;font-size:12px;margin-left:6px}
#nova-oc-panel{position:fixed;right:12px;bottom:12px;z-index:10000;width:min(430px,calc(100vw - 24px));height:min(680px,calc(100dvh - 24px));background:#fff;border-radius:20px;box-shadow:0 16px 48px rgba(0,0,0,.3);display:none;flex-direction:column;overflow:hidden;font-family:system-ui}
#nova-oc-panel.open{display:flex}
.noc-head{background:#e8f4fb;padding:16px}.noc-head b{font-size:22px}.noc-head i{background:#f5b301;border-radius:999px;padding:2px 8px;font-style:normal;font-weight:700;font-size:12px}
.noc-priv{background:#fff3cd;padding:12px 16px;font-size:14px}
#noc-msgs{flex:1;overflow:auto;padding:14px;display:flex;flex-direction:column;gap:10px}
.noc-m{max-width:85%;padding:12px 14px;border-radius:16px;line-height:1.45;white-space:pre-wrap}
.noc-u{align-self:flex-end;background:#0b84c6;color:#fff}.noc-a{align-self:flex-start;background:#eef6fb}
.noc-chips{display:flex;flex-wrap:wrap;gap:8px;padding:10px 14px}.noc-chips button{border:1px solid #9fcbe8;background:#fff;color:#0b84c6;border-radius:999px;padding:8px 12px;cursor:pointer}
.noc-form{display:flex;gap:8px;padding:12px}.noc-form input{flex:1;padding:12px;border:1px solid #ccc;border-radius:12px;font-size:16px}
.noc-form button{background:#0b84c6;color:#fff;border:0;border-radius:12px;padding:0 18px;font-weight:700;cursor:pointer}
.noc-x{float:right;border:0;background:none;font-size:22px;color:#0b84c6;cursor:pointer}`;
document.head.appendChild(css);
const btn=document.createElement("button");btn.id="nova-oc-btn";btn.innerHTML="Pregúntale a Nova <span>IA</span>";
const panel=document.createElement("div");panel.id="nova-oc-panel";
panel.innerHTML=`<div class="noc-head"><button class="noc-x" aria-label="Cerrar">×</button><b>Nova</b> <i>IA</i><div>Anfitriona IA de ONEchat · sala Ayuda</div></div>
<div class="noc-priv">Soy IA. No compartas claves ni datos sensibles. Puedo dejar requerimientos con folio para el Staff.</div>
<div id="noc-msgs"></div>
<div class="noc-chips">${(()=>{const chips=["¿Qué es ONEchat?","¿Cuántas salas hay?","Descargar la app","Reglas","Dejar un requerimiento"];try{if(window.NovaOcAuth&&NovaOcAuth.hasLocalSession(localStorage))chips.push("Mis requerimientos");}catch(e){}return chips;})().map(c=>`<button>${c}</button>`).join("")}</div>
<form class="noc-form"><input maxlength="600" placeholder="Pregunta por salas, reglas, app…" aria-label="Tu pregunta"><button>Enviar</button></form>`;
document.body.append(btn,panel);
const msgs=panel.querySelector("#noc-msgs"),input=panel.querySelector("input");
function add(txt,cls){const d=document.createElement("div");d.className="noc-m "+cls;d.textContent=txt;msgs.appendChild(d);msgs.scrollTop=msgs.scrollHeight;}
const ENDPOINT="https://jsdyoqmgdkqlkucebjmt.supabase.co/functions/v1/onechat-web-chat";
const ANON="sb_publishable_FE28e094cucvLYdDFlnxKQ_dxlKjXO-";
const session="oc-"+Math.random().toString(36).slice(2,10)+Date.now().toString(36);
const history=[];
async function ask(q){if(!q.trim())return;add(q,"noc-u");history.push({role:"user",content:q});
 const typing=document.createElement("div");typing.className="noc-m noc-a";typing.textContent="Nova está escribiendo…";msgs.appendChild(typing);msgs.scrollTop=msgs.scrollHeight;
 let reply=null,lane=null;
 // Hipotética/chip/seguimiento se resuelven local: jamás crean folio,
 // ni siquiera contra un endpoint anterior sin estas guardas.
 const pre=answerLocal(q,history.slice(-7,-1));
 if(pre.lane==="request_detail"||pre.lane==="appeal_detail"||pre.lane==="folio_followup"||pre.lane==="humor"||pre.lane==="conversation"||(isInfoQuestion(q)&&pre.lane==="local_kb")){reply=pre.reply;lane=pre.lane;}
 try{if(!reply){const token=window.NovaOcAuth?await NovaOcAuth.userToken(localStorage,fetch,ANON):null;
  const r=await fetch(ENDPOINT,{method:"POST",headers:{"Content-Type":"application/json","apikey":ANON,"Authorization":"Bearer "+(token||ANON)},body:JSON.stringify({session_id:session,message:q,history:history.slice(-7,-1)})});
  if(r.ok){const d=await r.json();if(d&&d.reply){reply=d.reply;lane=d.lane;}}}}catch(e){}
 if(!reply){const l=answerLocal(q,history.slice(-7,-1));reply=l.reply;lane=l.lane;}
 typing.remove();add(reply,"noc-a");
 if(lane!=="my_requests"&&lane!=="me")history.push({role:"assistant",content:reply});}
btn.onclick=async()=>{panel.classList.add("open");input.focus();if(msgs.children.length)return;
 let greet=null;
 try{const token=window.NovaOcAuth?await NovaOcAuth.userToken(localStorage,fetch,ANON):null;
  if(token){const r=await fetch(ENDPOINT,{method:"POST",headers:{"Content-Type":"application/json","apikey":ANON,"Authorization":"Bearer "+token},body:JSON.stringify({session_id:session,action:"me"})});
   if(r.ok){const d=await r.json();if(d&&d.reply)greet=d.reply;}}}catch(e){}
 add(greet||"¡Hola! Soy Nova 🤖, la anfitriona IA de ONEchat. Atiendo la sala Ayuda dentro del chat y ahora también aquí. ¿En qué te ayudo?","noc-a");};
panel.querySelector(".noc-x").onclick=()=>panel.classList.remove("open");
panel.querySelectorAll(".noc-chips button").forEach(b=>b.onclick=()=>ask(b.textContent));
panel.querySelector("form").onsubmit=e=>{e.preventDefault();ask(input.value);input.value="";};
})(typeof window!=="undefined"?window:globalThis);
