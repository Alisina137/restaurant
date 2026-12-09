import "dotenv/config";
import nodemailer from "nodemailer";
export class MailDeliveryError extends Error { constructor(message:string){super(message);} }
export function emailProvider(env:NodeJS.ProcessEnv=process.env){
 if(env.MAIL_MODE==="smtp")return "smtp";
 if(env.MAIL_MODE==="resend"||(!env.MAIL_MODE&&env.RESEND_API_KEY))return "resend";
 if(env.NODE_ENV!=="production"&&env.DEV_EMAIL_DELIVERY==="console")return "development";
 return "none";
}
export async function sendEmail(to:string,subject:string,body:string):Promise<void>{
 const from=process.env.MAIL_FROM;
 switch(emailProvider()){
 case "smtp":{
  const host=process.env.SMTP_HOST,user=process.env.SMTP_USER,pass=process.env.SMTP_PASSWORD;
  const port=Number(process.env.SMTP_PORT??587);
  if(!host||!user||!pass||!from||!Number.isInteger(port)||port<1||port>65535)
   throw new MailDeliveryError("SMTP is not configured.");
  const transport=nodemailer.createTransport({host,port,secure:port===465,
   requireTLS:port!==465,auth:{user,pass},connectionTimeout:10000,greetingTimeout:10000,socketTimeout:15000});
  try{await transport.sendMail({from,to,subject,text:body});}
  catch{throw new MailDeliveryError("SMTP provider could not deliver email.");}
  finally{transport.close();}
  return;
 }
 case "resend":{
  const key=process.env.RESEND_API_KEY;
  if(!key||!from)throw new MailDeliveryError("Resend is not configured.");
  const response=await fetch("https://api.resend.com/emails",{method:"POST",
   headers:{Authorization:"Bearer "+key,"Content-Type":"application/json"},
   body:JSON.stringify({from,to:[to],subject,text:body}),signal:AbortSignal.timeout(10000)});
  if(!response.ok)throw new MailDeliveryError("Email provider did not accept the message.");
  return;
 }
 case "development":
  console.warn("[DEVELOPMENT EMAIL ONLY] To "+to+"\nSubject: "+subject+"\n"+body);
  return;
 default:throw new MailDeliveryError("Production email provider is not configured.");
 }
}
export function publicWebURL(path:string):string{
 return new URL(path,process.env.PUBLIC_WEB_URL??"http://localhost:3000").toString();
}
