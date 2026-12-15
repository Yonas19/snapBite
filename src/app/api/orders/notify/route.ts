import {NextResponse} from "next/server";
import {createClient} from "@/lib/supabase/server";
import {createAdminClient} from "@/lib/supabase/admin";
export async function POST(req:Request){
 const session=await createClient();const {data:{user}}=await session.auth.getUser();
 if(!user)return NextResponse.json({error:"Sign in required"},{status:401});
 const {orderId}=await req.json();const admin=createAdminClient();
 const {data:order}=await admin.from("orders").select("id,merchant_id,total,customer_id").eq("id",orderId).single();
 if(!order||order.customer_id!==user.id)return NextResponse.json({error:"Order not found"},{status:404});
 const {data:merchant}=await admin.from("profiles").select("telegram_chat_id,business_name").eq("id",order.merchant_id).single();
 if(merchant?.telegram_chat_id&&process.env.TELEGRAM_BOT_TOKEN){
  await fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/sendMessage`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({chat_id:merchant.telegram_chat_id,text:`🔔 New GoodAgain order!\\nOrder: ${order.id}\\nTotal: AED ${order.total}\\nOpen your dashboard to prepare it.`})});
 }
 return NextResponse.json({ok:true});
}