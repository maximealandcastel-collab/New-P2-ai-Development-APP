import { getMyNotification } from "../../notifications/notification.controller";
jest.mock("../../notifications/pushNotification/pushNotification.controller", () => ({}));
jest.mock("../../user/user.utils", () => ({
  findUserById: (id: string) => UserModel.findById(id).lean(),
}));
import { NotificationModel as inbox } from "../../notifications/notification.model";
import { randomUUID } from "crypto";
import express from "express";
import httpTest from "supertest";
import jwt from "jsonwebtoken";
import { TrainerMarketplaceRoutes } from "../marketplace.route";
import mongoose, { Types } from "mongoose";
import { UserModel } from "../../user/user.model";
import { TrainerModel } from "../../trainer/trainer.model";
import { SubscriptionModel } from "../../subscription/subscription.model";
import { TrainerBookingModel as bookings, TrainerOfferingModel as offerings } from "../marketplace.model";
import { bookingReceipt, changeBookingStatus, createBooking, rescheduleBooking } from "../marketplace.booking";
import { buildQuote, sandboxBookingFlow } from "../marketplace.booking";
import { openCaptureLedger, verifyBookingCapture } from "../marketplace.reconciliation";

// Explicit opt-in, loopback only. Never read an application database URI.
const port = process.env.FITTECH_TEST_MONGO_PORT;
const suite = port ? describe : describe.skip;
suite("booking transactions on a local replica set", () => {
  const name = "fittech_test_" + new Types.ObjectId();
  const viewer = (role = "user") => ({
    user: { _id: new Types.ObjectId(), role, isVerified: true, isDeleted: false },
    tenantId: null, tenant: null,
  });
  const a = viewer(), b = viewer(), coach = viewer("trainer");
  const trainer = new Types.ObjectId();
  const request = (slotId: string) => ({
    trainerId: String(trainer), slotId, venueCategory: "my_facility", idempotencyKey: randomUUID(),
  });
  const time = (minutes: number) => new Date(Date.now() + minutes * 60000);
  const slots = [60, 180, 300, 420, 540, 570, 660, 720, 960, 1080, 1200, 1320].map(start => ({
    id: randomUUID(), mode: "gym", startsAt: time(start), endsAt: time(start + 60),
  }));
  beforeAll(async () => {
    if (!port || !/^\d{4,5}$/.test(port) || mongoose.connection.readyState !== 0) throw Error("Invalid test database");
    await mongoose.connect(`mongodb://127.0.0.1:${port}/${name}?replicaSet=fittechTest`, {serverSelectionTimeoutMS: 8000});
    await Promise.all([inbox.init(), bookings.init(), offerings.init(), UserModel.init(), TrainerModel.init(), SubscriptionModel.init()]);
    await UserModel.collection.insertMany([a, b, coach].map(v => ({ ...v.user, email: String(v.user._id) + "@example.test" })));
    await TrainerModel.collection.insertOne({ _id: trainer, userId: coach.user._id, name: "Test Coach", isActive: true, isVerified: true });
    for (const v of [a, b]) await SubscriptionModel.collection.insertOne({
      userId: v.user._id, status: "active", startDate: time(-60), endDate: time(1440),
    });
    await offerings.create({ trainerId: trainer, enabled: true, venueName: "Demo", venueAddress: "Test venue",
      services: [{ mode: "gym", durationMinutes: 60, priceCents: 0, currency: "USD" }], slots });
  }, 30000);
  afterAll(async () => {
    if (mongoose.connection.name === name && mongoose.connection.readyState === 1) {
      await mongoose.connection.dropDatabase();
      await mongoose.disconnect();
    }
  });

  test("authenticated trainer edits, map/list, customer booking, messaging, reschedule, receipt and cancellation", async () => {
    const prior = process.env.SESSION_SECRET;
    const secret = randomUUID();
    process.env.SESSION_SECRET = secret;
    const app = express();
    app.use(express.json(), TrainerMarketplaceRoutes);
    const api = async (actor: typeof a, method: "get"|"put"|"post"|"patch", path: string, body?: any, code=200) => {
      const token = jwt.sign({id:String(actor.user._id),role:actor.user.role},secret,{expiresIn:90});
      const r = await httpTest(app)[method](path).set("Authorization","Bearer "+token).send(body);
      if(r.status!==code) throw Error(method+" "+path+" "+r.status+" "+JSON.stringify(r.body).slice(0,260));
      return r.body.data;
    };
    try {
      const offer = {enabled:true, venuePublished:true,venueName:"Test Gym",venueAddress:"Test venue",
        latitude:41,longitude:-74,services:[{mode:"gym",durationMinutes:60,priceCents:4000,currency:"USD"}],slots:slots.slice(0,2)};
      await api(coach,"put","/me/offering",offer);
      const catalog=await api(a,"get","/catalog");
      expect(catalog.trainers).toContainEqual(expect.objectContaining({id:String(trainer)}));
      const pins=await api(a,"get","/map?west=-75&east=-73&south=40&north=42");
      expect(pins.pins[0].id).toBe(String(trainer));
      const profile=await api(a,"get","/trainers/"+trainer);
      expect(profile.offering.services[0].priceCents).toBe(4000);
      expect(profile.offering.slots[0].id).toBe(slots[0].id);
      const req=request(slots[0].id);
      const {idempotencyKey,...quote}=req;
      expect((await api(a,"post","/quotes",quote)).canBook).toBe(false);
      await api(a,"post","/bookings",req,409);
      expect(await bookings.countDocuments()).toBe(0);
      offer.services[0].priceCents=0;
      await api(coach,"put","/me/offering",offer);
      expect((await api(a,"post","/quotes",quote)).canBook).toBe(true);
      const row=await api(a,"post","/bookings",req);
      const url="/bookings/"+row.id;
      expect((await api(a,"post","/bookings",req)).id).toBe(row.id);
      await api(coach,"patch",url+"/status",{status:"confirmed"});
      await api(a,"post",url+"/messages",{text:"Check in"});
      expect((await api(coach,"get",url+"/messages")).messages[0].text).toBe("Check in");
      await api(a,"post",url+"/reschedule",{slotId:slots[1].id});
      await api(coach,"patch",url+"/status",{status:"confirmed"});
      expect((await api(a,"get",url+"/receipt")).totalCents).toBe(0);
      await api(a,"patch",url+"/status",{status:"cancelled"});
      expect((await api(coach,"get","/bookings")).bookings[0].status).toBe("cancelled");
      expect(await inbox.countDocuments({bookingId:row.id})).toBeGreaterThanOrEqual(4);
      await api(b,"get",url+"/receipt",undefined,404);
    } finally {
      if(prior===undefined) delete process.env.SESSION_SECRET; else process.env.SESSION_SECRET=prior;
    }
  },30000);
  test("sandbox checkout serializes repeated requests and verifies payment before booking",async()=>{
    const paidSlots = [2400,2520,2640].map(n=>({id:randomUUID(),mode:"gym",startsAt:time(n),endsAt:time(n+75)}));
    await offerings.updateOne({trainerId:trainer},{$push:{slots:{$each:paidSlots},
      services:{mode:"gym",durationMinutes:75,priceCents:4000,currency:"USD"}}});
    const req=request(paidSlots[0].id);
    let calls=0;
    const flow=await sandboxBookingFlow({id:"local",sandboxKey:"test-only"},async(url,init)=>{
      if(init?.method==="POST"){
        expect(String(url)).toBe("https://scl-sandbox.dev.clover.com/v1/charges");
        expect(JSON.parse(String(init.body)).amount).toBe(4000);
        calls++;
        if(calls===2) return Response.json({error:"declined"},{status:402});
        if(calls===3) throw Error("lost response");
        return Response.json({id:"sandboxA",livemode:false});
      }
      return Response.json({id:"sandboxA",livemode:false,paid:true,captured:true,status:"succeeded",
        amount:4000,currency:"usd",refunded:false,amount_refunded:0});
    });
    const token="clv_testonly";
    const results=await Promise.allSettled([flow.checkout(a,req,token),flow.checkout(a,req,token)]);
    expect(results.some(r=>r.status==="fulfilled")).toBe(true);
    const saved=await flow.checkout(a,req,token);
    expect(await flow.complete(a,req,"sandboxA")).toMatchObject({id:saved.id,paymentStatus:"paid"});
    expect(await bookingReceipt(a,saved.id)).toMatchObject({totalCents:4000,environment:"sandbox"});
    expect(calls).toBe(1);
    for(const slot of paidSlots.slice(1)){
      const input=request(slot.id);
      await expect(flow.checkout(a,input,token)).rejects.toThrow();
      await expect(flow.checkout(a,input,token)).rejects.toMatchObject({status:409});
      await expect(flow.checkout(b,request(slot.id),token)).rejects.toMatchObject({status:409});
      expect(await bookings.countDocuments({slotId:slot.id})).toBe(0);
    }
    expect(calls).toBe(3);
    expect(JSON.stringify(await mongoose.connection.collection("trainer_sandbox_intents").find().toArray())).not.toContain(token);
  },30000);
});
