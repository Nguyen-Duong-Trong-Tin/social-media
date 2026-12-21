import mongoose from "mongoose";

import { EPublicPostKind, EPublicPostVisibility } from "../enums/publicPost.enum";

// Bai dang tai lieu hoac video cua API public (docs/PLAN-dang-tai-file-video.md muc 3.3).
const PublicPostFileSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
    },
    name: {
      type: String,
      required: true,
    },
    size: {
      type: Number,
      required: true,
    },
    mimeType: {
      type: String,
      required: true,
    },
    ext: {
      type: String,
      required: true,
    },
  },
  { _id: false },
);

const PublicPostThumbnailSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
    },
    size: {
      type: Number,
      required: true,
    },
    mimeType: {
      type: String,
      required: true,
    },
  },
  { _id: false },
);

const PublicPostSchema = new mongoose.Schema(
  {
    app: {
      type: String,
      required: true,
    },
    kind: {
      type: String,
      enum: Object.values(EPublicPostKind),
      required: true,
    },
    title: {
      type: String,
      required: true,
    },
    description: {
      type: String,
      default: "",
    },
    subject: {
      type: String,
      required: true,
    },
    grade: {
      type: Number,
      default: null,
    },
    // Chi tai lieu
    docType: {
      type: String,
      default: null,
    },
    hasAnswer: {
      type: Boolean,
      default: false,
    },
    tags: {
      type: [String],
      default: [],
    },
    visibility: {
      type: String,
      enum: Object.values(EPublicPostVisibility),
      default: EPublicPostVisibility.public,
    },
    allowDownload: {
      type: Boolean,
      default: true,
    },
    // Cho phep hoi dap duoi bai (docs/PLAN-hoi-dap-theo-bai.md); bai cu khong co truong nay = bat
    allowQuestions: {
      type: Boolean,
      default: true,
    },
    file: {
      type: PublicPostFileSchema,
      required: true,
    },
    // Tai lieu kem video
    attachments: {
      type: [PublicPostFileSchema],
      default: [],
    },
    // Anh bia video
    thumbnail: {
      type: PublicPostThumbnailSchema,
      default: null,
    },
    durationSec: {
      type: Number,
      default: null,
    },
    owner: {
      id: {
        type: String,
        required: true,
      },
      email: {
        type: String,
        required: true,
      },
      name: {
        type: String,
        required: true,
      },
      picture: {
        type: String,
        default: "",
      },
    },
    stats: {
      views: {
        type: Number,
        default: 0,
      },
      downloads: {
        type: Number,
        default: 0,
      },
    },
    // Tieu de + the + ten nguoi dang, viet thuong, bo dau (tim kiem)
    searchText: {
      type: String,
      default: "",
    },
    deleted: {
      type: Boolean,
      default: false,
    },
    deletedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  },
);

PublicPostSchema.index({ app: 1, deleted: 1, visibility: 1, kind: 1, createdAt: -1 });
PublicPostSchema.index({ app: 1, "owner.id": 1, createdAt: -1 });

const PublicPostModel = mongoose.model("PublicPostModel", PublicPostSchema, "publicPosts");
export default PublicPostModel;
