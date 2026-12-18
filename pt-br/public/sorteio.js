document.addEventListener('DOMContentLoaded',()=>{
const total=[0,0,0], sabores=['Baunilha','Chocolate','Morango'], pesos=[5,3,2];
function rodar(n){
 if(n===0) total.fill(0);
 let ultimo;
 for(let i=0;i<n;i++){
   const r=Math.random()*10;
   ultimo=r<5?0:r<8?1:2;
   total[ultimo]++;
 }
 const soma=total.reduce((a,b)=>a+b,0);
 document.querySelector('#sabores').replaceChildren(...sabores.map((s,i)=>{
   const p=document.createElement('p');
   p.textContent=s+' ('+pesos[i]*10+'%) · '+total[i]+' de '+soma;
   const bar=document.createElement('progress');
   bar.max=soma||1;bar.value=total[i];bar.setAttribute('aria-label',s);
   p.append(bar);return p;
 }));
 document.querySelector('output').textContent=soma?'Último sabor sorteado: '+sabores[ultimo]+'. Total de sorteios: '+soma+'.':'Escolha uma rodada para começar.';
}
document.querySelectorAll('[data-n]').forEach(b=>b.onclick=()=>rodar(Number(b.dataset.n)));
rodar(0);
});
