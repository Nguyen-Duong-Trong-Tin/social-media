"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.EPublicPostVisibility = exports.EPublicPostKind = exports.EPublicUploadStatus = exports.EPublicUploadPurpose = void 0;
// Muc dich cua tep tai len qua API public (publicUploads.purpose)
var EPublicUploadPurpose;
(function (EPublicUploadPurpose) {
    EPublicUploadPurpose["document"] = "document";
    EPublicUploadPurpose["video"] = "video";
    EPublicUploadPurpose["attachment"] = "attachment";
    EPublicUploadPurpose["thumbnail"] = "thumbnail";
})(EPublicUploadPurpose || (exports.EPublicUploadPurpose = EPublicUploadPurpose = {}));
;
// Trang thai tep (publicUploads.status): pending = da xin URL, chua dang bai
var EPublicUploadStatus;
(function (EPublicUploadStatus) {
    EPublicUploadStatus["pending"] = "pending";
    EPublicUploadStatus["used"] = "used";
    EPublicUploadStatus["deleted"] = "deleted";
})(EPublicUploadStatus || (exports.EPublicUploadStatus = EPublicUploadStatus = {}));
;
// Loai bai dang (publicPosts.kind)
var EPublicPostKind;
(function (EPublicPostKind) {
    EPublicPostKind["document"] = "document";
    EPublicPostKind["video"] = "video";
})(EPublicPostKind || (exports.EPublicPostKind = EPublicPostKind = {}));
;
// Quyen xem bai dang: public = "Tat ca hoc sinh", private = "Chi minh toi"
var EPublicPostVisibility;
(function (EPublicPostVisibility) {
    EPublicPostVisibility["public"] = "public";
    EPublicPostVisibility["private"] = "private";
})(EPublicPostVisibility || (exports.EPublicPostVisibility = EPublicPostVisibility = {}));
;
