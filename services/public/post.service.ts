import mongoose from "mongoose";

import publicUploadConfig from "../../configs/publicUpload.config";
import {
  EPublicPostKind,
  EPublicPostVisibility,
  EPublicUploadPurpose,
  EPublicUploadStatus,
} from "../../enums/publicPost.enum";
import { PublicHttpError } from "../../helpers/publicError.helper";
import publicTextHelper from "../../helpers/publicText.helper";
import IPublicPost, { IPublicPostFile } from "../../interfaces/publicPost.interface";
import PublicPostModel from "../../models/publicPost.model";
import PublicUploadModel from "../../models/publicUpload.model";
import { PublicUser } from "../../utils/publicToken.util";
import postValidate, {
  PublicPostInfo,
  PublicPostInput,
  PublicPostListQuery,
  PublicPostSort,
} from "../../validates/public/post.validate";
import chatService from "./chat.service";
import progressService from "./progress.service";
import realtimeService from "./realtime.service";
import storageService from "./storage.service";
import uploadService from "./upload.service";

const FILE_NOT_FOUND = "File not found or already used, please upload again";

// Mot tep trong yeu cau tao bai: key + purpose bat buoc trong publicUploads
interface FileClaim {
  key: string;
  name?: string;
  purpose: EPublicUploadPurpose;
}

interface CheckedFile extends FileClaim {
  uploadId: unknown;
  size: number;
  mimeType: string;
  ext: string;
  uploadName: string;
}

// Tep trong yeu cau: tep chinh, tai lieu kem, anh bia (muc 3.1 buoc 3)
const listClaims = (input: PublicPostInput): FileClaim[] => {
  const claims: FileClaim[] = [
    {
      key: input.file.key,
      name: input.file.name,
      purpose:
        input.kind === EPublicPostKind.video
          ? EPublicUploadPurpose.video
          : EPublicUploadPurpose.document,
    },
    ...input.attachments.map((attachment) => ({
      key: attachment.key,
      name: attachment.name,
      purpose: EPublicUploadPurpose.attachment,
    })),
  ];
  if (input.thumbnail) {
    claims.push({ key: input.thumbnail.key, purpose: EPublicUploadPurpose.thumbnail });
  }
  return claims;
};

// Kiem tra tung tep: thuoc dung app, dung nguoi, dang pending, dung purpose; co that tren kho;
// dung luong that khong vuot gioi han. Cap nhat size that vao publicUploads.
const checkFiles = async (app: string, ownerId: string, claims: FileClaim[]): Promise<CheckedFile[]> => {
  const uploads = await PublicUploadModel.find({
    app,
    ownerId,
    key: { $in: claims.map((claim) => claim.key) },
    status: EPublicUploadStatus.pending,
  }).lean();

  const pairs = claims.map((claim) => {
    const upload = uploads.find((item) => item.key === claim.key && item.purpose === claim.purpose);
    if (!upload) {
      throw new PublicHttpError(400, FILE_NOT_FOUND);
    }
    return { claim, upload };
  });

  const heads = await Promise.all(pairs.map(({ claim }) => storageService.headObject(claim.key)));

  const checked: CheckedFile[] = [];
  for (const [index, { claim, upload }] of pairs.entries()) {
    const head = heads[index];
    if (!head) {
      throw new PublicHttpError(400, "File has not been uploaded yet, please upload again");
    }

    const maxBytes = publicUploadConfig.getMaxBytes(claim.purpose);
    if (head.size > maxBytes) {
      await storageService.deleteObjects([claim.key]);
      await uploadService.markDeleted({ _id: upload._id }, { size: head.size });
      throw new PublicHttpError(400, `File ${upload.name} is too large, please upload again`);
    }

    if (head.size !== upload.size) {
      await PublicUploadModel.updateOne({ _id: upload._id }, { size: head.size });
    }

    checked.push({
      ...claim,
      uploadId: upload._id,
      size: head.size,
      mimeType: upload.mimeType,
      ext: upload.ext,
      uploadName: upload.name,
    });
  }
  return checked;
};

