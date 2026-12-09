import "server-only";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

export interface StorageAdapter {
  put(key: string, body: Buffer, contentType: string): Promise<void>;
  /** Mengembalikan URL berumur pendek (S3) atau null bila perlu di-stream lewat server (lokal). */
  presignGet(key: string, seconds?: number): Promise<string | null>;
  read(key: string): Promise<Buffer>;
  delete(key: string): Promise<void>;
}

class S3Storage implements StorageAdapter {
  private c = new S3Client({
    region: process.env.S3_REGION || "auto",
    endpoint: process.env.S3_ENDPOINT || undefined,
    credentials: { accessKeyId: process.env.S3_ACCESS_KEY_ID!, secretAccessKey: process.env.S3_SECRET_ACCESS_KEY! },
  });
  private bucket = process.env.S3_BUCKET!;
  async put(key: string, body: Buffer, contentType: string) {
    await this.c.send(new PutObjectCommand({ Bucket: this.bucket, Key: key, Body: body, ContentType: contentType }));
  }
  presignGet(key: string, seconds = 300) {
    return getSignedUrl(this.c, new GetObjectCommand({ Bucket: this.bucket, Key: key }), { expiresIn: seconds });
  }
  async read(key: string) {
    const r = await this.c.send(new GetObjectCommand({ Bucket: this.bucket, Key: key }));
    return Buffer.from(await r.Body!.transformToByteArray());
  }
  async delete(key: string) { await this.c.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: key })); }
}

class LocalStorage implements StorageAdapter {
  private root = path.join(process.cwd(), ".uploads");
  private file(key: string) { return path.join(this.root, path.basename(key)); }
  async put(key: string, body: Buffer) { await mkdir(this.root, { recursive: true }); await writeFile(this.file(key), body); }
  async presignGet() { return null; }
  read(key: string) { return readFile(this.file(key)); }
  async delete(key: string) { await rm(this.file(key), { force: true }); }
}

export const storage: StorageAdapter = process.env.S3_BUCKET ? new S3Storage() : new LocalStorage();
