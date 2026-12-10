import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

export function storageProvider(env: NodeJS.ProcessEnv=process.env): "s3" | "local" | "none" {
  if (env.S3_BUCKET || env.S3_ENDPOINT || env.S3_ACCESS_KEY_ID || env.S3_SECRET_ACCESS_KEY) return "s3";
  if (env.MEDIA_LOCAL_DIR || env.NODE_ENV !== "production") return "local";
  return "none";
}
export function s3Configured(env: NodeJS.ProcessEnv=process.env): boolean {
  return !!(env.S3_BUCKET?.trim() && env.S3_ENDPOINT?.trim() && env.S3_REGION?.trim()
    && env.S3_ACCESS_KEY_ID?.trim() && env.S3_SECRET_ACCESS_KEY?.trim());
}
function s3Client() {
  if (!s3Configured()) throw new Error("S3 storage is not configured.");
  const endpoint = new URL(process.env.S3_ENDPOINT!);
  if (process.env.NODE_ENV === "production" && endpoint.protocol !== "https:")
    throw new Error("S3 endpoint must use HTTPS in production.");
  return new S3Client({
    endpoint: endpoint.toString(), region: process.env.S3_REGION!,
    forcePathStyle: true,
    // Neon S3 compatibility: do not add optional SDK-generated request checksums.
    requestChecksumCalculation: "WHEN_REQUIRED",
    credentials: { accessKeyId: process.env.S3_ACCESS_KEY_ID!,
      secretAccessKey: process.env.S3_SECRET_ACCESS_KEY! }
  });
}
function localPath(key:string) {
  if (!/^[a-f0-9-]{36}\.webp$/.test(key)) throw new Error("Invalid media key.");
  return path.join(path.resolve(process.env.MEDIA_LOCAL_DIR ?? "./.data/menu-images"),key);
}
export async function storeMenuImage(key:string, data:Buffer):Promise<void> {
  if(storageProvider()==="s3") {
    const client=s3Client();
    try { await client.send(new PutObjectCommand({
      Bucket:process.env.S3_BUCKET!,Key:"menu/"+key,Body:data,ContentType:"image/webp"
    })); } finally {client.destroy();}
    return;
  }
  if(storageProvider()!=="local" || (process.env.NODE_ENV==="production"&&!process.env.MEDIA_LOCAL_DIR))
    throw new Error("Persistent media storage is not configured.");
  const target=localPath(key);
  await mkdir(path.dirname(target),{recursive:true});
  await writeFile(target,data,{flag:"wx"});
}
export async function loadMenuImage(key:string):Promise<Buffer> {
  if(storageProvider()==="s3"){
    const client=s3Client();
    try {
      const object=await client.send(new GetObjectCommand({Bucket:process.env.S3_BUCKET!,Key:"menu/"+key}));
      if(!object.Body)throw Error("Missing image data.");
      const bytes=await object.Body.transformToByteArray();
      if(bytes.length>3*1024*1024)throw Error("Image size invalid.");
      return Buffer.from(bytes);
    } finally {client.destroy();}
  }
  return readFile(localPath(key));
}
export async function removeMenuImage(key:string):Promise<void>{
  if(storageProvider()==="s3"){
    const client=s3Client();
    try {await client.send(new DeleteObjectCommand({Bucket:process.env.S3_BUCKET!,Key:"menu/"+key}));}
    finally {client.destroy();}
    return;
  }
  await unlink(localPath(key));
}
