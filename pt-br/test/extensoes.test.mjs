import test from 'node:test';
import assert from 'node:assert/strict';
import {lookupSentence,vectorDistance,buildModel,tokenize} from '../model.mjs';

test('As mil sequências têm os pesos da tabela de Anna',()=>{
 const totals={};
 for(let i=0;i<100;i++)for(let j=0;j<10;j++){
   const {sentence}=lookupSentence(i,j);
   totals[sentence]=(totals[sentence]||0)+1;
 }
 assert.deepEqual(totals,{'O gato sentou.':300,'O gato correu.':180,'O gato dormiu.':120,
 'O cachorro sentou.':80,'O cachorro correu.':240,'O cachorro dormiu.':80});
 assert.equal(lookupSentence(58,6).sentence,'O gato correu.');
 assert.equal(lookupSentence(60,6).sentence,'O cachorro correu.');
 assert.throws(()=>lookupSentence(100,0));
});
test('Distâncias da atividade de Helena e simetria',()=>{
 const m=buildModel(tokenize('O gato sentou. O cachorro sentou. O gato correu. O cachorro dormiu.'));
 for(const [a,b,d] of [['gato','cachorro',2],['gato','sentou',4],['correu','dormiu',0],['gato','gato',0]]){
  assert.equal(vectorDistance(m,a,b).distance,d);
  assert.equal(vectorDistance(m,b,a).distance,d);
 }
 const feira=buildModel(tokenize('A banca vende manga. A barraca vende manga. A banca oferece pastel. A barraca oferece caldo.'));
 assert.equal(vectorDistance(feira,'banca','barraca').distance,0);
});