// Tra cac tep da giu cho bai nay ve pending (khi tao bai loi giua chung)
const releaseFiles = async (uploadIds: unknown[], postId: string) => {
  if (!uploadIds.length) {
    return;
  }
  await PublicUploadModel.updateMany(
    { _id: { $in: uploadIds }, status: EPublicUploadStatus.used, postId },
    { status: EPublicUploadStatus.pending, postId: null },
  );
};

// Giu tep cho bai: pending -> used co dieu kien, de 1 tep khong bi dung cho 2 bai khi gui trung.
const claimFiles = async (files: CheckedFile[], postId: string) => {
  const claimed: unknown[] = [];
  for (const file of files) {
    const result = await PublicUploadModel.updateOne(
      { _id: file.uploadId, status: EPublicUploadStatus.pending },
      { status: EPublicUploadStatus.used, postId },
    );
    if (result.modifiedCount !== 1) {
      await releaseFiles(claimed, postId);
      throw new PublicHttpError(400, FILE_NOT_FOUND);
    }
    claimed.push(file.uploadId);
  }
  return claimed;
};

const toPostFile = (file: CheckedFile): IPublicPostFile => ({
  key: file.key,
  name: file.name || file.uploadName,
  size: file.size,
  mimeType: file.mimeType,
  ext: file.ext,
});

// POST /posts
const create = async ({
  app,
  user,
  input,
}: {
  app: string;
  user: PublicUser;
  input: PublicPostInput;
}) => {
  if (!storageService.isConfigured()) {
    throw new PublicHttpError(503, "File storage is not configured");
  }

  const files = await checkFiles(app, user.id, listClaims(input));
  const [mainFile, ...rest] = files;
  const attachments = rest.filter((file) => file.purpose === EPublicUploadPurpose.attachment);
  const thumbnail = rest.find((file) => file.purpose === EPublicUploadPurpose.thumbnail);

  const postId = new mongoose.Types.ObjectId();
  const claimed = await claimFiles(files, postId.toString());

  try {
    const post = await PublicPostModel.create({
      _id: postId,
      app,
      kind: input.kind,
      title: input.title,
      description: input.description,
      subject: input.subject,
      grade: input.grade,
      docType: input.docType,
      hasAnswer: input.hasAnswer,
      tags: input.tags,
      visibility: input.visibility,
      allowDownload: input.allowDownload,
      allowQuestions: input.allowQuestions,
      file: toPostFile(mainFile),
      attachments: attachments.map(toPostFile),
      thumbnail: thumbnail
        ? { key: thumbnail.key, size: thumbnail.size, mimeType: thumbnail.mimeType }
        : null,
      durationSec: input.durationSec,
      owner: {
        id: user.id,
        email: user.email,
        name: user.name,
        picture: user.picture || "",
      },
      stats: { views: 0, downloads: 0 },
      searchText: publicTextHelper.normalize([input.title, ...input.tags, user.name].join(" ")),
      deleted: false,
      deletedAt: null,
    });

    return toDetail(post.toObject() as IPublicPost, user);
  } catch (error) {
    await releaseFiles(claimed, postId.toString());
    await PublicPostModel.deleteOne({ _id: postId }).catch(() => undefined);
    throw error;
  }
};

const viewUrl = (key: string, fileName?: string) =>
  storageService.createViewUrl({
    key,
    fileName,
    expiresIn: publicUploadConfig.URL_EXPIRES_IN.view,
  });

// Phan tu danh sach (muc 3.5). Khong tra email, owner.id, searchText, key.
const toListItem = async (post: IPublicPost) => ({
  id: String(post._id),
  kind: post.kind,
  title: post.title,
  subject: post.subject,
  subjectLabel: publicUploadConfig.getSubjectLabel(post.subject),
  grade: post.grade,
  docType: post.docType,
  docTypeLabel: post.docType ? publicUploadConfig.getDocTypeLabel(post.docType) : null,
  hasAnswer: post.hasAnswer,
  tags: post.tags,
  visibility: post.visibility,
  file: {
    name: post.file.name,
    size: post.file.size,
    ext: post.file.ext,
  },
  durationSec: post.durationSec,
  thumbnailUrl: post.thumbnail ? await viewUrl(post.thumbnail.key) : null,
  owner: {
    name: post.owner.name,
    picture: post.owner.picture,
  },
  stats: {
    views: post.stats.views,
    downloads: post.stats.downloads,
  },
  createdAt: post.createdAt,
});

