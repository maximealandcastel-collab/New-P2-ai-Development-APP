import { Router } from "express";
import { guardRole } from "../../middlewares/roleGuard";
import { createUserPost, getUserPosts } from "./userPost.controller";
import multer from "multer";

const memoryUpload = multer({
  storage: multer.memoryStorage(),
  limits: { files: 2, fields: 6, fieldSize: 4096, fileSize: 32 * 1024 * 1024 },
});

const router = Router();

// Public feed of community before/after posts
router.get("/", getUserPosts);

// Members and trainers share photos (photos kept in memory → GCS)
router.post(
  "/",
  guardRole(["user", "trainer"]),
  memoryUpload.fields([
    { name: "beforeImage", maxCount: 1 },
    { name: "video", maxCount: 1 },
    { name: "afterImage",  maxCount: 1 },
  ]),
  createUserPost,
);

export const UserPostRoutes = router;
