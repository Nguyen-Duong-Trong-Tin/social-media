// Loi co HTTP status cho cac service cua API public (tai lieu & video).
// Service nem PublicHttpError, controller doi sang { status, message } bang toHttpError.
export class PublicHttpError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "PublicHttpError";
    this.status = status;
  }
}

// Loi mat ket noi MongoDB (khong gom loi du lieu nhu trung key)
const DATABASE_ERROR_NAME =
  /^Mongo(ose)?(ServerSelection|Network|NetworkTimeout|NotConnected|TopologyClosed|PoolClosed|WaitQueueTimeout)Error$/;

const isDatabaseError = (error: unknown): boolean => {
  const { name = "", message = "" } = (error || {}) as { name?: string; message?: string };
  return DATABASE_ERROR_NAME.test(name) || /buffering timed out/i.test(message);
};

// Loi tu kho S3 (mang, kho dang loi...) co truong $metadata
const isStorageError = (error: unknown): boolean =>
  Boolean((error as { $metadata?: unknown })?.$metadata);

const toHttpError = (error: unknown): { status: number; message: string } => {
  if (error instanceof PublicHttpError) {
    return { status: error.status, message: error.message };
  }
  if (isDatabaseError(error)) {
    return { status: 503, message: "Database is unavailable, please try again later" };
  }
  if (isStorageError(error)) {
    return { status: 503, message: "File storage is unavailable, please try again later" };
  }
  return { status: 500, message: "Something went wrong." };
};

const publicErrorHelper = {
  toHttpError,
};
export default publicErrorHelper;
