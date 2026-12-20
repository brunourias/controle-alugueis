var FIREBASE_CONFIG = {
        apiKey: "AIzaSyC9G72amaYJ4CiBgNcyMcNyi1MDva_8J1I",
        authDomain: "controle-alugueis-38871.firebaseapp.com",
        projectId: "controle-alugueis-38871",
        storageBucket: "controle-alugueis-38871.firebasestorage.app",
        messagingSenderId: "36592018809",
        appId: "1:36592018809:web:c4d7237fbfba0901487ba8",
    };
const main = document.querySelector('main');
const installButton = document.querySelector('#install');
let installPrompt;
window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  installPrompt = event;
});
installButton.hidden = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
installButton.onclick = async () => {
  if (!installPrompt) return alert('No Chrome, abra o menu e escolha Instalar aplicativo ou Adicionar à tela inicial. No Safari, use Compartilhar e Adicionar à Tela de Início.');
  await installPrompt.prompt();
  installPrompt = null;
};
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js');

function add(parent, tag, label, action) {
  const el = document.createElement(tag);
  el.textContent = label;
  if (action) el.onclick = action;
  parent.append(el);
  return el;
}
const money = n => n.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const date = d => d.split('-').reverse().join('/');
const month = d => new Date(d+'T12:00:00').toLocaleDateString('pt-BR',{month:'long',year:'numeric'});
function show(data, demo=false) {
  main.replaceChildren();
  add(main,'small',demo ? 'DEMONSTRAÇÃO · Dados fictícios' : data.unit);
  add(main,'h1','Olá, '+data.name.split(' ')[0]);
  add(main,'p',demo ? data.unit : 'Atualizado em '+data.updated.toDate().toLocaleString('pt-BR'));
  const next = data.rows.find(r=>!r.paid);
  const card = add(main,'section',next ? 'Primeira parcela sem baixa' : 'Todas as parcelas têm baixa');
  if (next) {
    add(card,'strong',money(next.amount));
    add(card,'p','Valor base · Vencimento em '+date(next.due));
    if (data.pix) add(card,'button','Ver chave Pix',()=>{
      const key = add(card,'p',data.pix);
      key.style.overflowWrap='anywhere';
      card.querySelector('button').remove();
      add(card,'button','Copiar chave Pix',async event=>{
        const button = event.currentTarget;
        try {await navigator.clipboard.writeText(data.pix); button.textContent='Chave copiada';}
        catch {button.textContent='Selecione e copie a chave acima';}
      });
    });
  }
  const nav = add(main,'nav','');
  const list = add(main,'div','');
  function row(label,value,detail) {
    const line = add(list,'article','');
    const left = add(line,'div',label);
    if (detail) add(left,'small',detail);
    add(line,'b',value);
  }
  function select(tab) {
    list.replaceChildren();
    for (const b of nav.children) b.setAttribute('aria-pressed',b.textContent===tab);
    if (tab==='Contrato') {
      row('Inquilino',data.name);
      row('Unidade',data.unit);
      row('Início',date(data.start));
      row('Fim',date(data.end));
      return;
    }
    const receipts = tab==='Recibos';
    for (const r of data.rows) {
      if (receipts && !r.paid) continue;
      row(month(r.due),money(r.amount),r.paid?'Pago · '+date(r.due)+' (venc.)':'Sem baixa · '+date(r.due));
    }
    if (!list.children.length) add(list,'p','Nenhum pagamento confirmado.');
    else if (receipts) add(list,'button','Imprimir extrato de pagamentos',()=>window.print());
    else add(list,'small','Valores sem baixa mostram o aluguel base. Confirme encargos e pagamentos parciais com o proprietário.');
  }
  for (const label of ['Parcelas','Contrato','Recibos']) add(nav,'button',label,()=>select(label));
  select('Parcelas');
  const footer=add(main,'footer','');
  if (!demo) add(footer,'button','Sair',()=>auth.signOut());
}
const token = location.hash.slice(1);
let auth;
async function connect(id) {
  for (const part of ['app','auth','firestore']) {
    await new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      script.onload=resolve;
      script.onerror=reject;
      script.src='https://www.gstatic.com/firebasejs/10.12.5/firebase-'+part+'-compat.js';
      document.head.append(script);
    });
  }
  const app=firebase.initializeApp(FIREBASE_CONFIG,'inquilino');
  auth=app.auth();
  let unsubscribe;
  auth.onAuthStateChanged(user=>{
    unsubscribe?.();
    main.replaceChildren();
    if (!user) {
      add(main,'h1','Acesse sua locação');
      add(main,'p','Use a conta Google do e-mail cadastrado pelo proprietário.');
      add(main,'button','Entrar com Google',()=>auth.signInWithPopup(new firebase.auth.GoogleAuthProvider()).catch(()=>alert('Não foi possível entrar. Confira a conta e permita a janela de login.')));
      return;
    }
    unsubscribe=app.firestore().doc('tenantPortals/'+id).onSnapshot({includeMetadataChanges:true},snap=>{
      if (snap.metadata.fromCache) {main.textContent='Aguardando conexão para validar o acesso…'; return;}
      if (snap.exists) show(snap.data());
      else denied();
    },denied);
  });
}
function denied(){
  main.textContent='Acesso indisponível. Confira seu e-mail ou solicite outro link. ';
  add(main,'button','Trocar conta',()=>auth.signOut());
}
if (token==='demo') show({
  name:'Marina Silva',unit:'Residencial Boa Vista · Unidade 03',start:'2026-11-01',end:'2027-02-28',pix:'exemplo@pix.invalid',
  rows:['2026-11','2026-12','2027-01','2027-02'].map((m,i)=>({due:m+'-10',paid:i<2,amount:i<2?1300:1600}))
},true);
else {
  const id=token || localStorage.getItem('meu-aluguel-link');
  if (/^[\w-]+\/[\w-]+\/[\w-]+$/.test(id||'') && id.split('/')[1]==='units') {
    localStorage.setItem('meu-aluguel-link',id);
    connect(id).catch(()=>main.textContent='Falha de conexão. Reabra o aplicativo.');
  } else main.textContent='Abra o link individual enviado pelo proprietário para acessar sua locação.';
}