// myProgress (docs/PLAN-luu-tien-do-xem.md muc 3.2): chi bai video co truong nay;
// nguoi xem chua dang nhap hoac chua xem -> null. Bai tai lieu: khong them truong.
const withMyProgress = <T extends object>(
  item: T,
  post: IPublicPost,
  progress: Map<string, unknown>,
) =>
  post.kind === EPublicPostKind.video
    ? { ...item, myProgress: progress.get(String(post._id)) || null }
    : item;

// Chi tiet bai (muc 3.5): phan tu danh sach + mo ta, URL xem tep chinh va tai lieu kem, quyen cua nguoi xem.
// viewer: nguoi xem da dang nhap (co the khong co).
const toDetail = async (post: IPublicPost, viewer?: PublicUser | null) => {
  const isOwner = Boolean(viewer && viewer.id === post.owner.id);
  const progress =
    post.kind === EPublicPostKind.video
      ? await progressService.findMine(post.app, viewer?.id, [post._id])
      : new Map();

  return withMyProgress({
    ...(await toListItem(post)),
    description: post.description,
    allowDownload: post.allowDownload,
    allowQuestions: post.allowQuestions !== false,
    fileUrl: await viewUrl(post.file.key, post.file.name),
    attachments: await Promise.all(
      post.attachments.map(async (attachment) => ({
        name: attachment.name,
        size: attachment.size,
        ext: attachment.ext,
        url: await viewUrl(attachment.key, attachment.name),
      })),
    ),
    isOwner,
    canDownload: post.allowDownload || isOwner,
    updatedAt: post.updatedAt,
  }, post, progress);
};

// Sap phu theo _id de phan trang on dinh khi nhieu bai cung gia tri
const SORT_FIELDS: Record<PublicPostSort, Record<string, 1 | -1>> = {
  newest: { createdAt: -1, _id: -1 },
  views: { "stats.views": -1, _id: -1 },
  downloads: { "stats.downloads": -1, _id: -1 },
};

// Truong khong can cho danh sach (va khong bao gio tra ra ngoai)
const LIST_EXCLUDED_FIELDS = "-searchText -description -attachments -owner.email";

