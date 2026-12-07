import assert from "node:assert/strict";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { test } from "node:test";
import express from "express";
import { ContentModel } from "../src/modules/content/content.model";
import { ContentFeedRoutes } from "../src/modules/content/feed.route";

test("community feed categories match the released Flutter model", async (t) => {
  const category = {
    _id: "category-1",
    category: "Strength",
    slug: "strength",
  };
  const rows = [
    { _id: "video-1", categoryId: category._id, trainerId: "trainer-1" },
    { _id: "video-2", categoryId: "deleted-category", trainerId: "trainer-1" },
    { _id: "extra-video", categoryId: category._id },
  ];
  t.mock.method(ContentModel, "aggregate", async () => rows);
  const population = t.mock.method(
    ContentModel,
    "populate",
    async (docs: typeof rows, options: { path: string; select: string }) => {
      assert.equal(options.path, "categoryId");
      assert.equal(options.select, "category slug");
      assert.equal(docs.length, 2, "populate only the requested page");
      return docs.map((doc) => ({
        ...doc,
        categoryId: doc.categoryId === category._id ? category : null,
      }));
    },
  );
  const app = express();
  app.use("/content", ContentFeedRoutes);
  const server = app.listen(0, "127.0.0.1");
  t.after(() => {
    server.closeAllConnections();
    return new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
  });
  await once(server, "listening");
  const { port } = server.address() as AddressInfo;
  const response = await fetch(
    `http://127.0.0.1:${port}/content/feed?limit=2`,
  );
  assert.equal(response.status, 200);
  const payload = await response.json();
  assert.equal(payload.success, true);
  assert.equal(payload.data.hasMore, true);
  assert.deepEqual(payload.data.trainer, []);
  assert.equal(population.mock.callCount(), 1);
  assert.equal(payload.data.community.length, 2);
  assert.deepEqual(payload.data.community[0].categoryId, category);
  assert.equal(payload.data.community[1].categoryId, null);
  for (const video of payload.data.community) {
    assert.ok(
      video.categoryId === null ||
        (typeof video.categoryId === "object" &&
          typeof video.categoryId._id === "string"),
      "ContentCategoryRef.fromJson requires an object, never a string ID",
    );
    assert.equal(typeof video.trainerId, "string");
  }
});
