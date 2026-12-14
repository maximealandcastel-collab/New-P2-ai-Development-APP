// Uses only a throwaway local replica set. No app DB, Apple, cards or real accounts.
const {test,before,beforeEach,after}=require('node:test');
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const {mkdtempSync,rmSync}=require('node:fs');
const {tmpdir}=require('node:os');
const path=require('node:path');
const net=require('node:net');
const {randomUUID}=require('node:crypto');
const {createRequire}=require('node:module');
const backend=path.resolve(__dirname,'../../artifacts/p2p-app-backend');
const use=createRequire(path.join(backend,'package.json'));
process.env.SESSION_SECRET='REDACTED_CONFIGURE_SECURELY';
const mongoose=use('mongoose'),express=use('express'),request=use('supertest'),jwt=use('jsonwebtoken');
const {UserModel}=require(path.join(backend,'dist/modules/user/user.model'));
const {TrainerModel}=require(path.join(backend,'dist/modules/trainer/trainer.model'));
const {TenantAccessModel}=require(path.join(backend,'dist/modules/tenantAccess/tenantAccess.model'));
const {IAPSubscriptionModel}=require(path.join(backend,'dist/modules/iap/iap.model'));
const {SubscriptionModel}=require(path.join(backend,'dist/modules/subscription/subscription.model'));
const models=require(path.join(backend,'dist/modules/trainerMarketplace/marketplace.model'));
const policy=require(path.join(backend,'dist/modules/trainerMarketplace/marketplace.policy'));
const catalog=require(path.join(backend,'dist/modules/trainerMarketplace/marketplace.catalog'));
const booking=require(path.join(backend,'dist/modules/trainerMarketplace/marketplace.booking'));
const {TrainerMarketplaceRoutes}=require(path.join(backend,'dist/modules/trainerMarketplace/marketplace.route'));
const {TrainerOfferingModel,TrainerBookingModel,BookingMessageModel}=models;
const app=express();app.use(express.json());app.use('/marketplace',TrainerMarketplaceRoutes);
let mongo,dir,customer,other,trainerUser,trainer,slotId,viewer,otherViewer,trainerViewer;
const wait=ms=>new Promise(r=>setTimeout(r,ms));
before(async()=>{
 const port=await new Promise(resolve=>{const s=net.createServer();s.listen(0,'127.0.0.1',()=>{const p=s.address().port;s.close(()=>resolve(p));});});
 dir=mkdtempSync(path.join(tmpdir(),'trainer-marketplace-test-'));
 mongo=spawn('mongod',['--dbpath',dir,'--port',String(port),'--bind_ip','127.0.0.1','--replSet','marketplace-tests','--quiet'],{stdio:'ignore'});
 const direct=new mongoose.mongo.MongoClient(`mongodb://127.0.0.1:${port}/?directConnection=true`,{serverSelectionTimeoutMS:500});
 let ready=false;
 for(let i=0;i<50;i++){try{await direct.connect();ready=true;break;}catch{await wait(200);}}
 assert.ok(ready,'isolated replica-set process must start');
 await direct.db('admin').command({replSetInitiate:{_id:'marketplace-tests',members:[{_id:0,host:`127.0.0.1:${port}`}]}});
 await direct.close();
 await mongoose.connect(`mongodb://127.0.0.1:${port}/marketplace_tests?replicaSet=marketplace-tests`,{serverSelectionTimeoutMS:20000});
 await Promise.all([TrainerOfferingModel.init(),TrainerBookingModel.init(),BookingMessageModel.init(),TrainerModel.init(),UserModel.init()]);
});
after(async()=>{await mongoose.disconnect();if(mongo&&!mongo.killed){mongo.kill('SIGTERM');await new Promise(resolve=>{mongo.once('exit',resolve);setTimeout(resolve,4000).unref();});}if(dir)rmSync(dir,{recursive:true,force:true});});
async function user(role='user',tenantId=null){
 const row={_id:new mongoose.Types.ObjectId(),email:randomUUID()+'@test.invalid',firstName:'Test',lastName:'Member',
 role,isVerified:true,isDeleted:false,subscriptionTier:'paid',subscriptionStartDate:new Date(Date.now()-86400000),
 subscriptionEndDate:new Date(Date.now()+7*86400000),...(tenantId?{tenantId}:{}),__v:0};
 await UserModel.collection.insertOne(row);return row;
}
function offeringInput(patch={}){
 const start=Date.now()+86400000;
 return {enabled:true,venueName:'Test business venue',venueAddress:'Test venue address',latitude:40.94,longitude:-73.9,
 timezone:'America/New_York',serviceRadiusKm:16,
 services:[{mode:'gym',durationMinutes:60,priceCents:0,currency:'USD'}],
 slots:[{id:slotId,mode:'gym',startsAt:new Date(start).toISOString(),endsAt:new Date(start+3600000).toISOString()}],...patch};
}
function quoteInput(patch={}){return {trainerId:String(trainer._id),slotId,venueCategory:'my_facility',...patch};}
function payload(patch={}){return {...quoteInput(),idempotencyKey:randomUUID(),...patch};}
const auth=row=>'Bearer '+jwt.sign({id:String(row._id),role:row.role},process.env.SESSION_SECRET,{expiresIn:'1h'});
beforeEach(async()=>{
 await Promise.all([UserModel,TrainerModel,TenantAccessModel,IAPSubscriptionModel,SubscriptionModel,...Object.values(models)].map(m=>m.deleteMany({})));
 customer=await user();other=await user();trainerUser=await user('trainer');
 trainer=await TrainerModel.create({userId:trainerUser._id,name:'Test Coach',isActive:true,isVerified:true,
 specialty:'muscle_gain',certifications:['Test certification'],subscriptionPrice:{free:true},trainingStyleTags:[]});
 slotId=randomUUID();viewer=await catalog.viewerFor(String(customer._id));otherViewer=await catalog.viewerFor(String(other._id));
 trainerViewer=await catalog.viewerFor(String(trainerUser._id));
 await catalog.saveOffering(trainerViewer,offeringInput());
});
test('offering validation rejects invented approval, duplicate services, coordinates and invalid slots',()=>{
 assert.throws(()=>policy.offeringSchema.parse(offeringInput({homeVisitsApproved:true})));
 assert.throws(()=>policy.validateOffering(policy.offeringSchema.parse(offeringInput({longitude:null}))));
 assert.throws(()=>policy.validateOffering(policy.offeringSchema.parse(offeringInput({services:[{mode:'gym',durationMinutes:60,priceCents:0,currency:'USD'},{mode:'gym',durationMinutes:60,priceCents:0,currency:'USD'}]}))));
 assert.throws(()=>policy.validateOffering(policy.offeringSchema.parse(offeringInput({timezone:'Fake/Zone'}))));
 assert.throws(()=>policy.validateOffering(policy.offeringSchema.parse(offeringInput({slots:[{mode:'gym',startsAt:new Date(Date.now()-1000).toISOString(),endsAt:new Date(Date.now()+3600000).toISOString()}]}))));
});
test('authenticated catalog supplies real records, distances and honest capability flags',async()=>{
 const res=await request(app).get('/marketplace/catalog?lat=40.94&lng=-73.9&radiusKm=2').set('Authorization',auth(customer));
 assert.equal(res.status,200);assert.equal(res.body.data.trainers.length,1);
 assert.equal(res.body.data.trainers[0].distanceKm,0);
 assert.equal(res.body.data.capabilities.paidCheckout,false);assert.equal(res.body.data.capabilities.videoSessions,false);
 assert.equal(res.body.data.trainers[0].rating,undefined);
 assert.equal((await request(app).get('/marketplace/catalog')).status,401);
});
test('private tenant trainers never appear in public or a different tenant catalog',async()=>{
 await TenantAccessModel.create([{tenantId:'test-a',displayName:'Gym A',isLive:true},{tenantId:'test-b',displayName:'Gym B',isLive:true}]);
 await UserModel.updateOne({_id:trainerUser._id},{$set:{tenantId:'test-a'}});
 await TrainerOfferingModel.updateOne({trainerId:trainer._id},{$set:{tenantId:'test-a'}});
 const memberA=await user('user','test-a'),memberB=await user('user','test-b');
 assert.equal((await catalog.catalog(viewer,{})).trainers.length,0);
 assert.equal((await catalog.catalog(await catalog.viewerFor(String(memberA._id)),{})).trainers.length,1);
 const b=await catalog.viewerFor(String(memberB._id));
 assert.equal((await catalog.catalog(b,{})).trainers.length,0);
 await assert.rejects(()=>catalog.trainerFor(b,String(trainer._id)),e=>e.status===404);
});
test('expired app access and unverified trainer do not produce bookable quotes',async()=>{
 await UserModel.updateOne({_id:customer._id},{$set:{subscriptionEndDate:new Date(Date.now()-1000)}});
 const expired=await catalog.viewerFor(String(customer._id));
 assert.equal((await booking.buildQuote(expired,quoteInput())).canBook,false);
 await TrainerModel.updateOne({_id:trainer._id},{$set:{isVerified:false}});
 const q=await booking.buildQuote(viewer,quoteInput());
 assert.ok(q.blockers.some(s=>/approved/.test(s)));
});
test('a stale signed-in profile cannot bypass a subsequently revoked app entitlement',async()=>{
 await UserModel.updateOne({_id:customer._id},{$set:{subscriptionTier:'free',subscriptionEndDate:new Date(Date.now()-1000)}});
 await assert.rejects(()=>booking.createBooking(viewer,payload()),e=>e.status===409 && /subscription/.test(e.message));
 assert.equal(await TrainerBookingModel.countDocuments({}),0);
});
test('a trainer whose role or approval was revoked cannot accept an existing request',async()=>{
 const saved=await booking.createBooking(viewer,payload());
 await TrainerModel.updateOne({_id:trainer._id},{$set:{isVerified:false}});
 await assert.rejects(()=>booking.changeBookingStatus(trainerViewer,saved.id,'confirmed'),e=>e.status===403);
 await TrainerModel.updateOne({_id:trainer._id},{$set:{isVerified:true}});
 await UserModel.updateOne({_id:trainerUser._id},{$set:{role:'user'}});
 const currentViewer=await catalog.viewerFor(String(trainerUser._id));
 await assert.rejects(()=>booking.changeBookingStatus(currentViewer,saved.id,'confirmed'),e=>e.status===403);
 assert.equal((await TrainerBookingModel.findById(saved.id)).status,'pending');
});
test('manual city or venue search works without sharing current device location',async()=>{
 await TrainerOfferingModel.updateOne({trainerId:trainer._id},{$set:{venueAddress:'A published business in Yonkers, NY'}});
 assert.equal((await catalog.catalog(viewer,{q:'Yonkers'})).trainers.length,1);
 assert.equal((await catalog.catalog(viewer,{q:'Unlisted city'})).trainers.length,0);
});
test('paid, home, virtual and unapproved partner-venue sessions fail closed',async()=>{
 await catalog.saveOffering(trainerViewer,offeringInput({services:[{mode:'gym',durationMinutes:60,priceCents:6000,currency:'USD'}]}));
 const paid=await booking.buildQuote(viewer,quoteInput());assert.equal(paid.totalCents,6000);assert.equal(paid.canBook,false);
 await assert.rejects(()=>booking.createBooking(viewer,payload()),e=>/checkout is not configured/.test(e.message));
 assert.equal(await TrainerBookingModel.countDocuments({}),0);
 for(const [mode,venueCategory] of [['home','client_location'],['virtual','virtual']]){
  const value=offeringInput();value.services[0].mode=mode;value.slots[0].mode=mode;
  await catalog.saveOffering(trainerViewer,value);
  assert.equal((await booking.buildQuote(viewer,quoteInput({venueCategory}))).canBook,false);
 }
 await catalog.saveOffering(trainerViewer,offeringInput());
 assert.equal((await booking.buildQuote(viewer,quoteInput({venueCategory:'partner_gym'}))).canBook,false);
});
test('zero-price booking persists atomically as pending, never falsely paid',async()=>{
 const result=await booking.createBooking(viewer,payload());
 assert.equal(result.status,'pending');assert.equal(result.paymentStatus,'not_required');assert.equal(result.totalCents,0);
 const row=await TrainerBookingModel.findById(result.id).select('+venueAddress').lean();
 assert.equal(row.venueAddress,'Test venue address');assert.equal(row.trainerName,'Test Coach');
 assert.equal(String((await TrainerOfferingModel.findOne({trainerId:trainer._id})).slots[0].reservedBy),result.id);
 assert.equal(await TrainerBookingModel.countDocuments({}),1);
});
test('same request key retries return one saved booking and changed content is rejected',async()=>{
 const body=payload();const [a,b]=await Promise.all([booking.createBooking(viewer,body),booking.createBooking(viewer,body)]);
 assert.equal(a.id,b.id);assert.equal(await TrainerBookingModel.countDocuments({}),1);
 await assert.rejects(()=>booking.createBooking(viewer,{...body,shareFitnessContext:true}),e=>e.status===409);
});
test('two customers racing for a slot produce one appointment and a clear conflict',async()=>{
 const results=await Promise.allSettled([booking.createBooking(viewer,payload()),booking.createBooking(otherViewer,payload())]);
 assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
 assert.equal(results.find(r=>r.status==='rejected').reason.status,409);
 assert.equal(await TrainerBookingModel.countDocuments({}),1);
});
test('different overlapping trainer slots cannot be double-booked',async()=>{
 const input=offeringInput();const second=randomUUID();input.slots.push({...input.slots[0],id:second});
 await catalog.saveOffering(trainerViewer,input);
 const r=await Promise.allSettled([booking.createBooking(viewer,payload()),booking.createBooking(otherViewer,payload({slotId:second}))]);
 assert.equal(r.filter(v=>v.status==='fulfilled').length,1);
 assert.equal(await TrainerBookingModel.countDocuments({}),1);
});
test('reserved availability cannot be overwritten and cancellation releases the slot',async()=>{
 const result=await booking.createBooking(viewer,payload());
 await assert.rejects(()=>catalog.saveOffering(trainerViewer,offeringInput()),e=>e.status===409);
 const changed=await booking.changeBookingStatus(viewer,result.id,'cancelled');assert.equal(changed.status,'cancelled');
 const next=await booking.createBooking(otherViewer,payload());assert.notEqual(next.id,result.id);
});
test('only participants can read bookings, receipts or messages, including global admins',async()=>{
 const saved=await booking.createBooking(viewer,payload());
 for(const path of ['', '/receipt','/messages']){
  assert.equal((await request(app).get('/marketplace/bookings/'+saved.id+path).set('Authorization',auth(other))).status,404);
 }
 const admin=await user('admin');
 assert.equal((await request(app).get('/marketplace/bookings/'+saved.id).set('Authorization',auth(admin))).status,404);
 const list=await request(app).get('/marketplace/bookings').set('Authorization',auth(trainerUser));
 assert.equal(list.status,200);assert.equal(list.body.data.bookings.length,1);
});
test('trainer status privileges and state ordering are enforced',async()=>{
 const saved=await booking.createBooking(viewer,payload());
 await assert.rejects(()=>booking.changeBookingStatus(viewer,saved.id,'confirmed'),e=>e.status===409);
 await assert.rejects(()=>booking.changeBookingStatus(trainerViewer,saved.id,'completed'),e=>e.status===409);
 const accepted=await booking.changeBookingStatus(trainerViewer,saved.id,'confirmed');assert.equal(accepted.status,'confirmed');
 await assert.rejects(()=>booking.changeBookingStatus(trainerViewer,saved.id,'in_progress'),e=>e.status===409);
 const cancelled=await booking.changeBookingStatus(viewer,saved.id,'cancelled');assert.equal(cancelled.status,'cancelled');
 await assert.rejects(()=>booking.changeBookingStatus(trainerViewer,saved.id,'confirmed'),e=>e.status===409);
});
test('rescheduling atomically frees old slot, reserves the new one, and requests acceptance',async()=>{
 const input=offeringInput();const second=randomUUID();
 const nextStart=Date.now()+2*86400000;
 input.slots.push({...input.slots[0],id:second,startsAt:new Date(nextStart).toISOString(),endsAt:new Date(nextStart+3600000).toISOString()});
 await catalog.saveOffering(trainerViewer,input);
 const saved=await booking.createBooking(viewer,payload());await booking.changeBookingStatus(trainerViewer,saved.id,'confirmed');
 const changed=await booking.rescheduleBooking(trainerViewer,saved.id,second);assert.equal(changed.slotId,second);assert.equal(changed.status,'pending');
 const offers=await TrainerOfferingModel.findOne({trainerId:trainer._id});
 assert.equal(offers.slots.find(s=>s.id===slotId).reservedBy,null);
 assert.equal(String(offers.slots.find(s=>s.id===second).reservedBy),saved.id);
});
test('booking messages persist privately and close on cancellation; no encryption claim is fabricated',async()=>{
 const saved=await booking.createBooking(viewer,payload());
 const post=await request(app).post(`/marketplace/bookings/${saved.id}/messages`).set('Authorization',auth(customer)).send({text:'Question about the appointment'});
 assert.equal(post.status,200);
 const read=await request(app).get(`/marketplace/bookings/${saved.id}/messages`).set('Authorization',auth(trainerUser));
 assert.equal(read.body.data.messages[0].text,'Question about the appointment');assert.equal(read.body.data.endToEndEncrypted,undefined);
 await booking.changeBookingStatus(viewer,saved.id,'cancelled');
 assert.equal((await request(app).post(`/marketplace/bookings/${saved.id}/messages`).set('Authorization',auth(customer)).send({text:'Retry'})).status,409);
});
test('only the member may grant or revoke the booking fitness-context consent',async()=>{
 const saved=await booking.createBooking(viewer,payload());
 const url=`/marketplace/bookings/${saved.id}/consent`;
 assert.equal((await request(app).patch(url).set('Authorization',auth(trainerUser)).send({shareFitnessContext:true})).status,403);
 const consent=await request(app).patch(url).set('Authorization',auth(customer)).send({shareFitnessContext:true});
 assert.equal(consent.body.data.shareFitnessContext,true);
 const revoke=await request(app).patch(url).set('Authorization',auth(customer)).send({shareFitnessContext:false});
 assert.equal(revoke.body.data.shareFitnessContext,false);
});
test('invalid or cross-user offering writes cannot grant authority or change approvals',async()=>{
 assert.equal((await request(app).put('/marketplace/me/offering').set('Authorization',auth(customer)).send(offeringInput())).status,403);
 assert.equal((await request(app).put('/marketplace/me/offering').set('Authorization',auth(trainerUser)).send(offeringInput({tenantId:'test-other'}))).status,400);
 assert.equal((await request(app).put('/marketplace/me/offering').set('Authorization',auth(trainerUser)).send(offeringInput({videoReady:true}))).status,400);
 assert.equal((await TrainerOfferingModel.findOne({trainerId:trainer._id})).homeVisitsApproved,false);
});
