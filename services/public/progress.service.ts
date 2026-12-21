import mongoose from "mongoose";

import publicUploadConfig from "../../configs/publicUpload.config";
import { EPublicPostKind, EPublicPostVisibility } from "../../enums/publicPost.enum";
import IPublicWatchProgress from "../../interfaces/publicWatchProgress.interface";
import PublicPostModel from "../../models/publicPost.model";
import PublicWatchProgressModel from "../../models/publicWatchProgress.model";
import { PublicUser } from "../../utils/publicToken.util";
import progressValidate, {
  PublicProgressEntry,
  PublicProgressItem,
  PublicProgressListQuery,
  PublicProgressStatus,
} from "../../validates/public/progress.validate";
import storageService from "./storage.service";

// Tien do xem video theo tai khoan (docs/PLAN-luu-tien-do-xem.md muc 3.1, 3.2)
// Xem qua 95% = da xem het; "dang xem" = 5% < ratio < 95% (giong "Tiep tuc xem" cua FE-6)
const WATCHED_RATIO = 0.95;
const WATCHING_MIN_RATIO = 0.05;

type SaveStatus = "saved" | "stale" | "skipped";

// Bai duoc luu / hien tien do: video cung app, chua xoa, public hoac bai rieng tu cua chinh nguoi xem
const visibleVideoFilter = (app: string, userId: string) => ({
  app,
  deleted: false,
  kind: EPublicPostKind.video,
  $or: [{ visibility: EPublicPostVisibility.public }, { "owner.id": userId }],
});

// Luat ghi (muc 3.1) trong 1 lenh cap nhat co dieu kien (pipeline), nen 2 request gui cung luc
// khong ghi de nhau sai thu tu: watchedAt gui len moi hon thi ghi de vi tri, cu hon thi giu nguyen;
// done = done cu HOAC done gui len HOAC ratio >= 95%. Moi bieu thuc trong $set doc ban ghi truoc khi doi.
const upsertOperation = (app: string, userId: string, item: PublicProgressItem, now: Date) => {
  const watchedAt = new Date(item.watchedAt);
  const ratio = Math.min(1, item.position / item.duration);
  const done = item.done || ratio >= WATCHED_RATIO;
  const isNewer = { $lt: [{ $ifNull: ["$watchedAt", new Date(0)] }, watchedAt] };

  return {
    updateOne: {
      filter: { app, userId, postId: new mongoose.Types.ObjectId(item.postId) },
      update: [
        {
          $set: {
            position: { $cond: [isNewer, item.position, "$position"] },
            duration: { $cond: [isNewer, item.duration, "$duration"] },
            ratio: { $cond: [isNewer, ratio, "$ratio"] },
            done: { $or: [{ $eq: ["$done", true] }, done] },
            watchedAt: { $cond: [isNewer, watchedAt, "$watchedAt"] },
            createdAt: { $ifNull: ["$createdAt", now] },
            updatedAt: now,
          },
        },
      ],
      upsert: true,
    },
  };
};

interface BulkWriteErrorLike {
  code?: number;
  index?: number;
}

// Ghi qua driver MongoDB (khong qua Mongoose) de cap nhat dang pipeline khong bi doi kieu.
// 2 request cung tao moi 1 ban ghi thi 1 ben trung khoa unique: chay lai cac lenh do 1 lan (ban ghi da co).
const bulkUpsert = async (app: string, userId: string, items: PublicProgressItem[]) => {
  const now = new Date();
  const operations = items.map((item) => upsertOperation(app, userId, item, now));

  try {
    await PublicWatchProgressModel.collection.bulkWrite(operations, { ordered: false });
  } catch (error) {
    const raw = (error as { writeErrors?: BulkWriteErrorLike | BulkWriteErrorLike[] }).writeErrors;
    const writeErrors = Array.isArray(raw) ? raw : raw ? [raw] : [];
    const duplicateOnly =
      writeErrors.length > 0 &&
      writeErrors.every((writeError) => writeError.code === 11000 && writeError.index !== undefined);
    if (!duplicateOnly) {
      throw error;
    }
    const retry = writeErrors.map((writeError) => operations[writeError.index as number]);
    await PublicWatchProgressModel.collection.bulkWrite(retry, { ordered: false });
  }
};

