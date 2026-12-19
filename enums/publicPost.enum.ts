// Muc dich cua tep tai len qua API public (publicUploads.purpose)
enum EPublicUploadPurpose {
  document = "document",
  video = "video",
  attachment = "attachment",
  thumbnail = "thumbnail"
};

// Trang thai tep (publicUploads.status): pending = da xin URL, chua dang bai
enum EPublicUploadStatus {
  pending = "pending",
  used = "used",
  deleted = "deleted"
};

// Loai bai dang (publicPosts.kind)
enum EPublicPostKind {
  document = "document",
  video = "video"
};

// Quyen xem bai dang: public = "Tat ca hoc sinh", private = "Chi minh toi"
enum EPublicPostVisibility {
  public = "public",
  private = "private"
};

export {
  EPublicUploadPurpose,
  EPublicUploadStatus,
  EPublicPostKind,
  EPublicPostVisibility
};
