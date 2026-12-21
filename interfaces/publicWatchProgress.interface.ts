// Tien do xem 1 video cua 1 nguoi trong 1 app
// (collection publicWatchProgress, docs/PLAN-luu-tien-do-xem.md muc 3.1)
interface IPublicWatchProgress {
  _id?: unknown;
  app: string;
  // id Google trong token public
  userId: string;
  // _id bai dang loai video (ObjectId)
  postId: unknown;
  // Giay, 0 <= position <= duration
  position: number;
  // Giay, trinh duyet doc tu the <video>
  duration: number;
  // position / duration, luu san de loc "dang xem" / "da xem het"
  ratio: number;
  // Da tung xem qua 95%; da true thi khong ve false
  done: boolean;
  // Thoi diem xem toi position (trinh duyet gui, khong lon hon gio server)
  watchedAt: Date;
  createdAt?: Date;
  updatedAt?: Date;
}

export default IPublicWatchProgress;
