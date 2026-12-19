"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PublicHttpError = void 0;
// Loi co HTTP status cho cac service cua API public (tai lieu & video).
// Service nem PublicHttpError, controller doi sang { status, message } bang toHttpError.
class PublicHttpError extends Error {
    constructor(status, message) {
        super(message);
        this.name = "PublicHttpError";
        this.status = status;
    }
}
exports.PublicHttpError = PublicHttpError;
// Loi mat ket noi MongoDB (khong gom loi du lieu nhu trung key)
const DATABASE_ERROR_NAME = /^Mongo(ose)?(ServerSelection|Network|NetworkTimeout|NotConnected|TopologyClosed|PoolClosed|WaitQueueTimeout)Error$/;
const isDatabaseError = (error) => {
    const { name = "", message = "" } = (error || {});
    return DATABASE_ERROR_NAME.test(name) || /buffering timed out/i.test(message);
};
// Loi tu kho S3 (mang, kho dang loi...) co truong $metadata
const isStorageError = (error) => Boolean(error === null || error === void 0 ? void 0 : error.$metadata);
const toHttpError = (error) => {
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
exports.default = publicErrorHelper;