// PUT /progress: luu nhieu muc 1 lan. Muc sai, bai khong co / khong xem duoc / khong phai video -> skipped;
// ban cu hon ban dang luu -> stale (van bat done neu xem qua 95%); con lai -> saved.
const save = async ({
  app,
  user,
  entries,
}: {
  app: string;
  user: PublicUser;
  entries: PublicProgressEntry[];
}) => {
  const statuses = new Map<string, SaveStatus>();
  entries.forEach((entry) => statuses.set(entry.postId, "skipped"));

  const items = entries
    .map((entry) => entry.item)
    .filter((item): item is PublicProgressItem => Boolean(item));

  if (items.length) {
    const postIds = items.map((item) => new mongoose.Types.ObjectId(item.postId));
    // 1 truy van cho ca request (khong truy van tung muc)
    const [posts, existing] = await Promise.all([
      PublicPostModel.find({ _id: { $in: postIds }, ...visibleVideoFilter(app, user.id) })
        .select("_id")
        .lean(),
      PublicWatchProgressModel.find({ app, userId: user.id, postId: { $in: postIds } })
        .select("postId watchedAt")
        .lean(),
    ]);

    const allowed = new Set(posts.map((post) => String(post._id)));
    const storedAt = new Map(
      existing.map((doc) => [String(doc.postId), new Date(doc.watchedAt as Date).getTime()]),
    );
    const writable = items.filter((item) => allowed.has(item.postId));

    // Trang thai tra ve doc truoc khi ghi; lenh ghi van dung du 2 request chen nhau
    writable.forEach((item) => {
      const at = storedAt.get(item.postId);
      statuses.set(item.postId, at === undefined || item.watchedAt > at ? "saved" : "stale");
    });
    if (writable.length) {
      await bulkUpsert(app, user.id, writable);
    }
  }

  return {
    items: entries.map((entry) => ({
      postId: entry.postId,
      status: statuses.get(entry.postId) as SaveStatus,
    })),
  };
};

// Ky URL anh bia giong toListItem cua post.service (cung thoi han xem).
// Khong import post.service: post.service goi lai progress.service (myProgress, xoa bai) -> vong lap.
const thumbnailUrl = (key: string) =>
  storageService.isConfigured()
    ? storageService.createViewUrl({ key, expiresIn: publicUploadConfig.URL_EXPIRES_IN.view })
    : null;

const statusFilter = (status: PublicProgressStatus): Record<string, unknown> => {
  if (status === "watching") return { ratio: { $gt: WATCHING_MIN_RATIO, $lt: WATCHED_RATIO } };
  if (status === "done") return { done: true };
  return {};
};

interface ProgressListDoc extends IPublicWatchProgress {
  post: {
    _id: unknown;
    title: string;
    subject: string;
    grade?: number | null;
    durationSec?: number | null;
    thumbnail?: { key: string } | null;
    owner?: { name?: string; picture?: string };
  };
}

interface ProgressListResult {
  summary: { total: number; watching: number; done: number }[];
  count: { total: number }[];
  items: ProgressListDoc[];
}

// Phan tu GET /progress (muc 3.2). Khong tra owner.id, email, key tep.
const toListItem = async (doc: ProgressListDoc) => ({
  postId: String(doc.postId),
  position: doc.position,
  duration: doc.duration,
  ratio: doc.ratio,
  done: doc.done,
  watchedAt: new Date(doc.watchedAt).getTime(),
  post: {
    id: String(doc.post._id),
    title: doc.post.title,
    subject: doc.post.subject,
    subjectLabel: publicUploadConfig.getSubjectLabel(doc.post.subject),
    grade: doc.post.grade ?? null,
    durationSec: doc.post.durationSec ?? null,
    thumbnailUrl: doc.post.thumbnail ? await thumbnailUrl(doc.post.thumbnail.key) : null,
    owner: {
      name: doc.post.owner?.name || "",
      picture: doc.post.owner?.picture || "",
    },
  },
});

