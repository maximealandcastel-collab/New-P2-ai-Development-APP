// Real, isolated Mongo replica-set persistence; store responses are doubles.
// Never connects to the workspace or production database and never charges.
const {test,before,beforeEach,after}=require('node:test');
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const {mkdtempSync,rmSync}=require('node:fs');
const {tmpdir}=require('node:os');
const path=require('node:path');
const net=require('node:net');
const {createRequire}=require('node:module');
const backend=path.resolve(__dirname,'../../artifacts/p2p-app-backend');
const fromBackend=createRequire(path.join(backend,'package.json'));
// Test-process-only signing key, never a workspace or deployment credential.
process.env.SESSION_SECRET='REDACTED_CONFIGURE_SECURELY';
const mongoose=fromBackend('mongoose');
const jwt=fromBackend('jsonwebtoken');
const {MongoClient}=mongoose.mongo;
const {IAPSubscriptionModel}=require(path.join(backend,'dist/modules/iap/iap.model'));
const {UserModel}=require(path.join(backend,'dist/modules/user/user.model'));
const {EnterpriseSessionModel}=require(path.join(backend,'dist/modules/enterprise/enterprise-session.model'));
const {TenantAccessModel}=require(path.join(backend,'dist/modules/tenantAccess/tenantAccess.model'));
const {bootstrap,selectContext}=require(path.join(backend,'dist/modules/enterprise/enterprise.controller'));
const apple=require(path.join(backend,'dist/modules/iap/apple-verifier.service'));
const actualAppleVerifier=apple.verifyAppleTransaction;
const {AppleNotificationModel}=require(path.join(backend,'dist/modules/iap/apple-notification.model'));
const {SubscriptionModel}=require(path.join(backend,'dist/modules/subscription/subscription.model'));
const lifecycle=require(path.join(backend,'dist/modules/iap/apple-lifecycle.service'));
const appleFactory=require(path.join(backend,'dist/modules/iap/apple-server'));
const affiliates=require(path.join(backend,'dist/modules/affiliate/affiliate.service'));
let credits=0,storeCalls=0,expired=false;
apple.verifyAppleTransaction=async(_proof,purchaseId)=> {
  storeCalls++;
  return {purchaseDate:new Date(Date.now()-1000),
    expiresDate:new Date(Date.now()+(expired?-1000:86400000)),
    originalTransactionId:'chain-'+purchaseId.replace(/-renewal$/,'')};
};
affiliates.creditAffiliateForPurchase=async()=>{credits++;};
const {verifyIAPSubscription}=require(path.join(backend,'dist/modules/iap/iap.service'));
let mongo,dir,userId,otherId;
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
before(async()=>{
  const port=await new Promise(resolve=>{const s=net.createServer();s.listen(0,'127.0.0.1',()=>{const p=s.address().port;s.close(()=>resolve(p));});});
  dir=mkdtempSync(path.join(tmpdir(),'p2p-iap-test-'));
  mongo=spawn('mongod',['--dbpath',dir,'--port',String(port),'--bind_ip','127.0.0.1',
    '--replSet','p2p-iap-tests','--quiet'],{stdio:'ignore'});
  const direct=new MongoClient(`mongodb://127.0.0.1:${port}/?directConnection=true`,{serverSelectionTimeoutMS:500});
  let ready=false;
  for(let i=0;i<40;i++){try{await direct.connect();ready=true;break;}catch{await wait(250);}}
  assert.ok(ready,'isolated mongod must start');
  await direct.db('admin').command({replSetInitiate:{_id:'p2p-iap-tests',members:[{_id:0,host:`127.0.0.1:${port}`}]}});
  await direct.close();
  await mongoose.connect(`mongodb://127.0.0.1:${port}/iap_tests?replicaSet=p2p-iap-tests`,{serverSelectionTimeoutMS:20000});
  await IAPSubscriptionModel.init();
  await EnterpriseSessionModel.init();
  await TenantAccessModel.init();
  await AppleNotificationModel.init();
});
beforeEach(async()=>{
  await IAPSubscriptionModel.deleteMany({});
  await UserModel.deleteMany({});
  await EnterpriseSessionModel.deleteMany({});
  await TenantAccessModel.deleteMany({});
  await AppleNotificationModel.deleteMany({});
  await SubscriptionModel.deleteMany({});
  userId=new mongoose.Types.ObjectId();otherId=new mongoose.Types.ObjectId();
  await UserModel.collection.insertMany([userId,otherId].map(_id=>({
    _id,email:`${_id}@example.test`,isVerified:true,isDeleted:false,role:'user',subscriptionTier:'free',
    subscribedTrainer:new mongoose.Types.ObjectId(),
  })));
  credits=0;storeCalls=0;expired=false;
});
after(async()=>{
  await mongoose.disconnect();
  if(mongo&&mongo.exitCode===null){mongo.kill('SIGTERM');await new Promise(resolve=>mongo.once('exit',resolve));}
  if(dir)rmSync(dir,{recursive:true,force:true});
});
test('four store products activate correct access and preserve assigned trainer',async()=>{
  for(const product of ['p2p_standard_3m','p2p_standard_annual','p2p_pro_3m','p2p_pro_annual']){
    const result=await verifyIAPSubscription(String(userId),'ios',product,product,'receipt');
    assert.equal(result.isSubscribed,true);
    const user=await UserModel.findById(userId).lean();
    assert.equal(user.subscriptionTier,product.includes('_pro_')?'premium':'paid');
    assert.ok(user.subscribedTrainer,'purchase must not erase the human trainer');
  }
  assert.equal(await IAPSubscriptionModel.countDocuments({}),4);
});
test('restore rechecks store and updates one original-chain record',async()=>{
  await verifyIAPSubscription(String(userId),'ios','p2p_standard_3m','first','receipt');
  await verifyIAPSubscription(String(userId),'ios','p2p_standard_3m','first-renewal','receipt');
  assert.equal(storeCalls,2);
  assert.equal(await IAPSubscriptionModel.countDocuments({}),1);
});
test('expired replay cannot return cached active success',async()=>{
  await verifyIAPSubscription(String(userId),'ios','p2p_standard_3m','expired','receipt');
  expired=true;
  await assert.rejects(verifyIAPSubscription(String(userId),'ios','p2p_standard_3m','expired','receipt'),
    error=>error.statusCode===402);
  assert.equal(storeCalls,2);
});
test('original-chain purchase cannot be moved to another account',async()=>{
  await verifyIAPSubscription(String(userId),'ios','p2p_standard_3m','owned','receipt');
  await assert.rejects(verifyIAPSubscription(String(otherId),'ios','p2p_standard_3m','owned-renewal','receipt'),
    error=>error.statusCode===409);
  assert.equal(await IAPSubscriptionModel.countDocuments({}),1);
  assert.equal((await UserModel.findById(otherId).lean()).subscriptionTier,'free');
});
test('invalid account rolls back the purchase record atomically',async()=>{
  await UserModel.updateOne({_id:userId},{$set:{isDeleted:true}});
  await assert.rejects(verifyIAPSubscription(String(userId),'ios','p2p_pro_annual','deleted','receipt'));
  assert.equal(await IAPSubscriptionModel.countDocuments({}),0);
});
test('concurrent duplicate activations never create duplicate entitlements',async()=>{
  const results=await Promise.allSettled(Array.from({length:3},()=>
    verifyIAPSubscription(String(userId),'ios','p2p_standard_3m','concurrent','receipt')));
  assert.ok(results.some(r=>r.status==='fulfilled'));
  assert.equal(await IAPSubscriptionModel.countDocuments({}),1);
  for(const result of results)if(result.status==='rejected')assert.equal(result.reason.statusCode,409);
});
test('legacy affiliate handling is not credited a second time on restore',async()=>{
  await verifyIAPSubscription(String(userId),'ios','month_1','legacy','receipt');
  await verifyIAPSubscription(String(userId),'ios','month_1','legacy','receipt');
  assert.equal(credits,1);
});
test('unknown and malformed purchases never reach the store or database',async()=>{
  for(const [product,proof] of [['unknown','receipt'],['p2p_standard_3m',{}]]){
    await assert.rejects(verifyIAPSubscription(String(userId),'ios',product,'bad',proof));
  }
  assert.equal(storeCalls,0);
  assert.equal(await IAPSubscriptionModel.countDocuments({}),0);
});
function req(body, key=process.env.SESSION_SECRET) {
  return {headers:{authorization:'REDACTED_CONFIGURE_SECURELY'+jwt.sign({id:String(userId),role:'user'},key)},body};
}
function res() {
  return {statusCode:200,body:null,status(code){this.statusCode=code;return this;},json(body){this.body=body;return this;}};
}
async function gymMember(){
  await UserModel.updateOne({_id:userId},{$set:{tenantId:'kmf-fitness',tenantRole:'member'}});
  await TenantAccessModel.create({tenantId:'kmf-fitness',displayName:'KMF Fitness',isLive:true,
    branding:{primaryColor:'#123456',logoUrl:'https://example.test/approved.png'},
    locations:[{id:'location-a',name:'Test location'}]});
}
test('personal bootstrap works without gym membership; invalid JWT is denied',async()=>{
  const result=res();await bootstrap(req(),result);
  assert.equal(result.statusCode,200);assert.equal(result.body.data.context,null);
  const denied=res();await bootstrap(req(undefined,'wrong-key'),denied);
  assert.equal(denied.statusCode,401);
});
test('gym/location preference survives a fresh authenticated bootstrap',async()=>{
  await gymMember();
  const chosen=res();await selectContext(req({tenantId:'kmf-fitness',locationId:'location-a'}),chosen);
  assert.equal(chosen.statusCode,200);
  assert.equal(chosen.body.data.context.tenant.primaryColor,'#123456');
  const restored=res();await bootstrap(req(),restored);
  assert.equal(restored.body.data.currentTenantId,'kmf-fitness');
  assert.equal(restored.body.data.locationId,'location-a');
  assert.equal(await EnterpriseSessionModel.countDocuments({userId}),1);
});
test('foreign gym/location cannot alter the saved preference',async()=>{
  await gymMember();
  for(const body of [{tenantId:'foreign'},{tenantId:'kmf-fitness',locationId:'foreign'}]){
    const result=res();await selectContext(req(body),result);
    assert.equal(result.statusCode,403);
  }
  assert.equal(await EnterpriseSessionModel.countDocuments({userId}),0);
});
test('personal-mode selection persists, and another account does not inherit it',async()=>{
  await gymMember();
  const chosen=res();await selectContext(req({tenantId:null}),chosen);
  const restored=res();await bootstrap(req(),restored);
  assert.equal(restored.body.data.context,null);
  assert.ok(await EnterpriseSessionModel.findOne({userId,tenantId:null}));
  assert.equal(await EnterpriseSessionModel.findOne({userId:otherId}),null);
});
test('revoked gym access is rechecked rather than restored from cached preference',async()=>{
  await gymMember();
  const chosen=res();await selectContext(req({tenantId:'kmf-fitness'}),chosen);
  await TenantAccessModel.updateOne({tenantId:'kmf-fitness'},{$set:{isLive:false}});
  const restored=res();await bootstrap(req(),restored);
  assert.equal(restored.body.data.context,null);
});
test('global admin role does not invent gym membership',async()=>{
  await UserModel.updateOne({_id:userId},{$set:{role:'admin'}});
  const result=res();await bootstrap(req(),result);
  assert.equal(result.body.data.context,null);
});
test('actual Apple verifier rejects malformed input before any store request',async()=>{
  await assert.rejects(actualAppleVerifier('', '100000001','p2p_standard_3m'),/missing/);
  await assert.rejects(actualAppleVerifier('receipt','not-a-store-id','p2p_standard_3m'),/invalid/);
});
test('database outage is unavailable data, not a revoked session',async()=>{
  const original=UserModel.findOne;
  UserModel.findOne=()=>{throw new Error('isolated database failure');};
  try{
    const result=res();await bootstrap(req(),result);
    assert.equal(result.statusCode,503);
    assert.equal(result.body.success,false);
    assert.equal(result.body.data,null);
  }finally{UserModel.findOne=original;}
});
test('legacy Android token ownership is preserved before any store request',async()=>{
  await IAPSubscriptionModel.create({userId,platform:'android',productId:'month_1',
    subscriptionTier:'monthly',purchaseId:'old-google-order',purchaseToken:'REDACTED_CONFIGURE_SECURELY',
    startDate:new Date(),endDate:new Date(Date.now()+86400000),status:'active'});
  await assert.rejects(
    verifyIAPSubscription(String(otherId),'android','month_1','changed-order','legacy-token'),
    error=>error.statusCode===409,
  );
  assert.equal(await IAPSubscriptionModel.countDocuments({}),1);
  assert.equal((await UserModel.findById(otherId).lean()).subscriptionTier,'free');
});

