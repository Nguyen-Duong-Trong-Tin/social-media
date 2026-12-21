"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const mongoose_1 = __importDefault(require("mongoose"));
const publicPost_enum_1 = require("../enums/publicPost.enum");
// Bai dang tai lieu hoac video cua API public (docs/PLAN-dang-tai-file-video.md muc 3.3).
const PublicPostFileSchema = new mongoose_1.default.Schema({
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
}, { _id: false });
const PublicPostThumbnailSchema = new mongoose_1.default.Schema({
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
}, { _id: false });
const PublicPostSchema = new mongoose_1.default.Schema({
    app: {
        type: String,
        required: true,
    },
    kind: {
        type: String,
        enum: Object.values(publicPost_enum_1.EPublicPostKind),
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
        enum: Object.values(publicPost_enum_1.EPublicPostVisibility),
        default: publicPost_enum_1.EPublicPostVisibility.public,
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
}, {
    timestamps: true,
});
PublicPostSchema.index({ app: 1, deleted: 1, visibility: 1, kind: 1, createdAt: -1 });
PublicPostSchema.index({ app: 1, "owner.id": 1, createdAt: -1 });
const PublicPostModel = mongoose_1.default.model("PublicPostModel", PublicPostSchema, "publicPosts");
exports.default = PublicPostModel;
