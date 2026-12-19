import mongoose from "mongoose";

import publicUploadConfig from "../../configs/publicUpload.config";
import {
  EPublicPostKind,
  EPublicUploadPurpose,
  EPublicUploadStatus,
} from "../../enums/publicPost.enum";
import { PublicHttpError } from "../../helpers/publicError.helper";
import publicTextHelper from "../../helpers/publicText.helper";
import IPublicPost, { IPublicPostFile } from "../../interfaces/publicPost.interface";
import PublicPostModel from "../../models/publicPost.model";
import PublicUploadModel from "../../models/publicUpload.model";
import { PublicUser } from "../../utils/publicToken.util";
import { PublicPostInput } from "../../validates/public/post.validate";
import storageService from "./storage.service";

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
      await PublicUploadModel.updateOne(
        { _id: upload._id },
        { status: EPublicUploadStatus.deleted, size: head.size },
      );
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

// Chi tiet bai (muc 3.5): phan tu danh sach + mo ta, URL xem tep chinh va tai lieu kem, quyen cua nguoi xem.
// viewer: nguoi xem da dang nhap (co the khong co).
const toDetail = async (post: IPublicPost, viewer?: PublicUser | null) => {
  const isOwner = Boolean(viewer && viewer.id === post.owner.id);

  return {
    ...(await toListItem(post)),
    description: post.description,
    allowDownload: post.allowDownload,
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
  };
};

const postService = {
  create,
  toListItem,
  toDetail,
};
export default postService;