// GET /posts. viewer: nguoi xem da dang nhap (bat buoc khi mine = true, validate da kiem tra).
const list = async ({
  app,
  viewer,
  query,
}: {
  app: string;
  viewer: PublicUser | null;
  query: PublicPostListQuery;
}) => {
  const filter: Record<string, unknown> = { app, deleted: false };

  if (query.mine && viewer) {
    filter["owner.id"] = viewer.id;
  } else {
    filter.visibility = EPublicPostVisibility.public;
  }
  if (query.kind) filter.kind = query.kind;
  if (query.subjects.length) filter.subject = { $in: query.subjects };
  if (query.grades.length) filter.grade = { $in: query.grades };
  if (query.docTypes.length) filter.docType = { $in: query.docTypes };
  if (query.exts.length) filter["file.ext"] = { $in: query.exts };
  if (query.hasAnswer) filter.hasAnswer = true;
  if (query.excludeId) filter._id = { $ne: new mongoose.Types.ObjectId(query.excludeId) };
  if (query.words.length) {
    // Tu nao cung phai co trong searchText (chuoi da bo dau)
    filter.$and = query.words.map((word) => ({
      searchText: { $regex: publicTextHelper.escapeRegex(word) },
    }));
  }

  const { page, limit } = query;
  const [total, posts] = await Promise.all([
    PublicPostModel.countDocuments(filter),
    PublicPostModel.find(filter)
      .sort(SORT_FIELDS[query.sort])
      .skip((page - 1) * limit)
      .limit(limit)
      .select(LIST_EXCLUDED_FIELDS)
      .lean(),
  ]);

  // Tien do xem cua nguoi dang nhap voi cac video trong trang: 1 truy van cho ca trang
  const pagePosts = posts as unknown as IPublicPost[];
  const progress = await progressService.findMine(
    app,
    viewer?.id,
    pagePosts.filter((post) => post.kind === EPublicPostKind.video).map((post) => post._id),
  );

  // Ky URL la phep tinh cuc bo, khong goi kho qua mang
  const items = await Promise.all(
    pagePosts.map(async (post) => withMyProgress(await toListItem(post), post, progress)),
  );

  return {
    items,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
};

// Bai nguoi xem duoc phep thay: cung app, chua xoa, public hoac la chu bai.
// Khong thoa (ke ca id sai dinh dang) -> 404 "Post not found". BE-5 dung lai cho sua, xoa, tai.
const findVisible = async (app: string, id: unknown, viewer?: PublicUser | null) => {
  if (!postValidate.isPostId(id)) {
    throw new PublicHttpError(404, "Post not found");
  }

  const post = (await PublicPostModel.findOne({ _id: id, app, deleted: false }).lean()) as
    | IPublicPost
    | null;
  const isOwner = Boolean(post && viewer && post.owner.id === viewer.id);
  if (!post || (post.visibility !== EPublicPostVisibility.public && !isOwner)) {
    throw new PublicHttpError(404, "Post not found");
  }
  return post;
};

// GET /posts/:id
const detail = async ({
  app,
  id,
  viewer,
}: {
  app: string;
  id: unknown;
  viewer: PublicUser | null;
}) => toDetail(await findVisible(app, id, viewer), viewer);

// Bai cua chinh nguoi dang nhap: khong thay (luat 404 o tren) -> 404, khong phai chu bai -> 403
const findOwned = async (app: string, id: unknown, user: PublicUser) => {
  const post = await findVisible(app, id, user);
  if (post.owner.id !== user.id) {
    throw new PublicHttpError(403, "You are not the owner of this post");
  }
  return post;
};

// PATCH /posts/:id: sua thong tin, khong doi tep. Tinh lai searchText.
const update = async ({
  app,
  id,
  user,
  patch,
}: {
  app: string;
  id: unknown;
  user: PublicUser;
  patch: Partial<PublicPostInfo>;
}) => {
  const post = await findOwned(app, id, user);

  const changes: Partial<PublicPostInfo> & { searchText?: string } = { ...patch };
  if (post.kind === EPublicPostKind.video) {
    // docType, hasAnswer chi cho tai lieu
    delete changes.docType;
    delete changes.hasAnswer;
  }
  if (changes.title !== undefined || changes.tags !== undefined) {
    const title = changes.title ?? post.title;
    const tags = changes.tags ?? post.tags;
    changes.searchText = publicTextHelper.normalize([title, ...tags, post.owner.name].join(" "));
  }

  const updated = (await PublicPostModel.findOneAndUpdate(
    { _id: post._id, app, deleted: false, "owner.id": user.id },
    { $set: changes },
    { new: true },
  ).lean()) as IPublicPost | null;
  if (!updated) {
    throw new PublicHttpError(404, "Post not found");
  }
  // Nguoi dang mo hoi dap cua bai thay ngay hoi dap bi tat / bat lai (PLAN-hoi-dap-theo-bai.md muc 3.4)
  if (changes.allowQuestions !== undefined && changes.allowQuestions !== (post.allowQuestions !== false)) {
    await realtimeService.publish(app, post._id, "room.updated", {
      allowQuestions: changes.allowQuestions,
    });
  }
  return toDetail(updated, user);
};

// DELETE /posts/:id: xoa mem bai, xoa han tep trong kho, chuyen publicUploads cua bai sang deleted.
// Loi khi xoa trong kho chi ghi log; tep xoa loi se duoc xoa lai sau (uploadService.purgeDeleted).
const remove = async ({ app, id, user }: { app: string; id: unknown; user: PublicUser }) => {
  const post = await findOwned(app, id, user);

  const result = await PublicPostModel.updateOne(
    { _id: post._id, app, deleted: false, "owner.id": user.id },
    { deleted: true, deletedAt: new Date() },
  );
  if (result.modifiedCount !== 1) {
    throw new PublicHttpError(404, "Post not found");
  }

  const keys = [
    post.file.key,
    ...post.attachments.map((attachment) => attachment.key),
    ...(post.thumbnail ? [post.thumbnail.key] : []),
  ];
  try {
    const { failed } = await storageService.deleteObjects(keys);
    if (failed.length) {
      console.error("Public post delete: files left in storage, will retry later:", failed);
    }
  } catch (error) {
    console.error("Public post delete: storage error, will retry later:", error);
  }

  await uploadService.markDeleted({
    app,
    postId: String(post._id),
    status: EPublicUploadStatus.used,
  });

  // Tien do xem cua moi nguoi voi video nay (PLAN-luu-tien-do-xem.md TD-2).
  // Loi chi ghi log: bai van xoa xong, GET /progress da tu an muc co bai da xoa.
  if (post.kind === EPublicPostKind.video) {
    try {
      await progressService.removeForPost(app, post._id);
    } catch (error) {
      console.error("Public post delete: watch progress left, hidden from /progress:", error);
    }
  }

  // Hoi dap cua bai (PLAN-hoi-dap-theo-bai.md HD-2). Loi chi ghi log: bai van xoa xong,
  // hop tin va GET messages da tu an phong co bai da xoa.
  try {
    await chatService.removeForPost(app, post._id);
  } catch (error) {
    console.error("Public post delete: Q&A messages left, hidden from /chat:", error);
  }
  return { id: String(post._id) };
};

// POST /posts/:id/view: +1 luot xem, chi voi bai public chua xoa. Khong doi updatedAt.
const addView = async ({ app, id }: { app: string; id: unknown }) => {
  if (!postValidate.isPostId(id)) {
    throw new PublicHttpError(404, "Post not found");
  }

  const post = (await PublicPostModel.findOneAndUpdate(
    { _id: id, app, deleted: false, visibility: EPublicPostVisibility.public },
    { $inc: { "stats.views": 1 } },
    { new: true, timestamps: false, projection: { stats: 1 } },
  ).lean()) as Pick<IPublicPost, "stats"> | null;
  if (!post) {
    throw new PublicHttpError(404, "Post not found");
  }
  return { views: post.stats.views };
};

// POST /posts/:id/download: kiem tra quyen tai, +1 luot tai, tra URL tai xuong 10 phut (muc 3.4).
// attachment: so thu tu tai lieu kem (bat dau tu 0); khong gui = tep chinh.
const download = async ({
  app,
  id,
  viewer,
  attachment,
}: {
  app: string;
  id: unknown;
  viewer: PublicUser | null;
  attachment?: unknown;
}) => {
  const post = await findVisible(app, id, viewer);
  const isOwner = Boolean(viewer && viewer.id === post.owner.id);
  if (!post.allowDownload && !isOwner) {
    throw new PublicHttpError(403, "The owner does not allow downloads");
  }

  let file: IPublicPostFile = post.file;
  if (attachment !== undefined && attachment !== "") {
    const raw = typeof attachment === "string" ? attachment.trim() : "";
    const found = /^\d{1,2}$/.test(raw) ? post.attachments[Number(raw)] : undefined;
    if (!found) {
      throw new PublicHttpError(404, "Attachment not found");
    }
    file = found;
  }

  if (!storageService.isConfigured()) {
    throw new PublicHttpError(503, "File storage is not configured");
  }
  const url = await storageService.createDownloadUrl({
    key: file.key,
    fileName: file.name,
    expiresIn: publicUploadConfig.URL_EXPIRES_IN.download,
  });

  await PublicPostModel.updateOne(
    { _id: post._id, deleted: false },
    { $inc: { "stats.downloads": 1 } },
    { timestamps: false },
  );
  return { url, fileName: file.name, size: file.size };
};

const postService = {
  create,
  list,
  detail,
  update,
  remove,
  addView,
  download,
  findVisible,
  toListItem,
  toDetail,
};
export default postService;
