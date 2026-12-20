const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const read = file => fs.readFileSync(path.join(__dirname,'..',file),'utf8');

function portal(hash) {
  class Element {
    children=[];
    append(child){this.children.push(child)}
    replaceChildren(){this.children=[]}
    setAttribute(){}
    get style(){return {}}
    querySelector(tag){return this.children.find(e=>e.tag===tag)}
    remove(){}
    get content(){return this.textContent+this.children.map(e=>e.content).join(' ')}
  }
  const main=new Element();
  const context={location:{hash},localStorage:{getItem:()=>null},navigator:{},
    window:{addEventListener(){}},matchMedia:()=>({matches:false}),
    document:{querySelector:s=>s==='main'?main:new Element(),createElement:tag=>Object.assign(new Element(),{tag})}};
  vm.runInNewContext(read('inquilino/portal.js'),context);
  return main;
}
test('Sem convite válido não abre dados',()=>{
  for(const hash of ['','#../abc','#fake']) assert.match(portal(hash).content,/link individual/);
});
test('Demonstração separa contrato, extrato e parcelas',()=>{
  const main=portal('#demo');
  const nav=main.querySelector('nav');
  assert.match(main.content,/Marina/);
  nav.children[1].onclick();
  assert.match(main.content,/28\/02\/2027/);
  nav.children[2].onclick();
  assert.equal(main.querySelector('div').children.filter(e=>e.tag==='article').length,2);
  nav.children[0].onclick();
  assert.equal(main.querySelector('div').children.length,5);
});
test('Manifesto tem escopo próprio e ícones locais',()=>{
  const manifest=JSON.parse(read('inquilino/manifest.webmanifest'));
  assert.equal(manifest.scope,'./');
  for(const icon of manifest.icons) assert.ok(read('inquilino/'+icon.src).length);
});
