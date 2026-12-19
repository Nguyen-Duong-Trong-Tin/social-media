import mongoose from "mongoose";

import { EPublicUploadPurpose, EPublicUploadStatus } from "../enums/publicPost.enum";

// Moi tep da xin URL tai len qua API public (docs/PLAN-dang-tai-file-video.md muc 3.3).
// Dung luong da dung = tong size cac tep pending + used.
const PublicUploadSchema = new mongoose.Schema(
  {
    app: {
      type: String,
      required: true,
    },
    // id Google trong token public
    ownerId: {
      type: String,
      required: true,
    },
    purpose: {
      type: String,
      enum: Object.values(EPublicUploadPurpose),
      required: true,
    },
    // Duong dan tep trong kho
    key: {
      type: String,
      unique: true,
      required: true,
    },
    // Ten tep goc
    name: {
      type: String,
      required: true,
    },
    // Byte. Luc xin URL la so nguoi dung khai, luc dang bai cap nhat so that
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
    status: {
      type: String,
      enum: Object.values(EPublicUploadStatus),
      default: EPublicUploadStatus.pending,
      required: true,
    },
    // Bai dang dang dung tep
    postId: {
      type: String,
      default: null,
    },
    // Tep da xoa (deleted): moc xoa lai tren kho mot lan nua, sau khi URL tai len da het han.
    // URL ky dung lai duoc toi khi het han, ai PUT lai thi tep xuat hien lai ma khong ban ghi nao tinh;
    // lan xoa truoc that bai cung duoc thu lai. null = khong can xoa lai.
    cleanAfter: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  },
);

PublicUploadSchema.index({ app: 1, ownerId: 1, status: 1 });
PublicUploadSchema.index({ status: 1 });
PublicUploadSchema.index({ cleanAfter: 1 });

const PublicUploadModel = mongoose.model(
  "PublicUploadModel",
  PublicUploadSchema,
  "publicUploads",
);
export default PublicUploadModel;
