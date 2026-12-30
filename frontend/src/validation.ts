import {z} from "zod";
import DOMPurify from "dompurify";

const invisible=/[\p{Cf}\p{Cc}]/gu;
const clean=(s:string)=>s.replace(invisible,"").trim().replace(/\s+/gu," ");
const email=z.string().min(1,"Enter your email address.").max(254,"Email is too long.")
  .regex(/^[^\s\p{Cf}\p{Cc}]+$/u,"Remove spaces from your email address.")
  .pipe(z.email("Enter a valid email, such as name@company.com."));
const password=z.string().min(12,"Use at least 12 characters.").max(256,"Use at most 256 characters.")
  .refine(s=>!!clean(s),"Password cannot be blank.");
const fullName=z.string().transform(clean).pipe(z.string().min(2,"Enter your full name.").max(120,"Use at most 120 characters.")
  .regex(/^[\p{L}][\p{L}\p{M} .’'\-]*$/u,"Use letters, spaces, apostrophes, periods or hyphens."));
export function accessSchema(mode:"login"|"signup"|"forgot"|"reset"){
  const confirm=mode==="signup"||mode==="reset";
  return z.object({
    email:mode==="reset"?z.string().optional():email,
    full_name:mode==="signup"?fullName: z.string().optional(),
    password:mode==="forgot"?z.string().optional():password,
    confirm_password:confirm?z.string().min(1,"Repeat your password."):z.string().optional()
  }).refine(d=>!confirm||d.password===d.confirm_password,{path:["confirm_password"],message:"Passwords do not match."});
}
export const sanitize=(html:string)=>DOMPurify.sanitize(html,{ALLOWED_TAGS:["div","p","b","strong","em","i","u","ul","ol","li","br"],ALLOWED_ATTR:[]});
export const jobSchema=z.object({
  title:z.string().transform(clean).pipe(z.string().min(2,"Enter a job title of at least 2 characters.").max(255,"Use at most 255 characters.").regex(/\p{L}/u,"Include letters in the job title.")),
  required_skills:z.array(z.string().trim().min(1)).min(1,"Select at least one skill for matching."),
  description:z.string().transform(sanitize).transform(html=>{
    const doc=new DOMParser().parseFromString(html,"text/html");
    return clean(doc.body.textContent||"")?html:"";
  }).pipe(z.string().min(1,"Enter a job description.").max(20000,"Shorten the description or remove formatting."))
});
export const resumeSchema=z.file().min(1,"This file is empty.").max(10*1024*1024,"Maximum file size is 10 MB.")
  .refine(f=>/^.{1,250}\.(pdf|docx)$/i.test(f.name),"Use a PDF or DOCX with a shorter filename.");
