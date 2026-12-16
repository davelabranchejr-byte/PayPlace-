import test from 'node:test';
import assert from 'node:assert/strict';
import { annualPetOffer, petRequestInput } from '../src/annual-pet-request.mjs';

test('only a server-open annual offer for active paid Plus exposes pet intake', () => {
  const yes={status:'paid',planInterval:'year',annualPetOffer:'open'};
  assert.equal(annualPetOffer(yes,true,false),'open');
  assert.equal(annualPetOffer({...yes,annualPetOffer:'submitted'},true,false),'submitted');
  assert.equal(annualPetOffer(yes,false,false),null);
  assert.equal(annualPetOffer(yes,true,true),null);
  for(const values of [{status:'trial'},{planInterval:'month'},{annualPetOffer:undefined},{annualPetOffer:'closed'}])
    assert.equal(annualPetOffer({...yes,...values},true,false),null);
});

test('requires name, short bio, one size-limited JPEG and explicit consent; no raw URIs or extra fields', () => {
  const photo={base64:'/9j/2Q==',uri:'file:///private/a.jpg',exif:{gps:'private'}};
  assert.deepEqual(petRequestInput(' Tate ',' Loves socks. ',photo,true),
    {petName:'Tate',biography:'Loves socks.',photoJpeg:photo.base64,characterConsent:true,characterConsentVersion:2});
  for(const args of [['', 'Bio', photo,true],['Name','',photo,true],['Name','a'.repeat(401),photo,true],
    ['Name','Bio',photo,false],['Name','Bio',{base64:'data:image/png;base64,AAAA'},true],
    ['Name','Bio',{base64:'/9j/'+'A'.repeat(1000000)},true]]) assert.equal(petRequestInput(...args),null);
});
