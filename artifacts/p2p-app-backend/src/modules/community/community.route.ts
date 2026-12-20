import { Router, RequestHandler } from "express";
import { Schema, model } from "mongoose";
import { guardRole } from "../../middlewares/roleGuard";
import { membershipsFor } from "../enterprise/enterprise.controller";
import { UserModel } from "../user/user.model";

const categories = ["Progress", "Nutrition", "Workouts", "Mindset"];
const topicSchema = new Schema({
  scope: { type: String, required: true },
  author: String, owner: String,
  title: { type: String, required: true, maxlength: 100 },
  body: { type: String, required: true, maxlength: 1600 },
  category: { type: String, required: true, enum: categories },
  likes: [String], saves: [String],
  replies: [{ author: String, owner: String, body: String, date: Date }],
}, { timestamps: true });
topicSchema.index({ scope: 1, createdAt: -1 });
const Topic = model("CommunityTopic", topicSchema);

export const CommunityRoutes = Router();
CommunityRoutes.use(guardRole(["user", "trainer", "admin"]));

const clean = (value: unknown, max: number) =>
  typeof value === "string" && value.length <= max ? value.trim() : "";

const handle: RequestHandler = async (req, res, next) => {
  try {
    const uid = String((req as any).user.id);
    const user = await UserModel.findOne({
      _id: uid, isVerified: true, isDeleted: { $ne: true },
    }).select("firstName role tenantId tenantRole gymAdminTenantIds").lean();
    const gym = req.query.gym ?? "";
    if (!user || typeof gym !== "string" ||
        (gym && !(await membershipsFor(user)).some(m => m.tenant.id === gym))) {
      res.status(403).json({ message: "Community unavailable for this account" });
      return;
    }
    const scope = gym ? "gym:" + gym : "platform";
    const identity = { owner: uid, author: user.firstName || "Member" };
    const present = (t: any, detail = false) => ({
      id: String(t._id), title: t.title, body: t.body, author: t.author,
      category: t.category, date: t.createdAt, count: t.replies.length,
      hearts: t.likes.length, liked: t.likes.includes(uid), saved: t.saves.includes(uid),
      ...(detail ? { replies: t.replies.map(({ author, body, date }: any) => ({ author, body, date })) } : {}),
    });
    const id = req.params.id;
    if (id && !/^[a-f0-9]{24}$/.test(id)) {
      res.sendStatus(400);
      return;
    }
    res.set("Cache-Control", "private, no-store");
    if (!id && req.method === "GET") {
      const topics = await Topic.find({ scope }).sort({ createdAt: -1 }).limit(100).lean();
      res.json({ data: topics.map(t => present(t)) });
      return;
    }
    const body = clean(req.body?.body, 1600);
    if (!id) {
      const title = clean(req.body?.title, 100);
      const category = clean(req.body?.category, 20);
      if (!title || !body || !categories.includes(category)) {
        res.sendStatus(400);
        return;
      }
      const topic = await Topic.create({ scope, ...identity, title, body, category });
      res.status(201).json({ data: present(topic, true) });
      return;
    }
    const filter = { scope, _id: id };
    let topic;
    if (req.method === "GET") {
      topic = await Topic.findOne(filter).lean();
    } else if (req.params.action === "reply" && body) {
      topic = await Topic.findOneAndUpdate({ ...filter, "replies.499": { $exists: false } },
        { $push: { replies: { ...identity, body, date: new Date() } } }, { new: true }).lean();
    } else if (["like", "save"].includes(String(req.params.action)) && typeof req.body?.enabled === "boolean") {
      const field = req.params.action === "like" ? "likes" : "saves";
      topic = await Topic.findOneAndUpdate(filter,
        { [req.body.enabled ? "$addToSet" : "$pull"]: { [field]: uid } }, { new: true }).lean();
    } else {
      res.sendStatus(400);
      return;
    }
    if (!topic) res.sendStatus(404);
    else res.json({ data: present(topic, true) });
  } catch (error) {
    next(error);
  }
};
CommunityRoutes.get("/", handle);
CommunityRoutes.post("/", handle);
CommunityRoutes.get("/:id", handle);
CommunityRoutes.post("/:id/:action", handle);
