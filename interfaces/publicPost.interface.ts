import { EPublicPostKind, EPublicPostVisibility } from "../enums/publicPost.enum";

// Tep cua bai dang (tep chinh, tai lieu kem video)
export interface IPublicPostFile {
  key: string;
  name: string;
  size: number;
  mimeType: string;
  ext: string;
}

export interface IPublicPostThumbnail {
  key: string;
  size: number;
  mimeType: string;
}

// Lay tu token public luc dang bai. Khong bao gio tra email, id ra ngoai.
export interface IPublicPostOwner {
  id: string;
  email: string;
  name: string;
  picture: string;
}

// Bai dang tai lieu hoac video (collection publicPosts, docs/PLAN-dang-tai-file-video.md muc 3.3)
interface IPublicPost {
  _id?: unknown;
  app: string;
  kind: EPublicPostKind;
  title: string;
  description: string;
  subject: string;
  grade: number | null;
  docType: string | null;
  hasAnswer: boolean;
  tags: string[];
  visibility: EPublicPostVisibility;
  allowDownload: boolean;
  // Bai cu khong co truong nay: coi nhu true
  allowQuestions?: boolean;
  file: IPublicPostFile;
  attachments: IPublicPostFile[];
  thumbnail: IPublicPostThumbnail | null;
  durationSec: number | null;
  owner: IPublicPostOwner;
  stats: {
    views: number;
    downloads: number;
  };
  searchText: string;
  deleted: boolean;
  deletedAt: Date | null;
  createdAt?: Date;
  updatedAt?: Date;
}

export default IPublicPost;
