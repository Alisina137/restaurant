import test from "node:test";
import assert from "node:assert/strict";
import {emailProvider} from "./email";
import {storageProvider,s3Configured} from "./media-storage";
import {validateProductionEnvironment} from "./production-hardening";

const base:NodeJS.ProcessEnv={
 NODE_ENV:"production",DATABASE_URL:"postgres://example",
 BETTER_AUTH_SECRET:"production-test-secret-longer-than-32-characters",
 BETTER_AUTH_URL:"https://api.example.test",MAIL_FROM:"DineFlow <verified@example.test>",
 TRUSTED_ORIGINS:"https://api.example.test"
};
test("SMTP configuration is accepted only with actual provider fields",()=>{
 const smtp={...base,MAIL_MODE:"smtp",SMTP_HOST:"smtp.gmail.com",
  SMTP_PORT:"587",SMTP_USER:"sender@example.test",SMTP_PASSWORD:"test-app-password",
  S3_BUCKET:"test-bucket",S3_ENDPOINT:"https://objects.example.test",
  S3_REGION:"auto",S3_ACCESS_KEY_ID:"key",S3_SECRET_ACCESS_KEY:"secret"};
 assert.equal(emailProvider(smtp),"smtp");
 assert.equal(storageProvider(smtp),"s3");
 assert.equal(s3Configured(smtp),true);
 assert.doesNotThrow(()=>validateProductionEnvironment(smtp));
 assert.throws(()=>validateProductionEnvironment({...smtp,SMTP_PASSWORD:""}),/missing/);
 assert.throws(()=>validateProductionEnvironment({...smtp,S3_SECRET_ACCESS_KEY:""}),/missing/);
 assert.throws(()=>validateProductionEnvironment({...smtp,S3_ENDPOINT:"http:\/\/objects.example.test"}),/HTTPS/);
});
test("Resend and durable local storage remain supported",()=>{
 assert.doesNotThrow(()=>validateProductionEnvironment({...base,MAIL_MODE:"resend",
  RESEND_API_KEY:"test-key",MEDIA_LOCAL_DIR:"/mounted/restaurant"}));
 assert.throws(()=>validateProductionEnvironment({...base,MAIL_MODE:"smtp",MEDIA_LOCAL_DIR:"/mounted/restaurant"}),/missing/);
 assert.throws(()=>validateProductionEnvironment({...base,MEDIA_LOCAL_DIR:"/mounted/restaurant"}),/email provider/i);
});