async function lifecycleSnapshot(overrides={}) {
  await verifyIAPSubscription(String(userId),'ios','p2p_standard_3m','lifecycle','receipt');
  const row=await IAPSubscriptionModel.findOne({userId}).lean();
  return {originalTransactionId:row.originalTransactionId,purchaseId:'100000222',
    productId:row.productId,startDate:row.startDate,endDate:row.endDate,
    status:'active',signedDate:Date.now(),billingState:'active',
    autoRenewEnabled:true,...overrides};
}
const receipt=(uuid='event-1')=>({notificationUUID:uuid,environment:'Production',
  notificationType:'DID_RENEW'});
test('Apple renewal updates subscription and user together without changing the trainer',async()=>{
  const endDate=new Date(Date.now()+90*86400000);
  const snapshot=await lifecycleSnapshot({endDate});
  await lifecycle.applyAppleSubscription(snapshot,receipt());
  const row=await IAPSubscriptionModel.findOne({userId}).lean();
  const user=await UserModel.findById(userId).lean();
  assert.equal(+row.endDate,+endDate);
  assert.equal(+user.subscriptionEndDate,+endDate);
  assert.ok(user.subscribedTrainer);
});
test('Apple cancellation keeps paid access until its expiration',async()=>{
  const snapshot=await lifecycleSnapshot({autoRenewEnabled:false});
  await lifecycle.applyAppleSubscription(snapshot,receipt());
  assert.equal((await UserModel.findById(userId).lean()).subscriptionTier,'paid');
  assert.equal((await IAPSubscriptionModel.findOne({userId}).lean()).appleAutoRenewEnabled,false);
});
test('Apple refund removes only the refunded IAP grant, preserving trainer assignment',async()=>{
  const snapshot=await lifecycleSnapshot({status:'refunded',billingState:'revoked'});
  await lifecycle.applyAppleSubscription(snapshot,receipt());
  const user=await UserModel.findById(userId).lean();
  assert.equal(user.subscriptionTier,'free');
  assert.equal(user.subscriptionEndDate,undefined);
  assert.ok(user.subscribedTrainer);
});
test('Apple refund preserves an independently active Pro subscription',async()=>{
  const snapshot=await lifecycleSnapshot({status:'refunded',billingState:'revoked'});
  await verifyIAPSubscription(String(userId),'ios','p2p_pro_annual','separate-pro','receipt');
  await lifecycle.applyAppleSubscription(snapshot,receipt());
  assert.equal((await UserModel.findById(userId).lean()).subscriptionTier,'premium');
});
test('Apple refund preserves independently paid Clover/promo membership access',async()=>{
  const snapshot=await lifecycleSnapshot({status:'refunded',billingState:'revoked'});
  const endDate=new Date(Date.now()+30*86400000);
  await SubscriptionModel.collection.insertOne({userId,trainerId:new mongoose.Types.ObjectId(),
    source:'promo',status:'active',startDate:new Date(),endDate});
  await lifecycle.applyAppleSubscription(snapshot,receipt());
  const user=await UserModel.findById(userId).lean();
  assert.equal(user.subscriptionTier,'paid');
  assert.equal(+user.subscriptionEndDate,+endDate);
});
test('duplicate and concurrent Apple deliveries apply exactly once',async()=>{
  const snapshot=await lifecycleSnapshot();
  const outcomes=await Promise.all([
    lifecycle.applyAppleSubscription(snapshot,receipt()),
    lifecycle.applyAppleSubscription(snapshot,receipt()),
  ]);
  assert.ok(outcomes.includes('duplicate'));
  assert.equal(await AppleNotificationModel.countDocuments({}),1);
  assert.equal(await IAPSubscriptionModel.countDocuments({userId}),1);
});
test('a delayed pre-refund update cannot reactivate a refunded subscription',async()=>{
  const snapshot=await lifecycleSnapshot({status:'refunded',billingState:'revoked'});
  await lifecycle.applyAppleSubscription(snapshot,receipt('refund'));
  assert.equal(await lifecycle.applyAppleSubscription({...snapshot,status:'active',
    signedDate:snapshot.signedDate-1},receipt('old-renewal')),'stale');
  assert.equal((await UserModel.findById(userId).lean()).subscriptionTier,'free');
});
test('Apple notification cannot attach an unknown transaction chain to any account',async()=>{
  const snapshot=await lifecycleSnapshot({originalTransactionId:'unknown-chain'});
  const before=await UserModel.findById(userId).lean();
  assert.equal(await lifecycle.applyAppleSubscription(snapshot,receipt()),'unlinked');
  assert.equal(+((await UserModel.findById(userId).lean()).subscriptionEndDate),
    +before.subscriptionEndDate);
  assert.equal(await IAPSubscriptionModel.countDocuments({originalTransactionId:'unknown-chain'}),0);
});
test('a profile write failure rolls back the notification receipt and entitlement',async()=>{
  const snapshot=await lifecycleSnapshot({status:'refunded',billingState:'revoked'});
  const original=UserModel.findByIdAndUpdate;
  UserModel.findByIdAndUpdate=()=>{throw new Error('test write failure');};
  try { await assert.rejects(lifecycle.applyAppleSubscription(snapshot,receipt())); }
  finally { UserModel.findByIdAndUpdate=original; }
  assert.equal((await IAPSubscriptionModel.findOne({userId}).lean()).status,'active');
  assert.equal(await AppleNotificationModel.countDocuments({}),0);
});
test('missed Apple notifications are repaired from current verified store status',async()=>{
  const snapshot=await lifecycleSnapshot();
  const original=appleFactory.appleServer;
  appleFactory.appleServer=()=>({
    client:{getAllSubscriptionStatuses:async()=>({data:[{lastTransactions:[{
      originalTransactionId:snapshot.originalTransactionId,status:5,
      signedTransactionInfo:'verified-store-jws'}]}]})},
    verifier:{verifyAndDecodeTransaction:async()=>({
      originalTransactionId:snapshot.originalTransactionId,transactionId:'100000222',
      productId:snapshot.productId,purchaseDate:+snapshot.startDate,
      expiresDate:+snapshot.endDate,signedDate:snapshot.signedDate,revocationDate:Date.now(),
    })},
  });
  try { await lifecycle.reconcileAppleSubscriptions(); }
  finally { appleFactory.appleServer=original; }
  assert.equal((await UserModel.findById(userId).lean()).subscriptionTier,'free');
});
test('Apple outage defers reconciliation without revoking valid paid access',async()=>{
  await lifecycleSnapshot();
  const original=appleFactory.appleServer;
  appleFactory.appleServer=()=>({client:{getAllSubscriptionStatuses:async()=>{
    throw new Error('store temporarily unavailable');}}});
  try { await lifecycle.reconcileAppleSubscriptions(); }
  finally { appleFactory.appleServer=original; }
  assert.equal((await UserModel.findById(userId).lean()).subscriptionTier,'paid');
  assert.ok((await IAPSubscriptionModel.findOne({userId}).lean()).appleNextReconcileAt>new Date());
});
test('Apple expiration clears its own profile projection',async()=>{
  const snapshot=await lifecycleSnapshot({status:'expired',billingState:'expired',
    endDate:new Date(Date.now()-1)});
  await lifecycle.applyAppleSubscription(snapshot,receipt());
  assert.equal((await UserModel.findById(userId).lean()).subscriptionTier,'free');
});
test('legacy monthly profile access is still revoked with its Apple refund',async()=>{
  await verifyIAPSubscription(String(userId),'ios','month_1','legacy-life','receipt');
  const row=await IAPSubscriptionModel.findOne({userId}).lean();
  await UserModel.updateOne({_id:userId},{$set:{subscriptionTier:'monthly'}});
  await lifecycle.applyAppleSubscription({
    originalTransactionId:row.originalTransactionId,purchaseId:'100000222',
    productId:row.productId,startDate:row.startDate,endDate:row.endDate,
    status:'refunded',signedDate:Date.now(),billingState:'revoked',autoRenewEnabled:false,
  },receipt());
  assert.equal((await UserModel.findById(userId).lean()).subscriptionTier,'free');
});
test('signed notification is verified and current status fetched; duplicate skips store lookup',async()=>{
  const snapshot=await lifecycleSnapshot();
  const original=appleFactory.appleServer;
  let verifications=0,lookups=0;
  const tx={originalTransactionId:snapshot.originalTransactionId,transactionId:'100000222',
    productId:snapshot.productId,purchaseDate:+snapshot.startDate,
    expiresDate:+snapshot.endDate,signedDate:snapshot.signedDate,revocationDate:Date.now()};
  appleFactory.appleServer=()=>({
    environment:'Production',
    client:{getAllSubscriptionStatuses:async()=>{
      lookups++;return {data:[{lastTransactions:[{originalTransactionId:tx.originalTransactionId,
        status:5,signedTransactionInfo:'current-apple-jws'}]}]};}},
    verifier:{
      verifyAndDecodeNotification:async payload=>{
        assert.equal(payload,'signed-apple-notification');
        return {notificationUUID:'apple-uuid',notificationType:'DID_RENEW',
          data:{signedTransactionInfo:'event-apple-jws'}};
      },
      verifyAndDecodeTransaction:async()=>{verifications++;return tx;},
    },
  });
  try {
    assert.equal(await lifecycle.processAppleNotification('signed-apple-notification'),'updated');
    assert.equal(await lifecycle.processAppleNotification('signed-apple-notification'),'duplicate');
  } finally { appleFactory.appleServer=original; }
  assert.equal(lookups,1);
  assert.equal(verifications,2);
  assert.equal((await UserModel.findById(userId).lean()).subscriptionTier,'free');
  assert.equal(await AppleNotificationModel.countDocuments({}),1);
});