// GET /progress: lich su xem cua chinh nguoi dang nhap, moi nhat truoc.
// $lookup sang publicPosts de bo muc co bai da xoa / khong con xem duoc; total, summary chi dem muc con lai.
const list = async ({
  app,
  user,
  query,
}: {
  app: string;
  user: PublicUser;
  query: PublicProgressListQuery;
}) => {
  const { page, limit } = query;
  const filter = statusFilter(query.status);

  const [result] = (await PublicWatchProgressModel.aggregate([
    { $match: { app, userId: user.id } },
    {
      $lookup: {
        from: PublicPostModel.collection.name,
        let: { postId: "$postId" },
        pipeline: [
          { $match: { $expr: { $eq: ["$_id", "$$postId"] } } },
          { $match: visibleVideoFilter(app, user.id) },
          {
            $project: {
              title: 1,
              subject: 1,
              grade: 1,
              durationSec: 1,
              thumbnail: 1,
              "owner.name": 1,
              "owner.picture": 1,
            },
          },
        ],
        as: "post",
      },
    },
    { $unwind: "$post" },
    {
      $facet: {
        summary: [
          {
            $group: {
              _id: null,
              total: { $sum: 1 },
              watching: {
                $sum: {
                  $cond: [
                    {
                      $and: [
                        { $gt: ["$ratio", WATCHING_MIN_RATIO] },
                        { $lt: ["$ratio", WATCHED_RATIO] },
                      ],
                    },
                    1,
                    0,
                  ],
                },
              },
              done: { $sum: { $cond: ["$done", 1, 0] } },
            },
          },
        ],
        count: [{ $match: filter }, { $count: "total" }],
        items: [
          { $match: filter },
          { $sort: { watchedAt: -1, _id: -1 } },
          { $skip: (page - 1) * limit },
          { $limit: limit },
        ],
      },
    },
  ])) as ProgressListResult[];

  const summary = result?.summary[0] || { total: 0, watching: 0, done: 0 };
  const total = result?.count[0]?.total || 0;
  const items = await Promise.all((result?.items || []).map(toListItem));

  return {
    items,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
    summary: {
      total: summary.total,
      watching: summary.watching,
      done: summary.done,
    },
  };
};

// myProgress tra kem moi bai video trong GET /posts, GET /posts/:id (muc 3.2); watchedAt la mili giay
export interface PublicMyProgress {
  position: number;
  duration: number;
  done: boolean;
  watchedAt: number;
}

// Tien do cua 1 nguoi voi nhieu bai trong 1 truy van ($in postId).
// Khong dang nhap hoac khong co bai nao -> Map rong, khong truy van.
const findMine = async (
  app: string,
  userId: string | null | undefined,
  postIds: unknown[],
): Promise<Map<string, PublicMyProgress>> => {
  const found = new Map<string, PublicMyProgress>();
  if (!userId || !postIds.length) {
    return found;
  }

  const docs = await PublicWatchProgressModel.find({ app, userId, postId: { $in: postIds } })
    .select("postId position duration done watchedAt")
    .lean();
  docs.forEach((doc) => {
    found.set(String(doc.postId), {
      position: doc.position,
      duration: doc.duration,
      done: Boolean(doc.done),
      watchedAt: new Date(doc.watchedAt as Date).getTime(),
    });
  });
  return found;
};

// Xoa bai dang (post.service.remove): xoa tien do cua moi nguoi voi bai do trong app
const removeForPost = async (app: string, postId: unknown) => {
  const result = await PublicWatchProgressModel.deleteMany({ app, postId });
  return { deleted: result.deletedCount };
};

// DELETE /progress/:postId: xoa 1 muc khoi lich su cua chinh minh; khong co van tra ket qua (deleted 0)
const removeOne = async ({ app, user, postId }: { app: string; user: PublicUser; postId: unknown }) => {
  if (!progressValidate.isPostId(postId)) {
    return { deleted: 0 };
  }
  const result = await PublicWatchProgressModel.deleteOne({
    app,
    userId: user.id,
    postId: new mongoose.Types.ObjectId(postId),
  });
  return { deleted: result.deletedCount };
};

// DELETE /progress: xoa toan bo lich su xem cua chinh minh trong app
const removeAll = async ({ app, user }: { app: string; user: PublicUser }) => {
  const result = await PublicWatchProgressModel.deleteMany({ app, userId: user.id });
  return { deleted: result.deletedCount };
};

const progressService = {
  WATCHED_RATIO,
  save,
  list,
  removeOne,
  removeAll,
  findMine,
  removeForPost,
};
export default progressService;
